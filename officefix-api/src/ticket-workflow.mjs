import { db, nextId, nowIso, saveDb } from './data-store.mjs';
import { fail } from './http-kit.mjs';

const NOTE_MAX = 500;

const TRANSITIONS = {
  cancelled: { from: ['new'], allowed: (u, t) => u.id === t.reporterId },
  rejected: { from: ['new'], allowed: (u) => u.role === 'admin', noteRequired: () => true },
  in_progress: {
    from: ['assigned', 'resolved'],
    allowed: (u, t) => (t.status === 'resolved' ? u.id === t.reporterId : u.id === t.assigneeId),
    noteRequired: (t) => t.status === 'resolved',
  },
  resolved: { from: ['in_progress'], allowed: (u, t) => u.id === t.assigneeId, noteRequired: () => true },
  closed: { from: ['resolved'], allowed: (u, t) => u.id === t.reporterId },
};

const STATUS_LABEL = {
  new: 'Mới', assigned: 'Đã giao', in_progress: 'Đang xử lý', resolved: 'Đã xử lý',
  closed: 'Đã đóng', rejected: 'Từ chối', cancelled: 'Đã hủy',
};

export function notify(userIds, ticket, type, message) {
  for (const userId of new Set(userIds.filter(Boolean))) {
    db.notifications.push({
      id: nextId(db.notifications), userId, ticketId: ticket.id, ticketCode: ticket.code,
      type, message, read: false, createdAt: nowIso(),
    });
  }
}

function record(ticket, actor, action, fromStatus, note) {
  ticket.updatedAt = nowIso();
  ticket.history.push({ at: ticket.updatedAt, actorId: actor.id, action, fromStatus, toStatus: ticket.status, note: note || null });
}

export function assignTicket(ticket, admin, body) {
  if (!['new', 'assigned'].includes(ticket.status))
    fail(409, 'INVALID_TRANSITION', `Không thể giao phiếu đang ở trạng thái ${ticket.status}`);
  const technician = db.users.find((u) => u.id === Number(body.assigneeId) && u.role === 'technician');
  if (!technician) fail(400, 'VALIDATION', 'Dữ liệu không hợp lệ', { assigneeId: 'assigneeId phải là id của một kỹ thuật viên' });
  const from = ticket.status;
  ticket.assigneeId = technician.id;
  ticket.status = 'assigned';
  record(ticket, admin, 'assigned', from, `Giao cho ${technician.name}`);
  notify([technician.id], ticket, 'assigned', `Bạn được giao xử lý ${ticket.code}: ${ticket.title}`);
  notify([ticket.reporterId], ticket, 'status_changed', `${ticket.code} đã được giao cho ${technician.name}`);
  saveDb();
}

export function changeTicketStatus(ticket, user, body) {
  const to = body.status;
  const rule = TRANSITIONS[to];
  if (!rule) fail(400, 'VALIDATION', 'Dữ liệu không hợp lệ', { status: `status chỉ nhận: ${Object.keys(TRANSITIONS).join(', ')}` });
  if (!rule.from.includes(ticket.status))
    fail(409, 'INVALID_TRANSITION', `Không thể chuyển phiếu từ ${ticket.status} sang ${to}`);
  if (!rule.allowed(user, ticket)) fail(403, 'FORBIDDEN', 'Bạn không có quyền chuyển phiếu sang trạng thái này');

  const fields = {};
  const note = String(body.note ?? '').trim();
  if (rule.noteRequired?.(ticket) && !note) fields.note = 'Cần ghi chú cho thao tác này';
  if (note.length > NOTE_MAX) fields.note = `Ghi chú tối đa ${NOTE_MAX} ký tự`;
  const rating = body.rating;
  if (to === 'closed' && rating !== undefined && rating !== null && !(Number.isInteger(rating) && rating >= 1 && rating <= 5))
    fields.rating = 'rating là số nguyên từ 1 đến 5';
  if (Object.keys(fields).length) fail(400, 'VALIDATION', 'Dữ liệu không hợp lệ', fields);

  const from = ticket.status;
  ticket.status = to;
  if (to === 'resolved') ticket.resolvedAt = nowIso();
  if (to === 'in_progress' && from === 'resolved') ticket.resolvedAt = null;
  if (to === 'rejected') ticket.rejectReason = note;
  if (to === 'closed') {
    ticket.closedAt = nowIso();
    ticket.rating = rating ?? null;
    ticket.ratingComment = note || null;
  }
  const action = to === 'in_progress' && from === 'resolved' ? 'reopened' : to;
  record(ticket, user, action, from, note);

  const others = [ticket.reporterId, ticket.assigneeId].filter((id) => id !== user.id);
  if (to === 'cancelled') others.push(...db.users.filter((u) => u.role === 'admin').map((u) => u.id));
  notify(others, ticket, 'status_changed', `${ticket.code} chuyển sang "${STATUS_LABEL[to]}"${note ? `: ${note}` : ''}`);
  saveDb();
}
