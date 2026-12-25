// 잠시 멈춤 · 건반 아래 계이름
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app');
const J = (w, expr) => JSON.parse(w.eval(`JSON.stringify(${expr})`));

/* 재생을 시작하고 tick 을 돌려준다. 시계는 오디오가 'running' 일 때만 간다 (실제 브라우저와 같게) */
async function start(w, setup) {
  w.eval(setup);
  w.eval('window.__n=0; const __s0=snd; snd=function(...a){ __n++; return __s0(...a); };');
  let tick = null;
  const real = w.setInterval;
  w.setInterval = fn => { tick = fn; return 1; };
  w.eval('playBars(flatBars,null,"t")');
  for (let i = 0; i < 20 && !tick; i++) await new Promise(r => setTimeout(r, 5));
  w.setInterval = real;
  assert.ok(tick);
  const ctx = () => w.eval('AUD.ctx.state');
  const step = (n = 1) => { for (let i = 0; i < n; i++) { if (ctx() === 'running') w.__audio.clock.t += 0.04; tick(); } };
  return { step, ctx };
}

test('잠시 멈춤 — 소리·화면이 그 자리에서 멈췄다가 이어짐, 빠지는 소리 없음', async () => {
  const setup = 'backing="band"; song=parseChart(DEFAULT_CHART); barOv={}; recommend();';
  // 멈추지 않고 끝까지 — 기준
  const w0 = await loadApp();
  let total;
  try {
    const { step } = await start(w0, setup);
    while (w0.eval('playing')) step();
    total = w0.eval('__n');
  } finally { w0.close(); }

  const w = await loadApp();
  try {
    const { step, ctx } = await start(w, setup);
    const btn = w.document.getElementById('pauseBtn');
    assert.notEqual(btn.style.display, 'none', '재생 중엔 멈춤 버튼이 보여야 합니다');
    assert.equal(w.document.getElementById('soundOn').style.display, 'none');
    step(150);                                    // 6초쯤 재생
    btn.click();
    assert.equal(ctx(), 'suspended');
    assert.equal(btn.textContent, '▶ 계속');
    assert.match(w.document.getElementById('status').textContent, /잠시 멈춤/);
    const n = w.eval('__n'), chord = w.document.getElementById('nowChord').textContent;
    step(500);                                    // 멈춘 동안 (20초)
    assert.equal(w.eval('__n'), n, '멈춘 동안 새 소리가 예약됐습니다');
    assert.equal(w.document.getElementById('nowChord').textContent, chord, '멈춘 동안 화면이 넘어갔습니다');
    assert.ok(w.eval('playing'), '멈춤이 정지로 바뀌면 안 됩니다');
    btn.click();
    assert.equal(ctx(), 'running');
    assert.equal(btn.textContent, '⏸ 잠시 멈춤');
    while (w.eval('playing')) step();
    assert.equal(w.eval('__n'), total, '멈췄다 이어도 전체 소리 수가 같아야 합니다');
    assert.equal(btn.style.display, 'none', '끝나면 멈춤 버튼이 사라져야 합니다');
  } finally { w.close(); }
});

test('멈춘 상태에서 정지하면 오디오가 다시 살아남 (다음 재생 · 소리 테스트가 들려야 함)', async () => {
  const w = await loadApp();
  try {
    const { step, ctx } = await start(w, 'song=parseChart(DEFAULT_CHART); barOv={}; computeVoicings();');
    step(20);
    w.eval('togglePause()');
    assert.equal(ctx(), 'suspended');
    w.eval('stopAll()');
    assert.equal(ctx(), 'running');
    assert.equal(w.eval('playing'), null);
    assert.equal(w.document.getElementById('pauseBtn').style.display, 'none');
    assert.notEqual(w.document.getElementById('soundOn').style.display, 'none');
  } finally { w.close(); }
});

test('스페이스바로 멈춤/계속 — 글자 칸에 쓸 때는 반응하지 않음', async () => {
  const w = await loadApp();
  try {
    const { ctx } = await start(w, 'song=parseChart(DEFAULT_CHART); barOv={}; computeVoicings();');
    const space = el => el.dispatchEvent(new w.KeyboardEvent('keydown', { key: ' ', code: 'Space', bubbles: true }));
    space(w.document.body);
    assert.equal(ctx(), 'suspended');
    space(w.document.body);
    assert.equal(ctx(), 'running');
    space(w.document.getElementById('melody'));
    assert.equal(ctx(), 'running', '멜로디 칸에서 띄어쓰기를 해도 멈추면 안 됩니다');
    w.eval('stopAll()');
    space(w.document.body);
    assert.equal(w.eval('playing'), null, '재생 중이 아닐 땐 아무 일 없음');
  } finally { w.close(); }
});

test('계이름 — 왼손·오른손이 건반 그림과 같은 음, 움직이는 손가락은 금색', async () => {
  const w = await loadApp();
  try {
    w.eval('shift=0; rhMode="nine"; lhMode="root"; song=parseChart("C | Am7"); barOv={}; computeVoicings(); showChord(flatBars[1].slots[0]);');
    const slot = J(w, 'flatBars[1].slots[0]');
    const ko = ['도', '도♯', '레', '레♯', '미', '파', '파♯', '솔', '솔♯', '라', '라♯', '시'];
    const dd = [...w.document.querySelectorAll('#names dd')];
    assert.equal(w.document.querySelectorAll('#names dt')[0].textContent, '왼손');
    const lhNames = [...dd[0].querySelectorAll('span')].map(s => s.firstChild.textContent);
    assert.deepEqual(lhNames, ['라'], 'Am7 의 왼손은 라');
    const rh = [...dd[1].querySelectorAll('span')];
    assert.deepEqual(rh.map(s => s.firstChild.textContent), slot.rh.slice().sort((a, b) => a - b).map(m => ko[m % 12]));
    const gold = rh.filter(s => s.className === 'mv').map(s => s.firstChild.textContent);
    assert.deepEqual(gold.sort(), slot.mv.moved.map(m => ko[m % 12]).sort(), '금색 = 움직인 음');
    assert.ok(rh.some(s => s.textContent.includes('B')), '영어 음이름도 작게');
  } finally { w.close(); }
});

test('계이름 — 조옮김하면 바뀐 건반 이름 (플랫 조는 ♭ 로)', async () => {
  const w = await loadApp();
  try {
    w.eval('shift=-2; song=parseChart("C"); barOv={}; computeVoicings(); showChord(flatBars[0].slots[0]);');
    const lh = w.document.querySelector('#names dd span').firstChild.textContent;
    assert.equal(lh, '시♭', 'C 를 두 키 내리면 왼손은 시♭');
    w.eval('shift=2; computeVoicings(); showChord(flatBars[0].slots[0]);');
    assert.equal(w.document.querySelector('#names dd span').firstChild.textContent, '레');
    w.eval('shift=1; song=parseChart("E"); computeVoicings(); showChord(flatBars[0].slots[0]);');
    const rh = [...w.document.querySelectorAll('#names dd')[1].querySelectorAll('span')].map(s => s.firstChild.textContent);
    assert.ok(rh.includes('라'), 'E 를 한 키 올리면 F 코드: ' + rh);
  } finally { w.close(); }
});

test('계이름 — 왼손을 안 치면 "안 침", 노래가 울리면 노래 음도 표시', async () => {
  const w = await loadApp();
  try {
    w.eval('shift=0; lhMode="none"; song=parseChart("C"); barOv={}; computeVoicings(); showChord(flatBars[0].slots[0]);');
    assert.match(w.document.querySelectorAll('#names dd')[0].textContent, /안 침/);
    w.eval('liveMel=64; redrawLive();');
    const dts = [...w.document.querySelectorAll('#names dt')].map(d => d.textContent);
    assert.deepEqual(dts, ['왼손', '오른손', '노래']);
    assert.equal(w.document.querySelectorAll('#names dd')[2].querySelector('span').firstChild.textContent, '미');
  } finally { w.close(); }
});
