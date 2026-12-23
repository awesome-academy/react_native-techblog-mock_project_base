import { requireUser } from './auth-tokens.mjs';
import { db, saveDb } from './data-store.mjs';
import { todayStr } from './date-utils.mjs';
import { fail, failIfFields, foldText, isUploadPath, ok, paginate, readJson, toUploadPath } from './http-kit.mjs';
import {
  availabilityOf, blockingLoansOf, borrowedLoanOf, CONDITIONS, DEVICE_STATUSES, findConflict, isOverdue,
} from './loan-status.mjs';
import { dateRangeFields, textField } from './loan-validation-and-view.mjs';

const AVAILABILITIES = ['available', 'on_loan', 'maintenance', 'retired'];

export function deviceView(device, base, { withBookings = false } = {}) {
  const category = db.categories.find((c) => c.id === device.categoryId);
  const current = borrowedLoanOf(device.id);
  const borrower = (loan) => {
    const u = db.users.find((x) => x.id === loan.borrowerId);
    return { id: u.id, name: u.name, team: u.team };
  };
  const view = {
    ...device,
    photoUrl: device.photoPath ? base + device.photoPath : null,
    category: { id: category.id, name: category.name, maxLoanDays: category.maxLoanDays },
    availability: availabilityOf(device),
    currentLoan: current
      ? { id: current.id, code: current.code, startDate: current.startDate, endDate: current.endDate, isOverdue: isOverdue(current), borrower: borrower(current) }
      : null,
  };
  delete view.photoPath;
  if (withBookings) {
    const today = todayStr();
    view.bookings = blockingLoansOf(device.id)
      .filter((l) => l.status === 'borrowed' || l.endDate >= today)
      .sort((a, b) => a.startDate.localeCompare(b.startDate))
      .map((l) => ({ loanId: l.id, code: l.code, startDate: l.startDate, endDate: l.endDate, status: l.status, borrower: borrower(l) }));
    view.loanCount = db.loans.filter((l) => l.deviceId === device.id && ['borrowed', 'returned'].includes(l.status)).length;
  }
  return view;
}

function filterDevices(user, url) {
  const q = url.searchParams;
  const fields = {};
  const wanted = q.get('availability')?.split(',').filter(Boolean);
  if (wanted?.some((a) => !AVAILABILITIES.includes(a))) fields.availability = `availability chỉ nhận: ${AVAILABILITIES.join(', ')}`;
  const from = q.get('from');
  const to = q.get('to');
  if (from || to) dateRangeFields(fields, from, to, { startKey: 'from', endKey: 'to' });
  failIfFields(fields);
  const categoryId = q.get('categoryId') ? Number(q.get('categoryId')) : null;
  const needle = foldText(q.get('q')?.trim() ?? '');
  return db.devices
    .filter((d) => {
      const availability = availabilityOf(d);
      if (wanted?.length ? !wanted.includes(availability) : availability === 'retired' && user.role !== 'it_staff') return false;
      if (categoryId !== null && d.categoryId !== categoryId) return false;
      if (from && (d.status !== 'active' || findConflict(d.id, { startDate: from, endDate: to }))) return false;
      return !needle || [d.assetCode, d.name, d.brand, d.serialNumber].some((s) => foldText(s).includes(needle));
    })
    .sort((a, b) => a.assetCode.localeCompare(b.assetCode));
}

export function registerDeviceRoutes(router) {
  router.add('GET', '/api/v1/categories', ({ req }) => {
    requireUser(req);
    const items = db.categories.map((c) => ({
      ...c, deviceCount: db.devices.filter((d) => d.categoryId === c.id && d.status !== 'retired').length,
    }));
    return ok({ items });
  });

  router.add('GET', '/api/v1/devices', ({ req, url, base }) => {
    const user = requireUser(req);
    const page = paginate(filterDevices(user, url), url);
    return ok({ ...page, items: page.items.map((d) => deviceView(d, base)) });
  });

  router.add('GET', '/api/v1/devices/by-code/:code', ({ req, params, base }) => {
    requireUser(req);
    const code = decodeURIComponent(params.code).trim().toUpperCase();
    const device = db.devices.find((d) => d.assetCode === code);
    if (!device) fail(404, 'NOT_FOUND', 'Mã QR không thuộc thiết bị nào');
    return ok(deviceView(device, base, { withBookings: true }));
  });

  router.add('GET', '/api/v1/devices/:id', ({ req, params, base }) => {
    requireUser(req);
    const device = db.devices.find((d) => d.id === Number(params.id));
    if (!device) fail(404, 'NOT_FOUND', 'Không tìm thấy thiết bị');
    return ok(deviceView(device, base, { withBookings: true }));
  });

  router.add('PATCH', '/api/v1/devices/:id', async ({ req, params, base }) => {
    requireUser(req, 'it_staff');
    const device = db.devices.find((d) => d.id === Number(params.id));
    if (!device) fail(404, 'NOT_FOUND', 'Không tìm thấy thiết bị');
    const body = await readJson(req);
    const fields = {};
    const changes = {};
    if (body.status !== undefined && !DEVICE_STATUSES.includes(body.status)) fields.status = `status chỉ nhận: ${DEVICE_STATUSES.join(', ')}`;
    else if (body.status !== undefined) changes.status = body.status;
    if (body.condition !== undefined && !CONDITIONS.includes(body.condition)) fields.condition = `condition chỉ nhận: ${CONDITIONS.join(', ')}`;
    else if (body.condition !== undefined) changes.condition = body.condition;
    if (body.note !== undefined) changes.note = body.note === null ? null : textField(fields, body, 'note', 0, 500, 'Ghi chú');
    if (body.photoUrl !== undefined) {
      const path = body.photoUrl === null ? null : toUploadPath(String(body.photoUrl));
      if (path !== null && !isUploadPath(path)) fields.photoUrl = 'photoUrl phải là ảnh lấy từ POST /uploads';
      else changes.photoPath = path;
    }
    failIfFields(fields);
    if (changes.status && changes.status !== 'active' && borrowedLoanOf(device.id))
      fail(409, 'DEVICE_ON_LOAN', 'Thiết bị đang được mượn, nhận trả trước khi chuyển bảo trì hoặc thanh lý');
    Object.assign(device, changes);
    saveDb();
    return ok(deviceView(device, base, { withBookings: true }));
  });
}
