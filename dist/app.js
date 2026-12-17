(() => {
  'use strict';
  const M = window.Market;
  const KEY = 'test-fish-market-v2';
  const app = document.getElementById('app');
  const dialog = document.getElementById('modal');
  const content = document.getElementById('modal-content');
  const ui = { mode: 'shop', tab: 'orders', filter: 'available', species: '', orderFilter: 'all', search: '', settleDate: '', sound: false, warned: new Set(), storageError: false };
  const ARRIVAL_SEED = { date: '2026-12-07', lotCount: 120, rows: [
    ['넙치',1035,840],['양)넙치',350,1800],['농어',325,460],['양)농어',320,730],['참돔',80,100],['양)참돔',2920,3090],['우럭',225,0],['양)우럭',0,20],['감성어',0,100],['참숭어',1200,2420],['점성어',1670,1460],['찰넙치',0,180],['줄돔(국산)',5,3],['줄돔(수입)',0,0],['범돔',220,190],['감성돔(국산)',130,130],['감성돔(수입)',30,20],['벤자리',0,0],['민어',10,130],['도다리',2040,1130],['부시리',5,520],['자바리',20,0],['능성어',100,40],['붉바리',45,40],['줄전갱이',125,110],['방어(국산)',6000,6930],['방어(수입)',10480,12324],['잿방어',0,0],['쥐치',60,0],['전갱이',0,0],['강도다리',20,20],['기타',86,136]
  ] };
  const arrivals = structuredClone(ARRIVAL_SEED);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = n => `${Math.round(n).toLocaleString('ko-KR')}원`;
  const kg = grams => (grams / 1000).toLocaleString('ko-KR', { maximumFractionDigits: 3 });
  const icon = name => `<i data-lucide="${name}" aria-hidden="true"></i>`;
  const speciesImage = { '참돔':'bream', '광어':'flounder', '농어':'seabass', '방어':'yellowtail', '돌돔':'rockbream' };
  const fishImage = name => `assets/${name}.${['yellowtail','rockbream'].includes(name) ? 'png' : 'jpg'}`;
  const paymentNames = { transfer:'사전 계좌이체', onnuri:'온누리상품권', seafood:'수산대전상품권', cash:'현금', card:'카드' };
  const paymentLabel = o => o.paid ? `결제 확인됨 · ${paymentNames[o.paymentMethod] || paymentNames.transfer}` : o.paymentTiming === 'onsite' ? `현장 결제 예정 · ${paymentNames[o.paymentMethod] || '수단 미선택'}` : '사전 계좌이체 확인 대기';
  const badge = (text, color = '') => `<span class="badge ${color}">${esc(text)}</span>`;
  const partner = id => state.partners.find(p => p.id === id)?.name || '미지정';
  const code = o => `${o.day.slice(5).replace('-', '/')}-${String(o.seq).padStart(3, '0')}`;
  const dateLabel = d => new Intl.DateTimeFormat('ko-KR', { month: 'long', day: 'numeric', weekday: 'long', timeZone: 'Asia/Seoul' }).format(new Date(`${d}T12:00:00+09:00`));
  const empty = (text, symbol = 'inbox') => `<div class="empty-state">${icon(symbol)}<p>${text}</p></div>`;
  const jobFor = lotId => state.jobs.find(j => j.lotId === lotId);
  let state;
  function readState() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) { const s = JSON.parse(raw); if (s.version === 1 && Array.isArray(s.inventory) && Array.isArray(s.orders) && Array.isArray(s.jobs) && Array.isArray(s.payments) && Array.isArray(s.partners)) return s; }
    } catch { ui.storageError = true; }
    return null;
  }
  function persist() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { ui.storageError = true; } }
  state = readState() || M.seed();
  state.inventory.forEach(lot => { if (!lot.image && speciesImage[lot.species]) lot.image = speciesImage[lot.species]; });
  const demoSeed = M.seed();
  for (const lot of demoSeed.inventory.filter(item => ['D-002', 'A-005', 'B-004', 'E-001'].includes(item.id))) {
    if (!state.inventory.some(item => item.id === lot.id)) state.inventory.push(lot);
  }
  const pausedSample = state.inventory.find(item => item.id === 'A-003' && item.paused && !item.pauseReason);
  if (pausedSample) pausedSample.pauseReason = '샘플: 이월 재고 상태 확인 전';
  if (!state.orders.some(order => order.lotId === 'D-002' && order.name === '샘플 손님 O' && order.last4 === '0000')) {
    M.placeOrder(state, { lotId: 'D-002', shares: 1, slotId: 'morning', prep: 'sashimi', name: '샘플 손님 O', last4: '0000', fulfillment: 'pickup' }, { seed: true, paid: true });
  }
  if (!state.orders.some(order => order.lotId === 'E-001' && order.name === '현장결제 샘플' && order.last4 === '0000')) {
    M.placeOrder(state, { lotId: 'E-001', shares: 2, slotId: 'morning', prep: 'fillet', name: '현장결제 샘플', last4: '0000', fulfillment: 'pickup', paymentTiming: 'onsite', paymentMethod: 'onnuri' }, { seed: true, paid: false });
  }
  if (!state.jobs.some(job => job.lotId === 'E-001') && M.used(state, 'E-001') === 2) M.completePrep(state, 'E-001');
  for (const [lotId, name] of [['D-001', '샘플 손님 M'], ['C-001', '샘플 손님 G']]) {
    const order = state.orders.find(o => o.lotId === lotId && o.name === name && o.last4 === '0000' && o.shares === 1);
    const lot = state.inventory.find(item => item.id === lotId);
    if (!order || !lot) continue;
    order.shares = 2;
    order.grams = lot.grams;
    order.fishPrice = Math.round(lot.grams * lot.rate / 1000);
    order.prepFee = M.prepFee(lot.grams, order.prep);
    order.total = order.fishPrice + order.prepFee + order.deliveryFee;
  }
  if (M.expireOrders(state)) persist();
  persist(); ui.settleDate = state.businessDate;
  function focusSection(id) {
    const target = document.getElementById(id);
    if (!target) return;
    target.focus({ preventScroll: true });
    target.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  }
  function toast(text) {
    const el = document.getElementById('toast'); el.textContent = text; el.classList.add('visible');
    clearTimeout(toast.timer); toast.timer = setTimeout(() => el.classList.remove('visible'), 4200);
  }
  function hydrateIcons() { if (window.lucide) window.lucide.createIcons(); }
  async function mutate(fn) {
    const run = () => {
      const latest = readState(); if (latest) state = latest;
      const value = fn(state); persist(); render(); return value;
    };
    if (navigator.locks) return navigator.locks.request(KEY, run);
    return run();
  }
  function status(o) {
    if (o.status === 'cancelled') return { text: o.refundDue ? '취소 · 환불 확인 필요' : '취소됨', color: o.refundDue ? 'red' : '' };
    if (o.receivedAt) return { text: '인계 완료', color: '' };
    if (jobFor(o.lotId)) return { text: '준비 완료', color: 'green' };
    if (M.used(state, o.lotId) < 2) return { text: '반반 매칭 대기', color: 'orange' };
    if (!o.paid && o.paymentTiming === 'onsite') return { text: '현장 결제 예정', color: 'blue' };
    if (!o.paid) return { text: '계좌이체 확인 대기', color: 'blue' };
    return { text: '준비 예정', color: 'green' };
  }
  function heading(title, sub, actions = '', eyebrow = '테스트 수산') {
    return `<section class="page-heading"><div><div class="eyebrow">${eyebrow}</div><h1>${title}</h1><p class="heading-sub">${sub}</p></div>${actions ? `<div class="heading-actions">${actions}</div>` : ''}</section>`;
  }
  function stockCard(lot) {
    const orders = M.activeOrders(state, lot.id), occupied = M.used(state, lot.id);
    const waiting = occupied === 1;
    const available = occupied < 2 && !lot.paused && !jobFor(lot.id);
    const title = lot.paused ? '판매 보류' : occupied === 2 ? '예약 완료' : waiting ? '반반 매칭 중' : '판매 가능';
    const col = lot.paused ? '' : waiting ? 'orange' : occupied === 2 ? '' : 'green';
    const remainingPrice = waiting ? Math.round(lot.grams * lot.rate / 1000) - orders[0].fishPrice : Math.round(lot.grams * lot.rate / 1000);
    return `<article class="fish-card ${available ? 'is-available' : 'is-unavailable'}" data-lot="${lot.id}">
      <div class="fish-picture">${lot.image ? `<img src="${fishImage(lot.image)}" alt="${esc(lot.species)} 샘플 사진" loading="lazy">` : icon('fish')}<span class="fish-code">${lot.id}</span>${badge(title, col)}</div>
      <div class="fish-body"><div class="fish-title"><h3>${esc(lot.species)}</h3><strong>${kg(lot.grams)}kg</strong></div>
      <p class="fish-note">${icon('map-pin')}${esc(lot.tank)}<span>·</span>${lot.date === state.businessDate ? '오늘 입고' : '이월 재고'}</p>
      <div class="price">${money(remainingPrice)}<small>${waiting ? `반 마리 ${kg(lot.grams / 2)}kg` : '한 마리'} · kg당 ${money(lot.rate)}</small></div>
      <div class="split-meter" aria-label="${occupied}/2 예약"><span class="${occupied > 0 ? 'filled' : ''}"></span><span class="${occupied > 1 ? 'filled' : ''}"></span></div>
      <p class="match-note ${waiting ? 'waiting' : ''}">${waiting ? `${M.slot(orders[0].slotId).time} 회차 · ${orders[0].fulfillment === 'delivery' ? '배송' : '방문수령'} · 반 마리 남음` : lot.paused ? '매장 확인 전 판매 보류' : occupied === 2 ? '고객 예약이 완료되었습니다' : lot.grams >= 2000 ? '한 마리 또는 반 마리 주문 가능' : '한 마리 주문 가능'}</p>
      <button class="${available ? waiting ? 'secondary' : 'primary' : ''}" data-action="order" data-id="${lot.id}" ${available ? '' : 'disabled'}>${available ? icon(waiting ? 'users' : 'plus') : icon('check')}${available ? waiting ? '나머지 반 주문' : '주문하기' : title}</button></div></article>`;
  }
  function miniOrder(o) {
    const lot = state.inventory.find(l => l.id === o.lotId), st = status(o);
    return `<article class="order-mini"><div class="order-mini-top"><span class="order-number">${String(o.seq).padStart(3, '0')}</span>${badge(st.text, st.color)}</div>
    <h3>${esc(lot.species)} ${o.shares === 1 ? '반 마리' : '한 마리'} · ${kg(o.grams)}kg</h3>
    <p>${M.PREPS[o.prep].name} · ${M.slot(o.slotId).time} ${o.fulfillment === 'delivery' ? '배송 인계' : '방문수령'}<br>${paymentLabel(o)}</p>
    <div class="order-mini-bottom"><strong>${money(o.total)}</strong><button class="small" data-action="receipt" data-id="${o.id}">${icon('receipt-text')}주문서</button></div></article>`;
  }
  function shop() {
    const available = state.inventory.filter(l => !l.paused && M.used(state, l.id) < 2 && !jobFor(l.id));
    const waiting = available.filter(l => M.used(state, l.id) === 1);
    const orders = state.orders.filter(o => o.day === state.businessDate && o.status === 'active');
    const mine = state.orders.filter(o => o.mine).slice().reverse();
    const filtered = state.inventory.filter(l => !l.paused && (ui.filter === 'all' || (ui.filter === 'available' ? M.used(state, l.id) < 2 && !jobFor(l.id) : ui.filter === 'waiting' ? M.used(state, l.id) === 1 : M.used(state, l.id) === 2)) && (!ui.species || l.species === ui.species));
    return `<section class="shop-hero" aria-labelledby="shop-title">
        <div class="hero-copy"><p class="eyebrow">${icon('waves')}노량진에서 만나는 오늘의 선택</p>
          <h1 id="shop-title">한 마리도,<br><span>반 마리도.</span></h1>
          <p class="hero-description">먹고 싶은 만큼 골라요.<br>손질부터 수령까지, 내 취향에 딱 맞게.</p>
          <div class="hero-actions"><button class="primary" data-action="browse">오늘의 생선 고르기 ${icon('arrow-down')}</button><button class="hero-order-link" data-action="my-orders">${icon('receipt-text')}내 주문${mine.length ? ` <span class="count">${mine.length}</span>` : ''}</button></div>
          <p class="hero-date">${icon('calendar-days')}${dateLabel(state.businessDate)}<span>· 시연용 점포 재고</span></p>
        </div>
        <div class="hero-visual"><img src="assets/bream.jpg" alt="참돔 참고 사진" fetchpriority="high"><div class="hero-photo-caption"><span>내 취향대로 고르는</span><strong>오늘의 한 접시</strong><small>참돔 참고 사진</small></div><span class="hero-stamp">생선 선택<br><b>01 — 03</b><br>손질 · 수령</span></div>
      </section>`
      + `<section class="market-strip" aria-label="오늘 현황"><div class="strip-item"><div class="strip-label">${icon('fish')}판매 가능</div><div class="strip-value">${available.length}<small>마리</small></div></div><div class="strip-item"><div class="strip-label">${icon('users')}반반 매칭 대기</div><div class="strip-value">${waiting.length}<small>마리</small></div></div><div class="strip-item"><div class="strip-label">${icon('shopping-bag')}오늘 접수</div><div class="strip-value">${orders.length}<small>건</small></div></div><div class="strip-item"><div class="strip-label">${icon('utensils')}손질비 / kg</div><div class="strip-value">오로시 2,000 · 회 4,000원</div></div></section>
      <div class="shop-layout"><section class="shop-main" id="catalog" tabindex="-1" aria-labelledby="catalog-title"><div class="catalog-heading"><div><p class="eyebrow">오늘은 어떤 생선이 좋을까요?</p><h2 id="catalog-title">오늘의 생선</h2></div><span class="catalog-count">${filtered.length}개 상품</span></div><div class="filter-bar"><div class="tabs" aria-label="판매 상태">${[['available','주문 가능'],['waiting','반반 대기'],['all','전체'],['sold','예약 완료']].map(([v,t]) => `<button data-stock-filter="${v}" class="${ui.filter === v ? 'active' : ''}" aria-pressed="${ui.filter === v}">${t}</button>`).join('')}</div><select id="species-filter" aria-label="어종 선택"><option value="">모든 어종</option>${[...new Set(state.inventory.map(l=>l.species))].map(x => `<option ${ui.species === x ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></div>
      <div class="fish-grid">${filtered.map(stockCard).join('')}</div>${!filtered.length ? empty('해당 조건의 생선이 없습니다.', 'fish') : ''}</section>
      <aside class="order-aside" id="my-orders" tabindex="-1"><div class="aside-heading"><h2>내 주문</h2><span class="count">${mine.length}</span></div>${mine.length ? mine.slice(0, 5).map(miniOrder).join('') : empty('아직 접수한 주문이 없어요.<br><span>마음에 드는 생선을 골라보세요.</span>', 'shopping-basket')}${mine.length > 5 ? `<button class="text-button" data-action="all-mine">전체 ${mine.length}건 보기</button>` : ''}<div class="order-guide"><h3>주문은 이렇게</h3><ol><li><span>01</span><div><strong>생선과 수량 선택</strong><p>한 마리 또는 반 마리</p></div></li><li><span>02</span><div><strong>원하는 손질 선택</strong><p>오로시 또는 회뜨기</p></div></li><li><span>03</span><div><strong>수령 시간 선택</strong><p>방문수령 또는 당일배송</p></div></li></ol><p class="guide-note">반 마리는 2kg 이상 생선만 가능하며,<br>같은 회차·수령 방식의 짝이 필요해요.</p></div><div class="aside-rates"><h3>${icon('utensils')}손질비 안내</h3><div><span>오로시</span><strong>2,000원 / kg</strong></div><div><span>회뜨기</span><strong>4,000원 / kg</strong></div><p class="field-caption">생선 가격에 손질비가 별도로 더해집니다.</p></div></aside></div><div class="market-reference">${marketArrivals()}</div>`;
  }
  function arrivalTotals() { return arrivals.rows.reduce((t,r)=>({today:t.today+Number(r[1]||0),previous:t.previous+Number(r[2]||0)}),{today:0,previous:0}); }
  function marketArrivals() {
    const total=arrivalTotals();
    return `<section class="arrival-section"><div class="arrival-heading"><div><div class="eyebrow">MARKET-WIDE ARRIVALS</div><h2>노량진 시장 전체 활어 입하량</h2><p>시장 반입 참고자료 · 특정 점포의 입고·판매 가능 재고가 아닙니다.</p></div><span class="badge blue">${arrivals.date} · ${Number(arrivals.lotCount||0).toLocaleString('ko-KR')}대</span></div>
      <div class="arrival-totals"><div><small>금일 시장 입하</small><strong>${total.today.toLocaleString('ko-KR')}<small>kg</small></strong></div><div><small>전일 시장 입하</small><strong>${total.previous.toLocaleString('ko-KR')}<small>kg</small></strong></div></div>
      <details><summary>어종별 입하량 보기</summary><div class="table-wrap"><table><thead><tr><th>품목</th><th class="right">금일 (kg)</th><th class="right">전일 (kg)</th></tr></thead><tbody>${arrivals.rows.map(r=>`<tr><td>${esc(r[0])}</td><td class="right">${Number(r[1]||0).toLocaleString('ko-KR')}</td><td class="right">${Number(r[2]||0).toLocaleString('ko-KR')}</td></tr>`).join('')}</tbody><tfoot><tr><th>합계</th><th class="right">${total.today.toLocaleString('ko-KR')}</th><th class="right">${total.previous.toLocaleString('ko-KR')}</th></tr></tfoot></table></div></details>
      <details class="arrival-original"><summary>원본 입하량 사진 보기</summary><a href="assets/market-arrivals-20261207.png" target="_blank" rel="noopener"><img src="assets/market-arrivals-20261207.png" alt="2026년 12월 7일 노량진 수산시장 활어 입하량 원본표"></a><p class="field-caption">사용자가 제공한 2026년 12월 7일 시장 전체 입하량 자료입니다. 개별 점포의 재고와는 별도입니다.</p></details></section>`;
  }
  function arrivalEditor() {
    return `<div class="toolbar"><div><h2>시장 전체 입하량 자료</h2><p class="heading-sub">고객 주문 화면에 공개되는 참고 자료입니다. 개별 점포 재고와는 별도입니다.</p></div></div>${marketArrivals()}<p class="notice gray">제공받은 자료 이미지를 그대로 게시하고, 어종별 수치는 함께 참고할 수 있도록 표시합니다. 매장관리에서 일일 입력할 필요는 없습니다.</p>`;
  }
  function clockControl() {
    return `<div class="clock-control">${icon('clock-3')}<label for="demo-clock">시연 시각</label><input id="demo-clock" type="time" value="${state.clock}" aria-label="시연 기준 시각"><button class="icon-button ${ui.sound ? 'secondary' : ''}" data-action="sound" aria-label="준비 알림 소리 ${ui.sound ? '끄기' : '켜기'}" title="준비 알림 소리 ${ui.sound ? '끄기' : '켜기'}">${icon(ui.sound ? 'volume-2' : 'volume-x')}</button></div>`;
  }
  function admin() {
    const tabs = [['orders', '주문 관리', 'clipboard-list'], ['inventory', '재고 관리', 'fish'], ['arrivals','시장 입하량','ship'], ['settle', '손질비 정산', 'wallet']];
    return heading('매장 관리', `${dateLabel(state.businessDate)} · ${state.partners.length}개 손질 가게`, clockControl())
      + `<nav class="admin-nav" aria-label="매장 관리 메뉴">${tabs.map(([v,t,i]) => `<button data-admin-tab="${v}" aria-pressed="${ui.tab === v}" class="${ui.tab === v ? 'active' : ''}">${icon(i)}${t}</button>`).join('')}</nav>`
      + (ui.tab === 'inventory' ? inventory() : ui.tab === 'arrivals' ? arrivalEditor() : ui.tab === 'settle' ? settlement() : orderManagement());
  }
  function dueGroups() {
    return state.inventory.filter(l => {
      const os = M.activeOrders(state, l.id);
      return os.length && os[0].day === state.businessDate && M.used(state, l.id) === 2 && os.every(o => o.paid || o.paymentTiming === 'onsite') && !jobFor(l.id) && M.minutes(state.clock) >= M.slot(os[0].slotId).minute - 60;
    });
  }
  function orderManagement() {
    const active = state.orders.filter(o => o.status === 'active' && o.day === state.businessDate);
    const refunds = state.orders.filter(o => o.refundDue);
    const due = dueGroups();
    const groups = state.inventory.filter(l => M.activeOrders(state, l.id).some(o => o.day === state.businessDate)).sort((a,b) => M.slot(M.activeOrders(state,a.id)[0].slotId).minute - M.slot(M.activeOrders(state,b.id)[0].slotId).minute);
    const filtered = groups.filter(l => {
      const os = M.activeOrders(state,l.id), stage = M.orderStage(state,l.id);
      return (!ui.search || `${l.id} ${l.species} ${os.map(o => `${o.name} ${String(o.seq).padStart(3,'0')}`).join(' ')}`.toLowerCase().includes(ui.search.toLowerCase())) && (ui.orderFilter === 'all' || ui.orderFilter === stage);
    });
    return `<section class="owner-metrics"><div><small>접수 주문</small><strong>${active.length}<small> 건</small></strong></div><div><small>미수납 주문</small><strong>${active.filter(o=>!o.paid).length}<small> 건</small></strong></div><div><small>준비 알림</small><strong>${due.length}<small> 작업</small></strong></div><div><small>오늘 수납액</small><strong>${money(active.filter(o=>o.paid).reduce((n,o)=>n+o.total,0))}</strong></div></section>
    ${due.length ? `<div class="alert-band">${icon('bell-ring')}<div><strong>수령 준비 확인 ${due.length}건</strong><span>${due.map(l => {const sl=M.slot(M.activeOrders(state,l.id)[0].slotId);return `${l.id} ${l.species} · ${sl.time}${M.minutes(state.clock)>=sl.minute?' · 수령시각 지남':' · 1시간 전 알림'}`;}).join(' / ')}</span></div></div>` : ''}
    ${refunds.length ? `<div class="alert-band">${icon('circle-alert')}<div><strong>취소 주문 환불 확인 ${refunds.length}건</strong><span>실제 환불 후 완료 처리</span></div><button class="small" data-action="refunds">내역 확인</button></div>` : ''}
    <div class="toolbar"><div class="tabs">${[['all','전체'],['waiting','반반 대기'],['unpaid','미수납'],['settled','수납 완료'],['ready','준비 완료'],['done','인계 완료']].map(([v,t])=>`<button data-order-filter="${v}" class="${ui.orderFilter===v?'active':''}">${t}</button>`).join('')}</div><div class="search-box">${icon('search')}<input id="order-search" placeholder="번호·어종·주문자 검색" value="${esc(ui.search)}" aria-label="주문 검색"></div></div>
    ${filtered.map(groupOrder).join('') || empty('해당 조건의 주문이 없습니다.', 'clipboard-check')}`;
  }
  function groupOrder(lot) {
    const orders = M.activeOrders(state,lot.id), j = jobFor(lot.id), first = orders[0], sl = M.slot(first.slotId);
    const matched = M.used(state,lot.id) === 2, allReadyForPrep = orders.every(o=>o.paid || o.paymentTiming === 'onsite'), advancePending = orders.some(o=>!o.paid && o.paymentTiming !== 'onsite'), onsitePending = orders.some(o=>!o.paid && o.paymentTiming === 'onsite'), handedOff = orders.filter(o=>o.receivedAt).length, allDone = handedOff === orders.length;
    const label = allDone ? '인계 완료' : handedOff ? `일부 인계 완료 ${handedOff}/${orders.length}` : !matched ? '반반 매칭 중' : advancePending ? '미수납 · 계좌이체 확인 대기' : j && onsitePending ? '준비 완료 · 현장 수납 대기' : j ? '준비 완료' : onsitePending ? '현장 수납 예정 · 준비 대기' : '수납 완료 · 준비 대기';
    const groupTone = handedOff || j && !onsitePending && !advancePending ? 'green' : !matched ? 'orange' : advancePending || onsitePending ? 'blue' : 'green';
    return `<article class="group-order"><div class="group-header"><div class="group-info">${lot.image?`<img class="mini-photo" src="${fishImage(lot.image)}" alt="${esc(lot.species)}">`:`<span class="mini-photo mini-photo-fallback">${icon('fish')}</span>`}<div><h3>${lot.id} · ${esc(lot.species)} ${kg(lot.grams)}kg</h3><p>${sl.time}~${sl.end} · ${first.fulfillment === 'delivery' ? '당일배송' : '방문수령'} · ${esc(partner(lot.partner))}</p></div></div><div class="group-actions">${badge(label,groupTone)}${!j ? `<button class="primary" data-action="prepare" data-id="${lot.id}" ${matched&&allReadyForPrep?'':'disabled'} title="${!matched?'반반 매칭 완료 후 처리':!allReadyForPrep?'사전 계좌이체 확인 후 처리':'실제 손질 작업 완료 확인'}">${icon('check')}준비 완료</button>` : ''}</div></div>
    ${orders.map(o=>`<div class="order-row"><div><span class="number">${String(o.seq).padStart(3,'0')}</span><span class="label">${o.shares===1?'반 마리':'한 마리'} · 수령 ${kg(o.grams)}kg</span></div><div class="details"><strong>${esc(o.name)}</strong>${o.receivedAt?`<span class="handoff-status">${icon('circle-check')} 인계 완료 · ${new Date(o.receivedAt).toLocaleTimeString('ko-KR',{hour:'2-digit',minute:'2-digit',hour12:false})}</span>`:''}<span class="label">확인번호 ${esc(o.last4)}</span>${o.note?`<div class="row-note">${esc(o.note)}</div>`:''}</div><div class="details">${M.PREPS[o.prep].name} · ${kg(o.grams)}kg<span class="label">손질비 ${money(o.prepFee)}</span>${o.address?`<div class="row-note">${esc(o.address)}</div>`:''}</div><div class="row-money">${money(o.total)}<span class="label">${paymentLabel(o)}</span></div><div class="row-actions">${!o.paid?`<button class="secondary small" data-action="pay-order" data-id="${o.id}">${icon('banknote')}${o.paymentTiming==='onsite'?'수납 확인':'이체 확인'}</button>`:j&&!o.receivedAt?`<button class="primary small" data-action="receive" data-id="${o.id}">${icon(o.fulfillment==='delivery'?'truck':'package-check')}인계 완료</button>`:o.receivedAt?badge('인계 완료','green'):badge('수납 완료','green')}<button class="icon-button" data-action="receipt" data-id="${o.id}" aria-label="${String(o.seq).padStart(3,'0')} 주문서" title="주문서 보기">${icon('file-text')}</button></div></div>`).join('')}
    <div class="partner-mini"><span>${j?`손질 완료 ${j.completedClock} · 정산 내역 반영`:'손질 완료 시 정산 예정액'} ${money(orders.reduce((n,o)=>n+o.prepFee,0))}</span><span>생선 1마리 · 고객 ${orders.length}명</span></div></article>`;
  }
  function inventory() {
    return `<div class="toolbar"><div><h2>개체별 재고 · 꼬리표</h2><p class="heading-sub">실제 무게를 재고 수조 위치를 등록한 뒤, 꼬리표를 출력해 개체에 부착합니다.</p></div><button class="primary" data-action="add-lot">${icon('plus')}입고 등록</button></div>
    <div class="table-wrap"><table><thead><tr><th>관리번호 / 입고일</th><th>어종 · 원물 중량</th><th>kg당 판매가</th><th>수조 / 손질 가게</th><th>예약</th><th>상태</th><th class="right">관리</th></tr></thead><tbody>${state.inventory.map(l=>{
      const occupied=M.used(state,l.id), job=jobFor(l.id);
      return `<tr><td><strong>${l.id}</strong><small>${l.date}${l.date<state.businessDate?' · 이월':''}</small></td><td><strong>${esc(l.species)} ${kg(l.grams)}kg</strong><small>한 마리 ${money(Math.round(l.grams*l.rate/1000))}</small></td><td>${money(l.rate)}</td><td>${esc(l.tank)}<small>${esc(partner(l.partner))}</small></td><td>${M.reservationLabel(state,l.id)}</td><td>${badge(l.paused?'판매 보류':job?'손질 완료':occupied===2?'예약 완료':occupied===1?'반반 대기':'판매 가능',l.paused?'':occupied===1?'orange':occupied===2?'':'green')}${l.paused&&l.pauseReason?`<small class="pause-reason">사유: ${esc(l.pauseReason)}</small>`:''}</td><td class="right"><div class="inline-tools"><button class="small" data-action="print-tag" data-id="${l.id}">${icon('printer')}꼬리표</button><button class="small" data-action="toggle-lot" data-id="${l.id}" ${occupied||job?'disabled':''}>${icon(l.paused?'play':'pause')}${l.paused?'판매 재개':'판매 보류'}</button></div></td></tr>`;
    }).join('')}</tbody></table></div>`;
  }
  function settlement() {
    const date=ui.settleDate;
    const jobs=state.jobs.filter(j=>j.day===date), payments=state.payments.filter(p=>p.day===date);
    return `<div class="toolbar"><div><h2>손질 가게별 정산</h2><p class="heading-sub">작업 완료 ${jobs.length}건 · 지급 예정 ${money(jobs.reduce((n,j)=>n+j.amount,0))}</p></div><div class="inline-tools"><input id="settle-date" type="date" value="${date}" aria-label="정산 작업일"><button data-action="export-csv">${icon('download')}내역 내려받기</button></div></div>
    <div class="partner-grid">${state.partners.map(p=>{const total=M.owed(state,p.id,date),paid=M.paid(state,p.id,date);return `<article class="partner-card"><div class="partner-top"><h3>${icon('store')}${esc(p.name)}</h3>${badge(`${jobs.filter(j=>j.partner===p.id).length}건`)}</div><div class="partner-balance"><small>미지급 손질비</small>${money(total-paid)}</div><div class="partner-totals"><span>작업비 합계</span><strong>${money(total)}</strong></div><div class="partner-totals"><span>지급 기록 합계</span><strong>${money(paid)}</strong></div><button class="primary" data-action="payout" data-id="${p.id}" ${total>paid?'':'disabled'}>${icon('banknote')}지급 기록</button></article>`;}).join('')}</div>
    <div class="section-heading"><h2>작업 내역</h2><span class="heading-sub">${date}</span></div>${jobs.length?`<div class="table-wrap"><table><thead><tr><th>작업 / 완료 시각</th><th>손질 가게</th><th>생선 · 손질</th><th>연결 수령번호</th><th class="right">정산금액</th></tr></thead><tbody>${jobs.map(j=>`<tr><td><strong>${j.lotId}</strong><small>${j.completedClock}</small></td><td>${esc(partner(j.partner))}</td><td>${esc(j.fishLabel)}<small>${esc(j.prepLabel)}</small></td><td>${j.orderIds.map(id=>String(state.orders.find(o=>o.id===id)?.seq).padStart(3,'0')).join(', ')}</td><td class="right"><strong>${money(j.amount)}</strong></td></tr>`).join('')}</tbody></table></div>`:empty('손질 완료된 작업이 없습니다.', 'notebook-pen')}
    <div class="section-heading"><h2>지급 기록</h2></div><div class="payment-history">${payments.length?payments.slice().reverse().map(p=>`<div><span>${esc(partner(p.partner))}<small>${new Date(p.at).toLocaleString('ko-KR')} ${p.memo?'· '+esc(p.memo):''}</small></span><strong>${money(p.amount)}</strong></div>`).join(''):empty('지급 기록이 없습니다.', 'wallet')}</div>`;
  }
  function render() {
    const focus=document.activeElement?.id, pos=document.activeElement?.selectionStart;
    document.querySelectorAll('[data-mode]').forEach(b=>{b.classList.toggle('active',b.dataset.mode===ui.mode);b.setAttribute('aria-pressed',b.dataset.mode===ui.mode);});
    document.title=`테스트 수산 | ${ui.mode==='admin'?'매장 관리':'오늘의 생선'}`;
    app.innerHTML=(ui.storageError?'<div class="missing-storage">브라우저 저장이 불가능합니다. 이 창을 닫으면 변경 내역이 유지되지 않을 수 있습니다.</div>':'')+(ui.mode==='shop'?shop():admin());
    hydrateIcons();
    state.orders.filter(o=>o.cashReceiptRequested&&o.status==='active').forEach(o=>{const button=app.querySelector(`button[data-action="receipt"][data-id="${o.id}"]`),row=button?.closest('.order-row'),moneyCell=row?.querySelector('.row-money');if(moneyCell&&!moneyCell.querySelector('.receipt-request')){const marker=document.createElement('span');marker.className='receipt-request';marker.textContent='현금영수증 요청';moneyCell.append(marker);}});
    if(focus&&document.getElementById(focus)){const el=document.getElementById(focus);el.focus({preventScroll:true});if(typeof pos==='number'&&el.type==='text')el.setSelectionRange(pos,pos);}
  }
  function openModal(title, body, sub='') {
    content.innerHTML=`<div class="modal-head"><div><h2 id="modal-title">${title}</h2>${sub?`<p>${sub}</p>`:''}</div><button class="icon-button" data-action="close" aria-label="닫기" title="닫기">${icon('x')}</button></div><div class="modal-body">${body}</div>`;
    hydrateIcons();if(!dialog.open)dialog.showModal();
  }
  function confirmAction(title, text, yes, fn) {
    openModal(title,`<p style="font-size:15px;line-height:1.9">${esc(text)}</p><div class="form-error" id="confirm-error" role="alert"></div><div class="modal-actions"><button data-action="close">돌아가기</button><button class="primary" id="confirm-yes">${yes}</button></div>`);
    document.getElementById('confirm-yes').addEventListener('click',async e=>{e.currentTarget.disabled=true;try{await fn();dialog.close();}catch(error){document.getElementById('confirm-error').textContent=error.message;e.target.disabled=false;}});
  }
  function openOrder(id) {
    const lot=state.inventory.find(l=>l.id===id);if(!lot||lot.paused||M.used(state,id)>=2){toast('판매 가능한 재고가 아닙니다.');return;}
    const existing=M.activeOrders(state,id)[0];
    openModal(`${esc(lot.species)} 주문`, `<form id="order-form" data-lot-id="${id}"><div class="form-section-label" style="margin-top:0">구매 수량 · 원물 ${kg(lot.grams)}kg</div><div class="option-grid"><label class="option"><input type="radio" name="shares" value="2" ${existing?'disabled':'checked'}><span>한 마리<small>${kg(lot.grams)}kg</small></span></label><label class="option"><input type="radio" name="shares" value="1" ${existing?'checked':''} ${lot.grams<2000?'disabled':''}><span>반 마리<small>${lot.grams<2000?'2kg 이상만 가능':`${kg(lot.grams/2)}kg · 짝 매칭 필요`}</small></span></label></div>
    <div class="form-section-label">손질 방식</div><div class="option-grid">${Object.entries(M.PREPS).map(([k,p])=>`<label class="option"><input type="radio" name="prep" value="${k}" ${k==='sashimi'?'checked':''}><span>${p.name}<small>${money(p.rate)} / kg</small></span></label>`).join('')}</div>
    <div class="form-section-label">수령 방식</div><div class="option-grid"><label class="option"><input type="radio" name="fulfillment" value="pickup" ${!existing||existing.fulfillment==='pickup'?'checked':''} ${existing?.fulfillment==='delivery'?'disabled':''}><span>방문수령<small>매장 방문</small></span></label><label class="option"><input type="radio" name="fulfillment" value="delivery" ${existing?.fulfillment==='delivery'?'checked':''} ${existing?.fulfillment==='pickup'?'disabled':''}><span>당일배송<small>시연 요금 6,000원 / 주문</small></span></label></div>
    <div class="form-section-label">결제 방식</div><div class="option-grid"><label class="option"><input type="radio" name="paymentTiming" value="advance" checked><span>사전 계좌이체<small>이체 후 매장에서 확인</small></span></label><label class="option"><input type="radio" name="paymentTiming" value="onsite"><span>현장 결제<small>온누리·수산대전 등</small></span></label></div>
    <label class="field" id="onsite-method-field" style="margin-top:14px" hidden>현장 결제 수단<select name="paymentMethod" id="payment-method" disabled><option value="onnuri">온누리상품권</option><option value="seafood">수산대전상품권</option><option value="cash">현금</option><option value="card">카드</option></select><span class="field-caption">상품권 사용 가능 여부와 대상 품목은 매장에 확인해 주세요.</span></label>
    <label class="field" style="margin-top:18px">수령 회차<select name="slotId" id="order-slot" required>${M.SLOTS.map(sl=>{
      const other=existing&&existing.slotId!==sl.id, closed=M.minutes(state.clock)>=sl.minute-30;
      const booked=new Set(state.orders.filter(o=>o.status==='active'&&o.day===state.businessDate&&o.slotId===sl.id).map(o=>o.lotId));
      const full=!booked.has(id)&&booked.size>=sl.capacity;
      return `<option value="${sl.id}" ${other||closed||full?'disabled':''} ${existing?.slotId===sl.id?'selected':''}>${sl.name} ${sl.time}~${sl.end}${closed?' · 마감':full?' · 준비 수량 마감':''}</option>`;
    }).join('')}</select></label>${existing?'<div class="notice orange">먼저 접수된 반 마리와 같은 회차·수령 방식으로 매칭됩니다.</div>':''}
    <div class="form-grid" style="margin-top:18px"><label class="field">주문자 이름<input name="name" maxlength="20" placeholder="테스트 손님" autocomplete="off" required></label><label class="field">수령 확인번호<input name="last4" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" placeholder="숫자 4자리" autocomplete="off" required></label></div>
    <label class="field" id="address-field" hidden>시연용 배송지<input name="address" placeholder="실제 개인정보 대신 가상 주소" maxlength="150" autocomplete="off"></label><label class="field">요청사항 <span class="field-caption">선택 · 손질, 포장, 방문 예정 관련 내용을 적어주세요.</span><textarea name="note" maxlength="300" placeholder="예: 껍질은 남겨주세요. 오후 6시쯤 방문하겠습니다." autocomplete="off"></textarea></label>
    <div id="order-bill"></div><div class="notice gray">원물 중량 기준 시연 금액 · 손질 후 제공 중량과 다릅니다.<br>사전 계좌이체 미확인 주문은 20분 후 해제되며, 현장결제 주문은 수납 확인 전까지 미수납으로 표시됩니다.<br>결제·배송은 실제 처리되지 않습니다.</div><div id="order-error" class="form-error" role="alert"></div><div class="modal-actions"><button type="button" data-action="close">닫기</button><button class="primary" type="submit">${icon('shopping-basket')}주문 신청</button></div></form>`, `${id} · ${dateLabel(state.businessDate)} · kg당 ${money(lot.rate)}`);
    const form=document.getElementById('order-form');
    const receiptRequest=document.createElement('label');receiptRequest.className='option receipt-request-option';receiptRequest.innerHTML='<input type="checkbox" name="cashReceiptRequested" value="true"><span>현금영수증 요청<small>발급 정보는 매장에서 기존 방식으로 확인합니다.</small></span>';form.querySelector('textarea[name="note"]').closest('label').before(receiptRequest);
    function updateBill(){const fd=new FormData(form),shares=Number(fd.get('shares')),prep=fd.get('prep'),delivery=fd.get('fulfillment')==='delivery',onsite=fd.get('paymentTiming')==='onsite';const grams=lot.grams*shares/2;const fishPrice=shares===2?Math.round(lot.grams*lot.rate/1000):existing?Math.round(lot.grams*lot.rate/1000)-existing.fishPrice:Math.round(lot.grams*lot.rate/2000);const fee=M.prepFee(grams,prep),ship=delivery?6000:0;
      document.getElementById('address-field').hidden=!delivery;form.elements.address.required=delivery;
      const methodField=document.getElementById('onsite-method-field'),methodSelect=document.getElementById('payment-method');methodField.hidden=!onsite;methodSelect.disabled=!onsite;
      document.getElementById('order-bill').innerHTML=`<div class="bill"><div><span>생선대금 · ${kg(grams)}kg</span><strong>${money(fishPrice)}</strong></div><div><span>${M.PREPS[prep].name} · ${kg(grams)}kg × ${money(M.PREPS[prep].rate)}</span><strong>${money(fee)}</strong></div>${delivery?`<div><span>배송비 · 시연 요금</span><strong>${money(ship)}</strong></div>`:''}<div class="total"><span>총 결제 예정액</span><strong>${money(fishPrice+fee+ship)}</strong></div></div>`;
    }
    form.addEventListener('change',updateBill);updateBill();
    form.addEventListener('submit',async e=>{e.preventDefault();const submit=form.querySelector('[type=submit]');submit.disabled=true;const values=Object.fromEntries(new FormData(form));try{const o=await mutate(s=>{M.expireOrders(s);return M.placeOrder(s,{...values,lotId:id,mine:true});});receipt(o.id);toast(o.shares===2?'한 마리 주문 접수':M.used(state,id)===2?'반반 주문 접수 · 매칭 완료':'반 마리 주문 접수 · 나머지 반 대기');}catch(error){document.getElementById('order-error').textContent=error.message;submit.disabled=false;}});
  }
  function receipt(id) {
    const o=state.orders.find(o=>o.id===id);if(!o)return;const lot=state.inventory.find(l=>l.id===o.lotId),st=status(o),j=jobFor(lot.id);
    openModal('주문서',`<div class="receipt-date">${dateLabel(o.day)} · 수령번호</div><div class="receipt-code">${String(o.seq).padStart(3,'0')}</div><div style="text-align:center">${badge(st.text,st.color)}</div><dl class="receipt-list"><div><dt>주문 식별번호</dt><dd>${code(o)}</dd></div><div><dt>상품</dt><dd>${esc(lot.species)} ${kg(o.grams)}kg · ${o.shares===1?'반 마리':'한 마리'}</dd></div><div><dt>손질</dt><dd>${M.PREPS[o.prep].name} · ${money(o.prepFee)}</dd></div><div><dt>수령</dt><dd>${M.slot(o.slotId).time}~${M.slot(o.slotId).end} · ${o.fulfillment==='pickup'?'방문수령':'당일배송 인계'}</dd></div><div><dt>주문자 / 확인번호</dt><dd>${esc(o.name)} / ${esc(o.last4)}</dd></div><div><dt>총금액</dt><dd>${money(o.total)}</dd></div><div><dt>결제 방식</dt><dd>${paymentNames[o.paymentMethod]||paymentNames.transfer}</dd></div><div><dt>결제 상태</dt><dd>${o.paid?'수납 확인됨':o.paymentTiming==='onsite'?'현장 결제 예정':'계좌이체 확인 대기'}</dd></div>${o.cancelReason?`<div><dt>취소 사유</dt><dd>${esc(o.cancelReason)}</dd></div>`:''}</dl>${!o.paid&&o.status==='active'?'<div class="notice">시연 주문입니다. 실제 결제는 처리되지 않으며 매장 관리 화면에서 수납 확인을 시험할 수 있습니다.</div>':''}<div class="modal-actions">${o.status==='active'&&!j?`<button type="button" class="danger" data-action="cancel-order" data-id="${o.id}">${icon('x')}주문 취소</button>`:''}<button class="primary" data-action="close">확인</button></div>`);
  }
  function openAddLot() {
    openModal('개체 입고 등록',`<form id="lot-form"><div class="form-grid"><label class="field">어종<input name="species" maxlength="30" placeholder="예: 방어(국산)" required></label><label class="field">직접 잰 원물 중량 / kg<input name="kg" type="number" min="0.1" max="50" step="0.001" placeholder="3.250" required></label><label class="field">판매 가격 / kg<input name="rate" type="number" min="100" max="1000000" step="1" placeholder="38000" required></label><label class="field">수조 위치<input name="tank" maxlength="30" placeholder="예: 2번 수조" required></label></div><label class="field">손질 정산 대상<select name="partner">${state.partners.map(p=>`<option value="${p.id}">${esc(p.name)}</option>`).join('')}</select></label><div class="notice">사장님이 개체별로 무게를 재고 입력합니다. 저장 후 발급되는 관리번호를 실물 꼬리표에 표시해 주세요.</div><div id="lot-error" class="form-error" role="alert"></div><div class="modal-actions"><button type="button" data-action="close">취소</button><button type="submit" class="primary">${icon('plus')}입고 등록</button></div></form>`);
    document.getElementById('lot-form').addEventListener('submit',async e=>{e.preventDefault();const f=e.currentTarget;try{const l=await mutate(s=>M.addLot(s,Object.fromEntries(new FormData(f))));dialog.close();toast(`${l.id} 입고 등록 완료`);}catch(error){document.getElementById('lot-error').textContent=error.message;}});
  }
  function printTag(id) {
    const lot=state.inventory.find(l=>l.id===id);if(!lot)return;
    const area=document.getElementById('print-area');
    area.innerHTML=`<article class="fish-tag"><strong class="tag-id">${esc(lot.id)}</strong><h1>${esc(lot.species)}</h1><dl><div><dt>실측 중량</dt><dd>${kg(lot.grams)} kg</dd></div><div><dt>수조</dt><dd>${esc(lot.tank)}</dd></div><div><dt>입고일</dt><dd>${esc(lot.date)}</dd></div></dl><p>노량진 테스트 수산</p></article>`;
    area.hidden=false;document.body.classList.add('tag-printing');window.print();document.body.classList.remove('tag-printing');area.hidden=true;
  }
  function openPayout(id) {
    const date=ui.settleDate,due=M.owed(state,id,date)-M.paid(state,id,date);if(due<=0){toast('미지급 금액이 없습니다.');return;}
    openModal('손질비 지급 기록',`<form id="payout-form"><div class="partner-balance"><small>${esc(partner(id))} · ${date} 작업분 미지급</small>${money(due)}</div><label class="field">실제로 지급한 금액 / 원<input name="amount" type="number" step="1" min="1" max="${due}" value="${due}" required></label><label class="field">메모 <span class="field-caption">선택</span><input name="memo" maxlength="100" placeholder="예: 현금 지급 / 계좌이체 확인"></label><div class="notice orange">실제 지급 후 기록하는 항목입니다. 이 버튼으로 송금되지는 않습니다.</div><div id="payout-error" class="form-error" role="alert"></div><div class="modal-actions"><button type="button" data-action="close">닫기</button><button class="primary" type="submit">${icon('check')}지급 기록 저장</button></div></form>`);
    document.getElementById('payout-form').addEventListener('submit',async e=>{e.preventDefault();const f=e.currentTarget;const submit=f.querySelector('[type=submit]');submit.disabled=true;try{const fd=new FormData(f);await mutate(s=>M.recordPayment(s,id,date,fd.get('amount'),fd.get('memo')));dialog.close();toast('지급 내역을 기록했습니다.');}catch(error){document.getElementById('payout-error').textContent=error.message;submit.disabled=false;}});
  }
  function csvExport() {
    const date=ui.settleDate;
    const rows=[['구분','작업일','손질가게','관리번호','내용','금액','지급기록일']];
    state.jobs.filter(j=>j.day===date).forEach(j=>rows.push(['작업',j.day,partner(j.partner),j.lotId,j.prepLabel,j.amount,'']));
    state.payments.filter(p=>p.day===date).forEach(p=>rows.push(['지급',p.day,partner(p.partner),'',p.memo,p.amount,new Date(p.at).toISOString()]));
    state.partners.forEach(p=>rows.push(['미지급',date,p.name,'','',M.owed(state,p.id,date)-M.paid(state,p.id,date),'']));
    const cell=x=>{let t=String(x??'');if(/^[=+@\-\t\r]/.test(t))t="'"+t;return '"'+t.replace(/"/g,'""')+'"';};
    const blob=new Blob(['\ufeff'+rows.map(r=>r.map(cell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8;'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=`테스트수산_손질정산_${date}.csv`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);toast('정산 CSV를 내려받았습니다.');
  }
  async function action(name,id) {
    switch(name){
      case 'close':dialog.close();break;
      case 'order':openOrder(id);break;
      case 'receipt':receipt(id);break;
      case 'browse':focusSection('catalog');break;
      case 'my-orders':focusSection('my-orders');break;
      case 'all-mine':openModal('내 주문',state.orders.filter(o=>o.mine).slice().reverse().map(miniOrder).join(''));break;
      case 'add-lot':openAddLot();break;
      case 'print-tag':printTag(id);break;
      case 'payout':openPayout(id);break;
      case 'export-csv':csvExport();break;
      case 'pay-order':{const o=state.orders.find(x=>x.id===id),method=paymentNames[o?.paymentMethod]||paymentNames.transfer;confirmAction(o?.paymentTiming==='onsite'?'현장 결제 수납 확인':'계좌이체 입금 확인',`${method}로 ${money(o?.total||0)}을 실제로 받았는지 확인한 뒤 기록해 주세요.`, '수납 확인',async()=>{await mutate(s=>M.payOrder(s,id));toast('수납 확인 완료');});break;}
      case 'prepare':confirmAction('준비 완료 확인','해당 생선의 모든 고객분 손질과 포장이 실제로 완료되었습니까? 완료하면 손질비가 정산 내역에 반영됩니다.','손질·포장 완료',async()=>{await mutate(s=>M.completePrep(s,id));toast('준비 완료 · 손질비 정산 내역 반영');});break;
      case 'receive':{const o=state.orders.find(o=>o.id===id);confirmAction('인계 완료 확인',`수령번호 ${code(o)}, ${o.name}님의 확인번호를 대조하고 실제 상품을 인계했습니까?`,'인계 완료',async()=>{await mutate(s=>M.receiveOrder(s,id));toast('인계 완료 처리했습니다.');});break;}
      case 'cancel-order':confirmAction('주문 취소','손질 전 주문을 취소합니다. 이미 받은 결제금액은 자동 환불되지 않으며 매장에 환불 확인 내역으로 남습니다.','주문 취소',async()=>{await mutate(s=>M.cancelOrder(s,id));toast('주문 취소 · 재고 반영 완료');});break;
      case 'toggle-lot':{const l=state.inventory.find(l=>l.id===id);if(l.paused){confirmAction('판매 재개','재고 상태를 확인하고 판매를 재개하시겠습니까?','판매 재개',async()=>{await mutate(s=>M.setLotPaused(s,id,false));toast('판매를 재개했습니다.');});}else{openModal('판매 보류 사유',`<form id="pause-form"><label class="field">보류 사유<input name="reason" maxlength="120" placeholder="예: 실물 상태 확인 필요" required></label><p class="field-caption">입력한 사유는 재고 목록의 상태 아래에 표시됩니다.</p><div id="pause-error" class="form-error" role="alert"></div><div class="modal-actions"><button type="button" data-action="close">취소</button><button class="primary" type="submit">판매 보류</button></div></form>`);document.getElementById('pause-form').addEventListener('submit',async e=>{e.preventDefault();const form=e.currentTarget,button=form.querySelector('[type="submit"]');button.disabled=true;try{const reason=new FormData(form).get('reason');await mutate(s=>M.setLotPaused(s,id,true,reason));dialog.close();toast('판매 보류 사유를 저장했습니다.');}catch(error){document.getElementById('pause-error').textContent=error.message;button.disabled=false;}});}break;}
      case 'refunds':openModal('취소 주문 · 환불 확인',state.orders.filter(o=>o.refundDue).map(o=>`<div class="order-mini"><h3>${code(o)} · ${esc(o.name)}</h3><p>${esc(o.cancelReason)}</p><div class="order-mini-bottom"><strong>${money(o.total)}</strong><button class="small danger" data-action="refund-done" data-id="${o.id}">환불 확인</button></div></div>`).join(''));break;
      case 'refund-done':confirmAction('환불 완료 확인','실제로 환불한 뒤 완료 처리해 주세요. 이 작업으로 돈이 반환되지는 않습니다.','실제 환불 확인',async()=>{await mutate(s=>{const o=s.orders.find(o=>o.id===id);if(!o?.refundDue)throw new Error('이미 처리된 내역입니다.');o.refundDue=false;});toast('환불 확인을 기록했습니다.');});break;
      case 'sound':ui.sound=!ui.sound;if(ui.sound)beep();render();toast(ui.sound?'이 화면이 열린 동안 준비 알림 소리 켜짐':'준비 알림 소리 꺼짐');break;
      case 'reset':confirmAction('샘플 데이터 초기화','이 브라우저에 저장된 주문·재고·정산 기록을 샘플 상태로 되돌립니다.','초기화',async()=>{state=M.seed();ui.settleDate=state.businessDate;ui.warned.clear();persist();render();toast('샘플 데이터로 초기화했습니다.');});break;
      case 'credits':openModal('샘플 이미지 출처',`<div class="receipt-list"><p style="line-height:1.9;font-size:14px">상품 사진은 시연용 참고 이미지이며 실제 매장 재고 사진이 아닙니다.</p><p style="margin-top:18px;line-height:2"><a href="https://shop.tsukiji-fish-market.com/products/japanese-fish-special" target="_blank" rel="noopener">참돔 · Tsukiji Fish Market</a><br><a href="https://restaurant.surfjapan.net/ingredient_detail.php?cate=pmenuingredientbank&idx=66&poi_no=346500" target="_blank" rel="noopener">광어 · SURF JAPAN</a><br><a href="https://tokyogrown.jp/product/detail?id=571333" target="_blank" rel="noopener">농어 · TOKYO GROWN</a></p></div>`);break;
    }
  }
  let audio;
  function beep(){try{audio ||= new (window.AudioContext||window.webkitAudioContext)();audio.resume();const osc=audio.createOscillator(),gain=audio.createGain();osc.connect(gain);gain.connect(audio.destination);osc.frequency.value=740;gain.gain.setValueAtTime(.06,audio.currentTime);gain.gain.exponentialRampToValueAtTime(.001,audio.currentTime+.4);osc.start();osc.stop(audio.currentTime+.4);}catch{}}
  function checkAlerts(){if(ui.mode!=='admin')return;for(const l of dueGroups()){const key=l.id+state.businessDate;if(!ui.warned.has(key)){ui.warned.add(key);const overdue=M.minutes(state.clock)>=M.slot(M.activeOrders(state,l.id)[0].slotId).minute;toast(`${l.id} ${l.species} · ${overdue?'수령시각 지남 · 준비 확인':'수령 1시간 전 준비 확인'}`);if(ui.sound)beep();}}}
  document.addEventListener('click',e=>{
    const b=e.target.closest('button[data-action]');if(b&&!b.disabled){action(b.dataset.action,b.dataset.id).catch(error=>toast(error.message));return;}
    const mode=e.target.closest('[data-mode]');if(mode){location.hash=mode.dataset.mode==='admin'?'admin/orders':'shop';return;}
    const tab=e.target.closest('[data-admin-tab]');if(tab){location.hash=`admin/${tab.dataset.adminTab}`;return;}
    const sf=e.target.closest('[data-stock-filter]');if(sf){ui.filter=sf.dataset.stockFilter;render();return;}
    const of=e.target.closest('[data-order-filter]');if(of){ui.orderFilter=of.dataset.orderFilter;render();}
  });
  document.addEventListener('change',async e=>{try{
    if(e.target.id==='species-filter'){ui.species=e.target.value;render();}
    if(e.target.id==='settle-date'){ui.settleDate=e.target.value||state.businessDate;render();}
    if(e.target.id==='demo-clock'){const value=e.target.value;if(!/^\d{2}:\d{2}$/.test(value))return;await mutate(s=>{s.clock=value;M.expireOrders(s);});checkAlerts();}
  }catch(error){toast(error.message);}});
  document.addEventListener('input',e=>{if(e.target.id==='order-search'){ui.search=e.target.value;render();}});
  dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();}});
  function route(){const hash=location.hash.slice(1);ui.mode=hash.startsWith('admin')?'admin':'shop';const t=hash.split('/')[1];if(['orders','inventory','arrivals','settle'].includes(t))ui.tab=t;render();checkAlerts();}
  window.addEventListener('hashchange',route);
  window.addEventListener('storage',e=>{if(e.key===KEY){state=readState()||state;render();}});
  setInterval(()=>{const latest=readState();if(latest)state=latest;if(M.expireOrders(state)){persist();render();}checkAlerts();},15000);
  route();
})();
