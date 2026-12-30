// 점수 설정 · 월간 현황
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app');

test('점수 설정 — 오늘부터만 적용되고 지난날 목표는 그대로', async () => {
  const w = await loadApp(null);
  try {
    const past = 'new Date(2026,0,5)';
    const before = JSON.parse(w.eval(`JSON.stringify((({goal,bonus,full})=>({goal,bonus,full}))(scoreOf(${past})))`));
    w.document.getElementById('s10Score').click();
    const inp = k => w.document.querySelector(`#s14Body [data-k="${k}"]`);
    inp('goalPts').value = '25'; inp('bonusPts').value = '40'; inp('ptImp').value = '3';
    inp('goalPts').dispatchEvent(new w.Event('input'));
    assert.match(w.document.querySelector('#s14Body .scprev').textContent, /목표 \d+점/);
    w.document.querySelector('#s14Body .ok2').click();
    const after = JSON.parse(w.eval(`JSON.stringify((({goal,bonus,full})=>({goal,bonus,full}))(scoreOf(${past})))`));
    assert.deepEqual(after, before, '지난날 점수 기준은 바뀌면 안 됩니다');
    const t = JSON.parse(w.eval('JSON.stringify((({goal,bonus,full})=>({goal,bonus,full}))(scoreOf(new Date())))'));
    assert.equal(t.goal, 25);
    assert.equal(t.bonus, 40);
    assert.equal(w.eval('cfgOf(TODAY).ptImp'), 3);
  } finally { w.close(); }
});

test('점수 설정 — 보상 점수가 목표 점수보다 낮으면 저장하지 않음', async () => {
  const w = await loadApp(null);
  try {
    w.eval('openScore()');
    const inp = k => w.document.querySelector(`#s14Body [data-k="${k}"]`);
    const n0 = w.eval('(ST.scoreCfg||[]).length');
    inp('goalPts').value = '30'; inp('bonusPts').value = '20';
    w.document.querySelector('#s14Body .ok2').click();
    assert.equal(w.eval('(ST.scoreCfg||[]).length'), n0);
    assert.match(w.document.querySelector('#s14Body .scprev').textContent, /보상 점수는 목표 점수보다/);
  } finally { w.close(); }
});

test('루틴 항목 점수는 0~10점', async () => {
  const w = await loadApp(null);
  try {
    const f = w.eval("itemForm('아침',-1)");
    const opts = [...f.querySelectorAll('.f-p option')].map(o => +o.value);
    assert.deepEqual(opts, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  } finally { w.close(); }
});

test('월간 현황 — 달력 · 요약 · 월별 목록', async () => {
  const w0 = await loadApp(null);
  const base = JSON.parse(w0.eval('JSON.stringify(ST)'));
  // 지난달 아무 날의 아침 항목 전부 체크한 날 하나 · 일부만 한 날 하나
  const now = new Date(), y = now.getFullYear(), m = now.getMonth();
  const pm = new Date(y, m - 1, 1), key = d => `${pm.getFullYear()}-${String(pm.getMonth() + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  const idsOf = day => JSON.parse(w0.eval(`(()=>{const d=new Date(${pm.getFullYear()},${pm.getMonth()},${day});return JSON.stringify(BLOCKS.flatMap(b=>blocksOf(d)[b.id]).filter(x=>x.p>0).map(x=>x.id))})()`));
  const all10 = idsOf(10), one11 = idsOf(11).slice(0, 1);
  w0.close();
  base.log = { [key(10)]: all10, [key(11)]: one11 };
  const w = await loadApp(base);
  try {
    w.document.getElementById('monBtn').click();
    const body = () => w.document.getElementById('s15Body');
    assert.match(body().querySelector('.mhd b').textContent, new RegExp(`${y}년 ${m + 1}월`));
    body().querySelector('.mp').click();                                  // 지난달로
    assert.match(body().querySelector('.mhd b').textContent, new RegExp(`${pm.getMonth() + 1}월`));
    const cells = body().querySelectorAll('.mcal .d');
    assert.equal(cells.length, new Date(pm.getFullYear(), pm.getMonth() + 1, 0).getDate(), '1일~말일');
    const sum = [...body().querySelectorAll('.msum .v')].map(x => x.textContent);
    assert.match(sum[0], /^2\//, '기록한 날 2일');
    assert.equal(sum[1], '1일', '다 한 날 하나만 목표 달성');
    const c10 = body().querySelector(`.mcal .d[data-k="${key(10)}"]`).classList;
    assert.ok(c10.contains('mid') || c10.contains('hi'), '목표 달성 색');
    assert.ok(body().querySelector(`.mcal .d[data-k="${key(11)}"]`).classList.contains('lo'));
    assert.equal(body().querySelectorAll('.mrow').length, 2, '지난달 · 이번 달');
    body().querySelector(`.mcal .d[data-k="${key(10)}"]`).click();      // 날짜 누르면 그날로
    assert.equal(w.eval('dk(cur)'), key(10));
  } finally { w.close(); }
});
