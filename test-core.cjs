'use strict';
const assert = require('node:assert/strict');
const M = require('./dist/core.js');
let count = 0;
function test(name, fn) { fn(); count++; console.log('PASS ' + name); }
function cleanSeed() { const s = M.seed(); s.orders = []; s.jobs = []; s.payments = []; return s; }
const input = { lotId: 'A-001', shares: 1, slotId: 'evening', prep: 'sashimi', name: 'Test', last4: '1234', fulfillment: 'pickup' };
test('A solo sample customer reserving a whole fish is not left in half-match waiting', () => {
  const s = M.seed(), o = s.orders.find(order => order.lotId === 'C-001' && order.name === '샘플 손님 G');
  assert.equal(o.shares, 2); assert.equal(M.used(s, 'C-001'), 2);
  assert.equal(o.grams, s.inventory.find(lot => lot.id === 'C-001').grams);
});
test('Seed includes one half-match in progress and extra orderable lots', () => {
  const s = M.seed(), waiting = M.activeOrders(s, 'D-002');
  assert.equal(waiting.length, 1); assert.equal(waiting[0].shares, 1); assert.equal(M.used(s, 'D-002'), 1);
  for (const id of ['A-005', 'B-004']) assert.equal(M.used(s, id), 0);
  const match = M.placeOrder(s, { lotId: 'D-002', shares: 1, slotId: 'morning', prep: 'fillet', name: 'Test 2', last4: '5678', fulfillment: 'pickup' });
  assert.equal(match.shares, 1); assert.equal(M.used(s, 'D-002'), 2);
});
test('Seed includes a prepped onsite-payment sample visible in the ready queue', () => {
  const s = M.seed(), orders = M.activeOrders(s, 'E-001');
  assert.equal(orders.length, 1); assert.equal(orders[0].paymentTiming, 'onsite');
  assert.equal(orders[0].paid, false); assert.equal(M.orderStage(s, 'E-001'), 'ready');
  assert.ok(s.jobs.some(job => job.lotId === 'E-001'));
  assert.throws(() => M.receiveOrder(s, orders[0].id), /수납 확인/);
});
test('Inventory reservation count follows customer purchases and pause reasons persist', () => {
  const s = M.seed();
  assert.equal(M.reservationLabel(s, 'A-001'), '1/1');
  assert.equal(M.reservationLabel(s, 'D-002'), '1/2');
  assert.equal(M.reservationLabel(s, 'A-002'), '2/2');
  const paused = M.seed();
  const lot = M.setLotPaused(paused, 'A-005', true, '입고 상태 확인');
  assert.equal(lot.pauseReason, '입고 상태 확인');
  assert.throws(() => M.setLotPaused(paused, 'A-004', true, '확인 필요'), /주문이 있거나/);
  M.setLotPaused(paused, 'A-005', false);
  assert.equal(lot.pauseReason, ''); assert.equal(lot.paused, false);
  assert.throws(() => M.setLotPaused(paused, 'B-004', true, '   '), /사유를 입력/);
});
test('Whole fish includes only selected prep rate', () => {
  const s = cleanSeed(), o = M.placeOrder(s, { ...input, shares: 2 });
  assert.equal(o.fishPrice, 121600); assert.equal(o.prepFee, 12800); assert.equal(o.total, 134400);
  assert.throws(() => M.placeOrder(s, input));
});
test('Cash receipt request is stored per order only when selected', () => {
  const s = cleanSeed();
  const requested = M.placeOrder(s, { ...input, shares: 2, cashReceiptRequested: 'true' });
  assert.equal(requested.cashReceiptRequested, true);
  const another = cleanSeed();
  const notRequested = M.placeOrder(another, { ...input, shares: 2 });
  assert.equal(notRequested.cashReceiptRequested, false);
});
test('Half matching requires the same slot and fulfillment', () => {
  const s = cleanSeed(); M.placeOrder(s, input);
  assert.throws(() => M.placeOrder(s, { ...input, slotId: 'afternoon' }), /같은 날짜/);
  assert.throws(() => M.placeOrder(s, { ...input, fulfillment: 'delivery', address: 'Demo' }), /같은 날짜/);
  const o = M.placeOrder(s, { ...input, prep: 'fillet' });
  assert.equal(o.prepFee, 3200); assert.equal(M.used(s, input.lotId), 2);
  assert.throws(() => M.placeOrder(s, input));
});
test('Fish below 2kg cannot be split', () => assert.throws(() => M.placeOrder(cleanSeed(), { ...input, lotId: 'B-002' }), /2kg/));
test('Paid preparation creates one shared job, mixed prep costs summed', () => {
  const s = cleanSeed(), a = M.placeOrder(s, input), b = M.placeOrder(s, { ...input, prep: 'fillet' });
  assert.throws(() => M.completePrep(s, input.lotId), /결제/);
  M.payOrder(s, a.id); M.payOrder(s, b.id);
  assert.throws(() => M.payOrder(s, a.id), /이미/);
  const j = M.completePrep(s, input.lotId);
  assert.equal(j.amount, 9600); assert.equal(j.orderIds.length, 2);
  assert.throws(() => M.completePrep(s, input.lotId), /이미/);
  assert.throws(() => M.cancelOrder(s, a.id), /손질 완료/);
  M.receiveOrder(s, a.id); assert.ok(a.receivedAt);
  assert.throws(() => M.receiveOrder(s, a.id), /이미/);
});
test('Settlement allows partial payment but no overpayment', () => {
  const s = cleanSeed();
  const a = M.placeOrder(s, { ...input, lotId: 'C-002', slotId: 'morning', prep: 'fillet' });
  const b = M.placeOrder(s, { ...input, lotId: 'C-002', slotId: 'morning', prep: 'sashimi' });
  M.payOrder(s, a.id); M.payOrder(s, b.id);
  M.completePrep(s, 'C-002');
  assert.equal(M.owed(s, 'p2', s.businessDate), 9000);
  M.recordPayment(s, 'p2', s.businessDate, 4000, 'part');
  assert.equal(M.paid(s, 'p2', s.businessDate), 4000);
  assert.throws(() => M.recordPayment(s, 'p2', s.businessDate, 5001, ''));
  assert.throws(() => M.recordPayment(s, 'p2', s.businessDate, -1, ''));
  M.recordPayment(s, 'p2', s.businessDate, 5000, 'rest');
  assert.equal(M.paid(s, 'p2', s.businessDate), 9000);
});
test('Unpaid orders expire after 20 minutes and release stock', () => {
  const s = cleanSeed(), o = M.placeOrder(s, input);
  assert.ok(M.expireOrders(s, o.createdAt + 20 * 60000));
  assert.equal(o.status, 'cancelled'); assert.equal(M.used(s, input.lotId), 0);
});
test('Unmatched paid halves expire at cutoff with refund flag', () => {
  const s = cleanSeed(), o = M.placeOrder(s, input, { paid: true });
  s.clock = '17:30'; M.expireOrders(s);
  assert.equal(o.status, 'cancelled'); assert.ok(o.refundDue);
  assert.throws(() => M.placeOrder(s, input), /마감/);
});
test('Matched paid orders survive the cutoff', () => {
  const s = cleanSeed(); M.placeOrder(s, input, { paid: true }); M.placeOrder(s, input, { paid: true });
  s.clock = '17:30'; M.expireOrders(s); assert.equal(M.used(s, input.lotId), 2);
});
test('Cancelled sequence numbers are never reused', () => {
  const s = cleanSeed(), a = M.placeOrder(s, input); M.cancelOrder(s, a.id);
  const b = M.placeOrder(s, input); assert.equal(b.seq, a.seq + 1);
});
test('Delivery requires an address, includes sample fee', () => {
  const s = cleanSeed(); assert.throws(() => M.placeOrder(s, { ...input, fulfillment: 'delivery' }), /배송지/);
  const o = M.placeOrder(s, { ...input, fulfillment: 'delivery', address: 'Sample only' }); assert.equal(o.deliveryFee, 6000);
});
test('Added inventory gets unique tags and respects validation', () => {
  const s = M.seed(), v = { species: '참돔', kg: 3.25, rate: 40000, tank: '4', partner: 'p1' };
  const a = M.addLot(s, v), b = M.addLot(s, v); assert.notEqual(a.id, b.id); assert.equal(a.grams, 3250);
  assert.throws(() => M.addLot(s, { ...v, kg: -1 }));
});
test('Slot capacity counts fish, not customer halves', () => {
  const s = cleanSeed();
  for (const id of ['A-001', 'B-001', 'C-001', 'B-002']) M.placeOrder(s, { ...input, lotId: id, shares: 2, slotId: 'afternoon' });
  const extra = M.addLot(s, { species: '참돔', kg: 3, rate: 30000, tank: '4', partner: 'p1' });
  assert.throws(() => M.placeOrder(s, { ...input, lotId: extra.id, slotId: 'afternoon' }), /마감/);
});
test('Onsite voucher orders remain active, allow prep, and require receipt confirmation before handoff', () => {
  const s = cleanSeed();
  const a = M.placeOrder(s, { ...input, paymentTiming: 'onsite', paymentMethod: 'onnuri' });
  M.placeOrder(s, { ...input, paymentTiming: 'onsite', paymentMethod: 'seafood' });
  assert.equal(a.paymentMethod, 'onnuri');
  assert.equal(M.expireOrders(s, a.createdAt + 21 * 60000), false);
  assert.equal(M.orderStage(s, input.lotId), 'unpaid');
  M.completePrep(s, input.lotId);
  assert.equal(M.orderStage(s, input.lotId), 'ready');
  assert.throws(() => M.receiveOrder(s, a.id), /수납 확인/);
  M.payOrder(s, a.id); assert.equal(M.orderStage(s, input.lotId), 'ready');
  M.receiveOrder(s, a.id);
  assert.equal(M.orderStage(s, input.lotId), 'ready');
  const b = s.orders.find(o => o.lotId === input.lotId && o.id !== a.id);
  M.payOrder(s, b.id); M.receiveOrder(s, b.id);
  assert.equal(M.orderStage(s, input.lotId), 'done');
  assert.ok(a.receivedAt);
});
console.log(count + ' domain tests passed.');
