import { requireUser } from './auth-tokens.mjs';
import { db, nextId, nowIso, saveDb } from './data-store.mjs';
import { ok, paginate, readJson } from './http-kit.mjs';
import { loanCode } from './loan-status.mjs';
import { canView, filterAndSortLoans, findLoanFor, loanView, validateLoanRequest } from './loan-validation-and-view.mjs';
import {
  approveLoan, cancelLoan, extendLoan, handoverLoan, markApproved, record, rejectLoan, remindLoan, returnLoan,
} from './loan-workflow.mjs';
import { deviceName, notify, teamManagerIds } from './notifications-and-reminders.mjs';

const IDEMPOTENCY_KEEP = 500;

function createLoan(user, input) {
  const id = nextId(db.loans);
  const createdAt = nowIso();
  const loan = {
    id, code: loanCode(id), ...input, borrowerId: user.id, status: 'pending', originalEndDate: null, approverId: null, decidedAt: null,
    rejectReason: null, cancelReason: null, handedOverAt: null, handedOverById: null, handoverPhotos: [], handoverNote: null,
    returnedAt: null, returnedById: null, returnCondition: null, returnPhotos: [], damageNote: null,
    extensionCount: 0, lastRemindedAt: null, createdAt, updatedAt: createdAt, history: [],
  };
  db.loans.push(loan);
  record(loan, user, 'created', null, null);
  if (user.role === 'manager') markApproved(loan, user, 'Tự duyệt vì người mượn là trưởng nhóm');
  else notify(teamManagerIds(user.team), loan, 'loan_requested', `${user.name} xin mượn ${deviceName(loan)} (${loan.code})`);
  return loan;
}

export function registerLoanRoutes(router) {
  router.add('GET', '/api/v1/loans', ({ req, url, base }) => {
    const user = requireUser(req);
    const list = filterAndSortLoans(db.loans.filter((l) => canView(user, l)), url, user);
    const page = paginate(list, url);
    return ok({ ...page, items: page.items.map((l) => loanView(l, base)) });
  });

  router.add('POST', '/api/v1/loans', async ({ req, base }) => {
    const user = requireUser(req, 'employee', 'manager');
    const body = await readJson(req);
    const key = req.headers['idempotency-key'];
    const seen = key && db.idempotency.find((x) => x.key === key && x.userId === user.id);
    if (seen) return ok(loanView(db.loans.find((l) => l.id === seen.loanId), base, { withHistory: true }));
    const loan = createLoan(user, validateLoanRequest(body, user));
    if (key) db.idempotency = [...db.idempotency, { key, userId: user.id, loanId: loan.id }].slice(-IDEMPOTENCY_KEEP);
    saveDb();
    return ok(loanView(loan, base, { withHistory: true }), 201);
  });

  router.add('GET', '/api/v1/loans/:id', ({ req, params, base }) => {
    const user = requireUser(req);
    return ok(loanView(findLoanFor(user, params.id), base, { withHistory: true }));
  });

  const action = (path, roles, run) =>
    router.add('POST', `/api/v1/loans/:id/${path}`, async ({ req, params, base }) => {
      const user = requireUser(req, ...roles);
      const loan = findLoanFor(user, params.id);
      run(loan, user, await readJson(req));
      return ok(loanView(loan, base, { withHistory: true }));
    });

  action('approve', ['manager'], approveLoan);
  action('reject', ['manager'], rejectLoan);
  action('cancel', [], cancelLoan);
  action('handover', ['it_staff'], handoverLoan);
  action('return', ['it_staff'], returnLoan);
  action('extend', [], extendLoan);
  action('remind', ['it_staff'], remindLoan);
}
