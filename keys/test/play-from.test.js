// 마디의 ▶ — 그 마디부터 듣기 (한 마디 세고 들어감)
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app');

/* 재생을 끝까지 돌리며 울린 소리를 {at(초), kind, midi} 로 모은다 */
async function run(w, startFn) {
  w.eval(`window.__log=[]; const __s0=snd; snd=function(k,m,st,...r){ __log.push({k,m,at:st}); return __s0(k,m,st,...r); };
          window.__chords=[]; const __sc=showChord; showChord=function(sl,...r){ __chords.push(sl.chord.text); return __sc(sl,...r); };`);
  let tick = null;
  const real = w.setInterval;
  w.setInterval = fn => { tick = fn; return 1; };
  startFn();
  for (let i = 0; i < 20 && !tick; i++) await new Promise(r => setTimeout(r, 5));
  w.setInterval = real;
  assert.ok(tick, '재생이 시작되지 않았습니다');
  const statuses = [];
  while (w.eval('playing')) {
    w.__audio.clock.t += 0.04; tick();
    const st = w.document.getElementById('status').textContent;
    if (statuses[statuses.length - 1] !== st) statuses.push(st);
  }
  return { log: JSON.parse(w.eval('JSON.stringify(__log)')), chords: JSON.parse(w.eval('JSON.stringify(__chords)')), statuses };
}

test('마디마다 ▶ 버튼이 있고, 누르면 그 마디부터 끝까지 재생', async () => {
  const w = await loadApp();
  try {
    w.eval('backing="off"; song=parseChart("[가]\\nC | F | G | Am\\n[나]\\nDm7 | G7 | C"); barOv={}; recommend();');
    const btns = w.document.querySelectorAll('.bar .fromb');
    assert.equal(btns.length, 7);
    const { chords, statuses } = await run(w, () => btns[4].click());     // 5마디(Dm7)부터
    const firstChord = chords.find(c => c !== undefined);
    assert.equal(firstChord, 'Dm7', '첫 화면은 5마디 코드');
    assert.ok(!chords.includes('Am') && !chords.includes('F'), '앞 마디가 울리면 안 됩니다: ' + chords);
    assert.deepEqual([...new Set(chords)], ['Dm7', 'G7', 'C']);
    assert.ok(statuses.some(s => /5마디부터/.test(s)), statuses.join(' / '));
  } finally { w.close(); }
});

test('한 마디 세고 들어감 — 박자 수만큼 딸깍, 세는 동안 건반 소리 없음', async () => {
  for (const [meter, beats] of [['4/4', 4], ['3/4', 3], ['6/8', 2]]) {
    const w = await loadApp();
    try {
      w.eval(`meter="${meter}"; bpm=60; backing="off"; melMode="off"; song=parseChart("[가]\\nC | F | G | C"); barOv={}; recommend();`);
      const { log, statuses } = await run(w, () => w.eval('playFrom(2)'));
      const t0 = Math.min(...log.map(e => e.at));
      const barLen = w.eval('M().steps*(60/bpm)*M().unit');
      const inCount = log.filter(e => e.at < t0 + barLen - 1e-6);
      assert.equal(inCount.filter(e => e.k === 'hat').length, beats, `${meter} 딸깍 수`);
      assert.ok(inCount.every(e => e.k === 'hat' || e.k === 'kick'), `${meter}: 세는 동안 다른 소리: ` + inCount.map(e => e.k));
      assert.ok(log.some(e => e.k === 'piano' && e.at >= t0 + barLen - 1e-6), '센 다음 건반이 들어와야 합니다');
      assert.ok(statuses.some(s => /준비 — 하나/.test(s)), statuses.join(' / '));
      assert.ok(/3마디부터/.test(statuses[statuses.length - 1]) || statuses.some(s => /3마디부터/.test(s)));
    } finally { w.close(); }
  }
});

test('여기부터 들어도 그 뒤 소리는 처음부터 들을 때와 똑같음', async () => {
  const setup = 'backing="band"; melMode="with"; melBars=parseMelody(DEMO_MEL); song=parseChart(DEFAULT_CHART); barOv={}; recommend();';
  const w1 = await loadApp();
  let full, barLen, startAt;
  try {
    w1.eval(setup);
    barLen = w1.eval('M().steps*(60/bpm)*M().unit');
    const r = await run(w1, () => w1.document.getElementById('playAll').click());
    const t0 = Math.min(...r.log.map(e => e.at));
    startAt = t0 + 10 * barLen;                         // 11마디 시작 시각
    full = r.log.filter(e => e.at >= startAt - 1e-6 && !['crash'].includes(e.k))
      .map(e => `${e.k}:${e.m}:${(Math.round((e.at - startAt) * 1000) + 0)}`);
  } finally { w1.close(); }
  const w2 = await loadApp();
  try {
    w2.eval(setup);
    const r = await run(w2, () => w2.eval('playFrom(10)'));
    const t0 = Math.min(...r.log.map(e => e.at)) + barLen;   // 센 한 마디 뒤
    const from = r.log.filter(e => e.at >= t0 - 1e-6 && !['crash'].includes(e.k))
      .map(e => `${e.k}:${e.m}:${(Math.round((e.at - t0) * 1000) + 0)}`);
    assert.deepEqual(from, full);
  } finally { w2.close(); }
});

test('여기부터 듣는 중에도 잠시 멈춤 · 정지가 됨', async () => {
  const w = await loadApp();
  try {
    w.eval('song=parseChart(DEFAULT_CHART); barOv={}; recommend();');
    let tick = null;
    const real = w.setInterval;
    w.setInterval = fn => { tick = fn; return 1; };
    w.document.querySelectorAll('.bar .fromb')[6].click();
    for (let i = 0; i < 20 && !tick; i++) await new Promise(r => setTimeout(r, 5));
    w.setInterval = real;
    const pause = w.document.getElementById('pauseBtn'), all = w.document.getElementById('playAll');
    assert.notEqual(pause.style.display, 'none');
    assert.equal(all.textContent, '■ 정지');
    pause.click();
    assert.equal(w.eval('AUD.ctx.state'), 'suspended');
    all.click();
    assert.equal(w.eval('playing'), null);
    assert.equal(all.textContent, '▶ 처음부터');
    assert.equal(w.eval('AUD.ctx.state'), 'running');
  } finally { w.close(); }
});
