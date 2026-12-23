import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { localDate, startTestServer } from './support/start-test-server.mjs';

const inThirtyMin = new Date(Date.now() + 7 * 3600e3 + 30 * 60e3);
const crossesMidnight = inThirtyMin.toISOString().slice(0, 10) !== localDate(0);
const cutoff = inThirtyMin.toISOString().slice(11, 16);
let srv;
let tokens;

before(async () => {
  if (crossesMidnight) return;
  srv = await startTestServer({ API_ORDER_CUTOFF: cutoff });
  tokens = await srv.resetAndLogin();
});
after(() => srv?.stop());

test('trước giờ chốt: hôm nay còn đặt được, người chưa đặt nhận nhắc một lần', { skip: crossesMidnight && 'giờ chốt thử rơi sang ngày mai' }, async () => {
  const today = localDate(0);
  const menu = (await srv.api(`/menus/${today}`, { token: tokens.dung })).body;
  assert.equal(menu.isOrderOpen, true);
  const reminders = async (who) => (await srv.api('/notifications', { token: tokens[who] })).body.items.filter((n) => n.type === 'cutoff_reminder');
  assert.equal((await reminders('dung')).length, 1);
  assert.equal((await reminders('dung')).length, 1);
  assert.equal((await reminders('an')).length, 0);
  assert.equal((await reminders('hoa')).length, 0);
  const placed = await srv.api('/orders', { method: 'POST', token: tokens.dung, body: { date: today, dishId: 13 } });
  assert.equal(placed.status, 201);
  assert.equal(placed.body.canModify, true);
  assert.equal((await srv.api(`/orders/${placed.body.id}`, { method: 'PATCH', token: tokens.dung, body: { dishId: 5 } })).body.dishId, 5);
});
