// 폰 · PC 를 동시에 쓸 때 기록이 사라지지 않는지 — 가짜 서버(test/fake-sb.js)에 두 기기를 붙여 확인.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app');
const { createServer } = require('./fake-sb');

const wait = ms => new Promise(r => setTimeout(r, ms));
const J = (w, expr) => JSON.parse(w.eval(`JSON.stringify(${expr})`));
const D = '2026-12-21';
const device = server => loadApp(null, { server, wait: 1500 });
const check = (w, ...ids) => w.eval(`ST.log['${D}']=(ST.log['${D}']||[]).concat(${JSON.stringify(ids)});persist();`);
const uncheck = (w, id) => w.eval(`ST.log['${D}']=(ST.log['${D}']||[]).filter(x=>x!==${JSON.stringify(id)});persist();`);
const serverLog = s => (s.row.data.log[D] || []).slice().sort();

test('폰 체크 후 오래 열어 둔 PC 에서 체크해도 폰 기록이 남음', async () => {
  const s = createServer();
  const pc = await device(s), phone = await device(s);
  try {
    check(phone, 'a', 'b', 'c'); await wait(900);
    check(pc, 'd'); await wait(900);                 // PC 는 폰 변경을 아직 모르는 상태
    assert.deepEqual(serverLog(s), ['a', 'b', 'c', 'd']);
    assert.deepEqual(J(pc, `ST.log['${D}']`).sort(), ['a', 'b', 'c', 'd'], 'PC 화면에도 합쳐져야 합니다');
  } finally { pc.close(); phone.close(); }
});

test('한쪽에서 해제한 체크는 다른 기기가 저장해도 되살아나지 않음', async () => {
  const s = createServer();
  const pc = await device(s), phone = await device(s);
  try {
    check(pc, 'a', 'b'); await wait(900);
    phone.eval('lastPull=0'); await phone.eval('pullTodos()'); await wait(100);
    uncheck(phone, 'a'); await wait(900);
    check(pc, 'c'); await wait(900);
    assert.deepEqual(serverLog(s), ['b', 'c']);
  } finally { pc.close(); phone.close(); }
});

test('포커스만 해도 다른 기기 체크가 화면에 들어옴 (저장 없이)', async () => {
  const s = createServer();
  const pc = await device(s), phone = await device(s);
  try {
    check(phone, 'a'); await wait(900);
    const writes = s.writes;
    pc.eval('lastPull=0'); await pc.eval('pullTodos()'); await wait(100);
    assert.deepEqual(J(pc, `ST.log['${D}']`), ['a']);
    assert.equal(s.writes, writes, '가져오기만으로 서버에 쓰면 안 됩니다');
  } finally { pc.close(); phone.close(); }
});

test('저장하는 사이 다른 기기가 먼저 저장하면 다시 읽어 합침', async () => {
  const s = createServer();
  const pc = await device(s), phone = await device(s);
  try {
    check(phone, 'a'); await wait(900);
    // PC 가 읽은 직후, 폰이 끼어들어 저장한 것처럼 서버를 바꿔 둠
    s.onGet = () => { s.row = { data: JSON.parse(JSON.stringify(Object.assign({}, s.row.data, { log: { [D]: ['a', 'x'] } }))), updated_at: 'between' }; };
    check(pc, 'b'); await wait(900);
    assert.deepEqual(serverLog(s), ['a', 'b', 'x']);
  } finally { pc.close(); phone.close(); }
});

test('서재 · 기록 메모처럼 다른 곳을 각각 고쳐도 둘 다 남음', async () => {
  const s = createServer();
  const pc = await device(s), phone = await device(s);
  try {
    phone.eval(`ST.books.push({id:'bx',t:'폰에서 등록한 책',st:'d',end:'${D}'});persist();`); await wait(900);
    pc.eval(`ST.rec['${D}']={'1-저녁-일기쓰기':'PC 에서 쓴 일기'};persist();`); await wait(900);
    const d = s.row.data;
    assert.ok(d.books.some(b => b.id === 'bx'), '폰의 책');
    assert.equal(d.rec[D]['1-저녁-일기쓰기'], 'PC 에서 쓴 일기');
  } finally { pc.close(); phone.close(); }
});

test('다시 열 때 이 기기 기록과 서버 기록을 합침', async () => {
  const s = createServer();
  const pc = await device(s), phone = await device(s);
  let pc2;
  try {
    check(pc, 'a'); await wait(900);
    const saved = pc.localStorage.getItem('daily-plan-v11'), baseSaved = pc.localStorage.getItem('daily-plan-v11-base');
    pc.close();
    check(phone, 'b'); await wait(900);
    // PC 를 다시 엶 (그 기기의 저장소 그대로)
    pc2 = await loadApp(null, { server: s, wait: 1500 });
    pc2.localStorage.setItem('daily-plan-v11', saved); pc2.localStorage.setItem('daily-plan-v11-base', baseSaved);
    await pc2.eval('startCloud()'); await wait(900);
    assert.deepEqual(J(pc2, `ST.log['${D}']`).sort(), ['a', 'b']);
    assert.deepEqual(serverLog(s), ['a', 'b']);
  } finally { phone.close(); if (pc2) pc2.close(); }
});

test('업데이트 직후 처음 열 때(기준 없음)도 양쪽 체크를 모두 살림', async () => {
  const seed = { log: { [D]: ['srv'] }, todos: [], rec: {}, extra: {}, picks: {}, weekNote: {}, reps: {} };
  const s = createServer(seed);
  const w = await loadApp({ log: { [D]: ['loc'] }, todos: [], rec: {}, extra: {}, picks: {}, weekNote: {}, reps: {} },
    { server: s, wait: 2000 });
  try {
    assert.deepEqual(serverLog(s), ['loc', 'srv']);
  } finally { w.close(); }
});

test('백업 불러오기 · 초기화는 일부러 덮어씀', async () => {
  const s = createServer();
  const w = await device(s);
  try {
    check(w, 'a', 'b'); await wait(900);
    w.eval(`ST=normalize({log:{'${D}':['z']}});forcePut=true;persist();`); await wait(900);
    assert.deepEqual(serverLog(s), ['z']);
  } finally { w.close(); }
});

test('앱을 닫는 순간 기다리던 저장을 바로 보냄', async () => {
  const s = createServer();
  const w = await device(s);
  try {
    check(w, 'q');
    Object.defineProperty(w.document, 'visibilityState', { value: 'hidden', configurable: true });
    w.document.dispatchEvent(new w.Event('visibilitychange'));
    await wait(150);                                  // 0.6초 기다리지 않아도 서버에 있어야 함
    assert.deepEqual(serverLog(s), ['q']);
  } finally { w.close(); }
});

test('다른 기기 확인 — 바뀐 게 없으면 기록 전체를 다시 받지 않음 (데이터 사용량)', async () => {
  const s = createServer();
  const pc = await device(s), phone = await device(s);
  try {
    check(pc, 'a'); await wait(900);
    phone.eval('lastPull=0'); await phone.eval('pullTodos()'); await wait(100);
    const g = s.gets;
    phone.eval('lastPull=0'); await phone.eval('pullTodos()');
    phone.eval('lastPull=0'); await phone.eval('pullTodos()');
    assert.equal(s.gets - g, 2, '바뀐 시각만 두 번 확인');
    assert.equal(s.lastCols, 'updated_at');
    check(pc, 'b'); await wait(900);
    phone.eval('lastPull=0'); await phone.eval('pullTodos()'); await wait(100);
    assert.deepEqual(J(phone, `ST.log['${D}']`).sort(), ['a', 'b']);
  } finally { pc.close(); phone.close(); }
});
