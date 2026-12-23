import { publicUser, requireUser } from './auth-tokens.mjs';
import { db, nextId, nowIso, saveDb } from './data-store.mjs';
import { fail, ok, paginate, readJson } from './http-kit.mjs';
import {
  canView, filterAndSortTickets, findTicketFor, ticketCode, ticketView, validateTicketInput,
} from './ticket-validation-and-view.mjs';
import { assignTicket, changeTicketStatus, notify } from './ticket-workflow.mjs';

const COMMENT_MAX = 1000;
const CLOSED = ['closed', 'rejected', 'cancelled'];
const IDEMPOTENCY_KEEP = 500;

function createTicket(user, input) {
  const category = db.categories.find((c) => c.id === input.categoryId);
  const id = nextId(db.tickets);
  const createdAt = nowIso();
  const slaHours = input.priority === 'urgent' ? category.slaHours / 2 : category.slaHours;
  const ticket = {
    id, code: ticketCode(id), ...input, status: 'new', reporterId: user.id, assigneeId: null,
    createdAt, updatedAt: createdAt, dueAt: new Date(Date.parse(createdAt) + slaHours * 3600e3).toISOString(),
    resolvedAt: null, closedAt: null, rating: null, ratingComment: null, rejectReason: null,
    history: [{ at: createdAt, actorId: user.id, action: 'created', fromStatus: null, toStatus: 'new', note: null }],
  };
  db.tickets.push(ticket);
  notify(db.users.filter((u) => u.role === 'admin' && u.id !== user.id).map((u) => u.id), ticket, 'created',
    `Phiếu mới ${ticket.code}: ${ticket.title}`);
  return ticket;
}

export function registerTicketRoutes(router) {
  router.add('GET', '/api/v1/tickets', ({ req, url, base }) => {
    const user = requireUser(req);
    const list = filterAndSortTickets(db.tickets.filter((t) => canView(user, t)), url);
    const page = paginate(list, url);
    return ok({ ...page, items: page.items.map((t) => ticketView(t, base)) });
  });

  router.add('POST', '/api/v1/tickets', async ({ req, base }) => {
    const user = requireUser(req);
    const input = validateTicketInput(await readJson(req));
    const key = req.headers['idempotency-key'];
    const seen = key && db.idempotency.find((x) => x.key === key && x.userId === user.id);
    if (seen) return ok(ticketView(db.tickets.find((t) => t.id === seen.ticketId), base, { withHistory: true }));
    const ticket = createTicket(user, input);
    if (key) db.idempotency = [...db.idempotency, { key, userId: user.id, ticketId: ticket.id }].slice(-IDEMPOTENCY_KEEP);
    saveDb();
    return ok(ticketView(ticket, base, { withHistory: true }), 201);
  });

  router.add('GET', '/api/v1/tickets/:id', ({ req, params, base }) => {
    const user = requireUser(req);
    return ok(ticketView(findTicketFor(user, params.id), base, { withHistory: true }));
  });

  router.add('PATCH', '/api/v1/tickets/:id', async ({ req, params, base }) => {
    const user = requireUser(req);
    const ticket = findTicketFor(user, params.id);
    if (ticket.reporterId !== user.id) fail(403, 'FORBIDDEN', 'Chỉ người báo sự cố mới được sửa phiếu');
    if (ticket.status !== 'new') fail(409, 'INVALID_TRANSITION', 'Chỉ sửa được phiếu ở trạng thái new');
    Object.assign(ticket, validateTicketInput(await readJson(req), { partial: true }), { updatedAt: nowIso() });
    saveDb();
    return ok(ticketView(ticket, base, { withHistory: true }));
  });

  router.add('POST', '/api/v1/tickets/:id/assign', async ({ req, params, base }) => {
    const admin = requireUser(req, 'admin');
    const ticket = findTicketFor(admin, params.id);
    assignTicket(ticket, admin, await readJson(req));
    return ok(ticketView(ticket, base, { withHistory: true }));
  });

  router.add('POST', '/api/v1/tickets/:id/status', async ({ req, params, base }) => {
    const user = requireUser(req);
    const ticket = findTicketFor(user, params.id);
    changeTicketStatus(ticket, user, await readJson(req));
    return ok(ticketView(ticket, base, { withHistory: true }));
  });

  router.add('GET', '/api/v1/tickets/:id/comments', ({ req, params, base }) => {
    const user = requireUser(req);
    const ticket = findTicketFor(user, params.id);
    const items = db.comments
      .filter((c) => c.ticketId === ticket.id)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      .map((c) => ({ ...c, author: publicUser(db.users.find((u) => u.id === c.authorId), base) }));
    return ok({ items });
  });

  router.add('POST', '/api/v1/tickets/:id/comments', async ({ req, params, base }) => {
    const user = requireUser(req);
    const ticket = findTicketFor(user, params.id);
    if (CLOSED.includes(ticket.status)) fail(409, 'TICKET_CLOSED', 'Phiếu đã đóng, không bình luận được nữa');
    const content = String((await readJson(req)).content ?? '').trim();
    if (!content || content.length > COMMENT_MAX)
      fail(400, 'VALIDATION', 'Dữ liệu không hợp lệ', { content: `Bình luận dài 1–${COMMENT_MAX} ký tự` });
    const comment = { id: nextId(db.comments), ticketId: ticket.id, authorId: user.id, content, createdAt: nowIso() };
    db.comments.push(comment);
    const others = [ticket.reporterId, ticket.assigneeId].filter((id) => id !== user.id);
    notify(others, ticket, 'commented', `${user.name} bình luận ở ${ticket.code}`);
    saveDb();
    return ok({ ...comment, author: publicUser(user, base) }, 201);
  });
}
