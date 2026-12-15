(function (root) {
  'use strict';
  const PREPS = { fillet: { name: '오로시', rate: 2000 }, sashimi: { name: '회뜨기', rate: 4000 } };
  const SLOTS = [
    { id: 'morning', name: '오전', time: '11:00', end: '12:00', minute: 660, capacity: 4 },
    { id: 'afternoon', name: '오후', time: '15:00', end: '16:00', minute: 900, capacity: 4 },
    { id: 'evening', name: '저녁', time: '18:00', end: '19:00', minute: 1080, capacity: 4 }
  ];
  const day = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  const activeOrders = (s, id) => s.orders.filter(o => o.lotId === id && o.status === 'active');
  const used = (s, id) => activeOrders(s, id).reduce((n, o) => n + o.shares, 0);
  function reservationLabel(s, id) {
    const orders = activeOrders(s, id);
    if (!orders.length) return '0/2';
    return orders.some(o => o.shares === 2) ? '1/1' : `${orders.length}/2`;
  }
  function orderStage(s, id) {
    const orders = activeOrders(s, id);
    if (!orders.length) return null;
    if (orders.every(o => o.receivedAt)) return 'done';
    if (used(s, id) !== 2) return 'waiting';
    if (orders.some(o => !o.paid && o.paymentTiming !== 'onsite')) return 'unpaid';
    if (s.jobs.some(j => j.lotId === id)) return 'ready';
    if (orders.some(o => !o.paid)) return 'unpaid';
    return 'settled';
  }
  const slot = id => SLOTS.find(x => x.id === id);
  const minutes = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
  const uid = () => root.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const fail = msg => { throw new Error(msg); };
  const prepFee = (grams, prep) => Math.round(grams * PREPS[prep].rate / 1000);
  function seed() {
    const businessDate = day();
    const yesterday = new Date(`${businessDate}T12:00:00+09:00`); yesterday.setDate(yesterday.getDate() - 1);
    const prev = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' }).format(yesterday);
    const inventory = [
      { id: 'A-001', species: '참돔', grams: 3200, rate: 38000, tank: '1번 수조', image: 'bream', date: businessDate, paused: false, partner: 'p1' },
      { id: 'A-002', species: '참돔', grams: 2800, rate: 38000, tank: '1번 수조', image: 'bream', date: businessDate, paused: false, partner: 'p1' },
      { id: 'B-001', species: '광어', grams: 4100, rate: 29000, tank: '2번 수조', image: 'flounder', date: businessDate, paused: false, partner: 'p1' },
      { id: 'C-001', species: '농어', grams: 2600, rate: 32000, tank: '3번 수조', image: 'seabass', date: businessDate, paused: false, partner: 'p2' },
      { id: 'B-002', species: '광어', grams: 1900, rate: 29000, tank: '2번 수조', image: 'flounder', date: businessDate, paused: false, partner: 'p1' },
      { id: 'A-003', species: '참돔', grams: 3500, rate: 36000, tank: '1번 수조', image: 'bream', date: prev, paused: true, pauseReason: '샘플: 이월 재고 상태 확인 전', partner: 'p1' },
      { id: 'C-002', species: '농어', grams: 3000, rate: 32000, tank: '3번 수조', image: 'seabass', date: businessDate, paused: false, partner: 'p2' },
      { id: 'A-004', species: '참돔', grams: 3600, rate: 39000, tank: '1번 수조', image: 'bream', date: businessDate, paused: false, partner: 'p1' },
      { id: 'B-003', species: '광어', grams: 2500, rate: 31000, tank: '2번 수조', image: 'flounder', date: businessDate, paused: false, partner: 'p1' },
      { id: 'C-003', species: '농어', grams: 3400, rate: 33000, tank: '3번 수조', image: 'seabass', date: businessDate, paused: false, partner: 'p2' },
      { id: 'D-001', species: '방어', grams: 5200, rate: 24000, tank: '4번 수조', image: 'yellowtail', date: businessDate, paused: false, partner: 'p2' },
      { id: 'D-002', species: '방어', grams: 4800, rate: 24000, tank: '4번 수조', image: 'yellowtail', date: businessDate, paused: false, partner: 'p2' },
      { id: 'A-005', species: '참돔', grams: 3100, rate: 37000, tank: '1번 수조', image: 'bream', date: businessDate, paused: false, partner: 'p1' },
      { id: 'B-004', species: '광어', grams: 2600, rate: 30000, tank: '2번 수조', image: 'flounder', date: businessDate, paused: false, partner: 'p1' },
      { id: 'E-001', species: '참돔', grams: 3400, rate: 38000, tank: '1번 수조', image: 'bream', date: businessDate, paused: false, partner: 'p1' },
      { id: 'F-001', species: '돌돔', grams: 1800, rate: 52000, tank: '5번 수조', image: 'rockbream', date: businessDate, paused: false, partner: 'p1' }
    ];
    const s = { version: 1, businessDate, clock: '09:30', inventory, orders: [], jobs: [], payments: [], partners: [{ id: 'p1', name: '옆가게 A' }, { id: 'p2', name: '옆가게 B' }] };
    function sample(lotId, shares, slotId, prep, name, paid, paymentTiming = 'advance', paymentMethod = 'transfer') {
      return placeOrder(s, { lotId, shares, slotId, prep, name, last4: '0000', fulfillment: 'pickup', mine: false, paymentTiming, paymentMethod }, { seed: true, paid });
    }
    sample('A-002', 1, 'evening', 'sashimi', '샘플 손님 A', true);
    sample('A-002', 1, 'evening', 'sashimi', '샘플 손님 B', true);
    const handed = sample('C-002', 1, 'morning', 'fillet', '샘플 손님 C', true);
    sample('C-002', 1, 'morning', 'sashimi', '샘플 손님 D', true);
    completePrep(s, 'C-002');
    receiveOrder(s, handed.id);
    sample('B-001', 1, 'afternoon', 'fillet', '샘플 손님 E', true);
    sample('B-001', 1, 'afternoon', 'sashimi', '샘플 손님 F', false);
    sample('C-001', 2, 'evening', 'sashimi', '샘플 손님 G', true);
    sample('A-004', 1, 'afternoon', 'fillet', '샘플 손님 H', true);
    sample('A-004', 1, 'afternoon', 'sashimi', '샘플 손님 I', true);
    completePrep(s, 'A-004');
    sample('B-003', 2, 'evening', 'sashimi', '샘플 손님 J', true);
    completePrep(s, 'B-003');
    sample('C-003', 1, 'evening', 'fillet', '샘플 손님 K', false);
    sample('C-003', 1, 'evening', 'sashimi', '샘플 손님 L', false);
    sample('D-001', 2, 'afternoon', 'fillet', '샘플 손님 M', true);
    sample('A-001', 2, 'afternoon', 'sashimi', '샘플 손님 N', false, 'onsite', 'onnuri');
    sample('D-002', 1, 'morning', 'sashimi', '샘플 손님 O', true);
    sample('E-001', 2, 'morning', 'fillet', '현장결제 샘플', false, 'onsite', 'onnuri');
    completePrep(s, 'E-001');
    return s;
  }
  function placeOrder(s, input, options = {}) {
    const lot = s.inventory.find(l => l.id === input.lotId);
    if (!lot || lot.paused) fail('현재 판매 가능한 생선이 아닙니다.');
    const shares = Number(input.shares);
    if (![1, 2].includes(shares)) fail('구매 수량을 선택해 주세요.');
    if (shares === 1 && lot.grams < 2000) fail('2kg 이상 생선만 반반 주문이 가능합니다.');
    const orders = activeOrders(s, lot.id);
    if (used(s, lot.id) + shares > 2) fail('다른 주문이 먼저 접수되었습니다. 재고를 다시 확인해 주세요.');
    if (s.jobs.some(j => j.lotId === lot.id)) fail('이미 손질이 완료된 생선입니다.');
    const selected = slot(input.slotId);
    if (!selected) fail('수령 회차를 선택해 주세요.');
    if (!options.seed && minutes(s.clock) >= selected.minute - 30) fail('이 회차는 주문이 마감되었습니다.');
    if (!PREPS[input.prep]) fail('손질 방식을 선택해 주세요.');
    if (!['pickup', 'delivery'].includes(input.fulfillment)) fail('수령 방식을 선택해 주세요.');
    if (orders.length && (orders[0].day !== s.businessDate || orders[0].slotId !== input.slotId || orders[0].fulfillment !== input.fulfillment)) fail('반반 주문은 같은 날짜·회차·수령 방식으로만 매칭됩니다.');
    const bookedLots = new Set(s.orders.filter(o => o.status === 'active' && o.day === s.businessDate && o.slotId === input.slotId).map(o => o.lotId));
    if (!bookedLots.has(lot.id) && bookedLots.size >= selected.capacity) fail('이 회차의 준비 가능 수량이 마감되었습니다.');
    const name = String(input.name || '').trim();
    if (!name || name.length > 20) fail('주문자 이름을 1~20자로 입력해 주세요.');
    if (!/^\d{4}$/.test(String(input.last4))) fail('수령 확인용 숫자 4자리를 입력해 주세요.');
    if (input.fulfillment === 'delivery' && !String(input.address || '').trim()) fail('시연용 배송지를 입력해 주세요.');
    const paymentTiming = input.paymentTiming === 'onsite' ? 'onsite' : 'advance';
    const paymentMethod = paymentTiming === 'onsite' && ['onnuri','seafood','cash','card'].includes(input.paymentMethod) ? input.paymentMethod : 'transfer';
    const grams = lot.grams * shares / 2;
    // Allocate the rounding remainder to the second half so the fish total is exact.
    const fishPrice = shares === 2 ? Math.round(lot.grams * lot.rate / 1000) : orders.length ? Math.round(lot.grams * lot.rate / 1000) - orders[0].fishPrice : Math.round(lot.grams * lot.rate / 2000);
    const seq = 1 + Math.max(0, ...s.orders.filter(o => o.day === s.businessDate).map(o => o.seq));
    const o = { id: uid(), seq, day: s.businessDate, lotId: lot.id, shares, grams, fishPrice, prep: input.prep, prepRate: PREPS[input.prep].rate, prepFee: prepFee(grams, input.prep), deliveryFee: input.fulfillment === 'delivery' ? 6000 : 0, slotId: input.slotId, fulfillment: input.fulfillment, paymentTiming, paymentMethod, cashReceiptRequested: input.cashReceiptRequested === true || input.cashReceiptRequested === 'on' || input.cashReceiptRequested === 'true', address: String(input.address || '').trim().slice(0, 150), name, last4: String(input.last4), note: String(input.note || '').trim().slice(0, 300), mine: Boolean(input.mine), status: 'active', paid: Boolean(options.paid), refundDue: false, receivedAt: null, createdAt: Date.now(), cancelReason: '' };
    o.total = o.fishPrice + o.prepFee + o.deliveryFee;
    s.orders.push(o);
    return o;
  }
  function payOrder(s, id) {
    const o = s.orders.find(o => o.id === id);
    if (!o || o.status !== 'active') fail('처리할 수 없는 주문입니다.');
    if (o.paid) fail('이미 결제 확인된 주문입니다.');
    o.paid = true;
  }
  function cancelOrder(s, id, reason = '주문 취소') {
    const o = s.orders.find(o => o.id === id);
    if (!o || o.status !== 'active') fail('처리할 수 없는 주문입니다.');
    if (s.jobs.some(j => j.lotId === o.lotId)) fail('손질 완료 후에는 일반 취소할 수 없습니다. 매장에서 별도 확인이 필요합니다.');
    o.status = 'cancelled'; o.cancelReason = reason; o.refundDue = o.paid;
  }
  function expireOrders(s, now = Date.now()) {
    let changed = false;
    for (const o of [...s.orders]) {
      if (o.status !== 'active' || s.jobs.some(j => j.lotId === o.lotId)) continue;
      if (!o.paid && o.paymentTiming !== 'onsite' && now - o.createdAt >= 20 * 60 * 1000) { cancelOrder(s, o.id, '사전 계좌이체 확인 대기 20분 만료'); changed = true; }
      else if (o.day < s.businessDate || (o.day === s.businessDate && minutes(s.clock) >= slot(o.slotId).minute - 30 && used(s, o.lotId) < 2)) { cancelOrder(s, o.id, '회차 마감 · 반반 매칭 미성립'); changed = true; }
    }
    return changed;
  }
  function completePrep(s, lotId) {
    const lot = s.inventory.find(l => l.id === lotId);
    const orders = activeOrders(s, lotId);
    if (!lot || used(s, lotId) !== 2) fail('반반 매칭이 완료되거나 한 마리 주문이 확정되어야 합니다.');
    if (!orders.every(o => o.paid || o.paymentTiming === 'onsite')) fail('사전 계좌이체 주문은 결제 확인 후 준비할 수 있습니다.');
    if (s.jobs.some(j => j.lotId === lotId)) fail('이미 손질 완료된 작업입니다.');
    const j = { id: uid(), lotId, partner: lot.partner, day: orders[0].day, orderIds: orders.map(o => o.id), amount: orders.reduce((n, o) => n + o.prepFee, 0), fishLabel: `${lot.species} ${(lot.grams / 1000).toFixed(1)}kg`, prepLabel: orders.map(o => `${PREPS[o.prep].name} ${o.grams / 1000}kg`).join(' / '), completedAt: Date.now(), completedClock: s.clock };
    s.jobs.push(j); return j;
  }
  function receiveOrder(s, id) {
    const o = s.orders.find(o => o.id === id);
    if (!o || o.status !== 'active' || !s.jobs.some(j => j.orderIds.includes(id))) fail('준비 완료 후 수령 처리할 수 있습니다.');
    if (!o.paid) fail('수납 확인 후 인계할 수 있습니다.');
    if (o.receivedAt) fail('이미 인계 완료된 주문입니다.');
    o.receivedAt = Date.now();
  }
  const owed = (s, partner, date) => s.jobs.filter(j => j.partner === partner && (!date || j.day === date)).reduce((n, j) => n + j.amount, 0);
  const paid = (s, partner, date) => s.payments.filter(p => p.partner === partner && (!date || p.day === date)).reduce((n, p) => n + p.amount, 0);
  function recordPayment(s, partner, date, amount, memo) {
    amount = Number(amount);
    const remaining = owed(s, partner, date) - paid(s, partner, date);
    if (!s.partners.some(p => p.id === partner) || !Number.isSafeInteger(amount) || amount <= 0 || amount > remaining) fail('미지급 금액 이내의 양수 금액을 입력해 주세요.');
    s.payments.push({ id: uid(), partner, day: date, amount, memo: String(memo || '').slice(0, 100), at: Date.now() });
  }
  function addLot(s, input) {
    const grams = Math.round(Number(input.kg) * 1000), rate = Number(input.rate);
    const species = String(input.species || '').trim();
    if (!species || species.length > 30 || !Number.isSafeInteger(grams) || grams < 100 || grams > 50000 || !Number.isSafeInteger(rate) || rate < 100 || rate > 1000000 || !s.partners.some(p => p.id === input.partner)) fail('어종·중량·가격·손질 가게를 확인해 주세요.');
    const prefix = { '참돔': 'A', '광어': 'B', '농어': 'C' }[species] || 'F';
    const seq = 1 + Math.max(0, ...s.inventory.filter(l => l.id.startsWith(`${prefix}-`)).map(l => Number(l.id.split('-')[1])));
    const lot = { id: `${prefix}-${String(seq).padStart(3, '0')}`, species, grams, rate, tank: String(input.tank || '미지정').slice(0, 30), image: { '참돔': 'bream', '광어': 'flounder', '농어': 'seabass', '방어': 'yellowtail', '돌돔': 'rockbream' }[species] || '', date: s.businessDate, paused: false, pauseReason: '', partner: input.partner };
    s.inventory.push(lot); return lot;
  }
  function setLotPaused(s, id, paused, reason = '') {
    const lot = s.inventory.find(l => l.id === id);
    if (!lot) fail('재고를 찾을 수 없습니다.');
    if (used(s, id) || s.jobs.some(j => j.lotId === id)) fail('주문이 있거나 손질이 완료된 재고는 변경할 수 없습니다.');
    if (paused) {
      reason = String(reason).trim();
      if (!reason) fail('판매 보류 사유를 입력해 주세요.');
      lot.paused = true; lot.pauseReason = reason.slice(0, 120);
    } else {
      lot.paused = false; lot.pauseReason = '';
    }
    return lot;
  }
  const api = { PREPS, SLOTS, day, seed, activeOrders, used, reservationLabel, orderStage, slot, minutes, prepFee, placeOrder, payOrder, cancelOrder, expireOrders, completePrep, receiveOrder, owed, paid, recordPayment, addLot, setLotPaused };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.Market = api;
})(typeof window === 'undefined' ? globalThis : window);
