// 실제로 났던 버그 세 가지 — keys/CLAUDE.md "먼저 할 일" 참고.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app');

const ROOTS = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const RH_MODES = ['normal', 'thick', 'nine', 'ninewide'];

/* 모든 근음 × 모든 성질을 한 마디씩 늘어놓은 코드표.
   순서를 섞은 것도 같이 — 앞 코드(prev)에 따라 자리가 달라지기 때문 */
function allChordsChart(w, seed = 1) {
  const quals = JSON.parse(w.eval('JSON.stringify(Object.keys(QUAL))'));
  const names = [];
  for (const r of ROOTS) for (const q of quals) names.push(r + q);
  let s = seed;
  const rnd = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
  const shuffled = names.slice().sort(() => rnd() - 0.5);
  return '[가]\n' + names.join(' | ') + '\n[나]\n' + shuffled.join(' | ') +
    '\n[다]\n' + names.slice().reverse().join(' | ');
}

/* 모든 shift × rhMode 조합에서 flatBars 의 모든 슬롯을 돌려준다 */
function eachVoicing(w, chart, fn) {
  w.__chart = chart;
  w.eval('song=parseChart(window.__chart); barOv={};');
  for (const mode of RH_MODES) {
    for (let sh = -6; sh <= 6; sh++) {
      w.eval(`rhMode=${JSON.stringify(mode)}; shift=${sh}; computeVoicings();`);
      const bars = JSON.parse(w.eval('JSON.stringify(flatBars)'));
      for (const bar of bars) for (const slot of bar.slots) fn(slot, mode, sh);
    }
  }
}

test('버그 1 — 오른손 음폭은 한 손으로 닿는 13반음 이내 (모든 코드 × 모든 rhMode × 조옮김)', async () => {
  const w = await loadApp();
  try {
    const bad = [];
    eachVoicing(w, allChordsChart(w), (slot, mode, sh) => {
      const span = slot.rh[slot.rh.length - 1] - slot.rh[0];
      if (span > 13) bad.push(`${slot.chord.text} rhMode=${mode} shift=${sh} → ${slot.rh.join(',')} (${span})`);
    });
    // 포인트(8va)를 건 상태에서도 — 옥타브를 올려도 폭은 그대로여야 한다
    w.eval('rhMode="nine"; shift=0; song=parseChart(DEFAULT_CHART); recommend();');
    for (const bar of JSON.parse(w.eval('JSON.stringify(flatBars)')))
      for (const slot of bar.slots) {
        const span = slot.rh[slot.rh.length - 1] - slot.rh[0];
        if (span > 13) bad.push(`기본 악보 ${slot.chord.text} 8va=${slot.oct} → ${slot.rh.join(',')}`);
      }
    assert.deepEqual(bad.slice(0, 10), [], `한 손으로 못 닿는 자리 ${bad.length}개`);
  } finally { w.close(); }
});

test('버그 2 — 실제로 짚는 오른손 음은 전부 건반 그림에 칠해짐 (held ∪ moved)', async () => {
  const w = await loadApp();
  try {
    const bad = [];
    eachVoicing(w, allChordsChart(w, 7), (slot, mode, sh) => {
      const painted = [...slot.mv.held, ...slot.mv.moved].sort((a, b) => a - b);
      const rh = slot.rh.slice().sort((a, b) => a - b);
      if (JSON.stringify(painted) !== JSON.stringify(rh))
        bad.push(`${slot.chord.text} rhMode=${mode} shift=${sh} rh=${rh} 칠함=${painted}`);
    });
    assert.deepEqual(bad.slice(0, 10), [], `색칠 누락 ${bad.length}개`);
  } finally { w.close(); }
});

test('버그 2 — 9도를 얹은 음이 SVG 에 실제로 칠해짐', async () => {
  const w = await loadApp();
  try {
    // Am7 + 9도(시) — 예전엔 9도만 빠졌다
    w.eval('rhMode="nine"; shift=0; song=parseChart("C | Am7"); barOv={}; computeVoicings();');
    const slot = JSON.parse(w.eval('JSON.stringify(flatBars[1].slots[0])'));
    assert.ok(slot.rh.some(n => n % 12 === 11), '9도(시)가 얹혀야 합니다: ' + slot.rh);
    w.eval('showChord(flatBars[1].slots[0])');
    const dots = w.document.querySelectorAll('#kbd circle').length;
    assert.ok(dots >= slot.rh.length, `오른손 ${slot.rh.length}음인데 점은 ${dots}개`);
  } finally { w.close(); }
});

/* 재생을 끝까지 돌리며 동시에 살아 있는 보이스 수의 최댓값을 잰다.
   setInterval 을 가로채 스케줄러 tick 을 직접 부르고, 가짜 오디오 시계를 40ms씩 민다. */
async function maxLiveDuringPlayback(w, setup) {
  w.eval(setup);
  let tick = null;
  const realSetInterval = w.setInterval;
  w.setInterval = (fn) => { tick = fn; return 1; };
  w.eval('playBars(flatBars,null,"테스트")');
  for (let i = 0; i < 20 && !tick; i++) await new Promise(r => setTimeout(r, 5));
  w.setInterval = realSetInterval;
  assert.ok(tick, '재생 스케줄러가 시작되지 않았습니다');

  const { clock, stats } = w.__audio;
  const started0 = stats.oscStarted;
  let max = 0, steps = 0;
  while (w.eval('playing') && steps < 200000) {
    clock.t += 0.04;
    tick();
    max = Math.max(max, w.eval('AUD.live.length'));
    steps++;
  }
  assert.ok(!w.eval('playing'), '재생이 끝나지 않았습니다');
  return { max, oscs: stats.oscStarted - started0 };
}

test('버그 3 — 재생 중 동시 보이스 < 40 (기본 설정, 전곡)', async () => {
  const w = await loadApp();
  try {
    const { max, oscs } = await maxLiveDuringPlayback(w,
      'song=parseChart(DEFAULT_CHART); barOv={}; recommend();');
    assert.ok(oscs > 100, '소리가 실제로 예약되어야 합니다 (오실레이터 ' + oscs + ')');
    assert.ok(max < 40, `동시 보이스 ${max}개`);
  } finally { w.close(); }
});

test('버그 3 — 제일 무거운 설정(꽉 · 패드 깔기 · 옥타브 · 멜로디)에서도 동시 보이스 < 40', async () => {
  const w = await loadApp();
  try {
    w.document.getElementById('melody').value = w.eval('DEMO_MEL');
    const { max } = await maxLiveDuringPlayback(w, `
      melBars=parseMelody(DEMO_MEL); melMode="with";
      bandMode="solo"; lhMode="octave"; rhMode="nine"; layerKind="pad"; toneKind="piano";
      song=parseChart(DEFAULT_CHART); song.forEach(s=>s.pattern="full"); barOv={}; computeVoicings();`);
    assert.ok(max < 40, `동시 보이스 ${max}개`);
  } finally { w.close(); }
});

test('버그 3 — 전곡을 한 번에 예약하지 않음 (첫 tick 은 0.4초 앞까지만)', async () => {
  const w = await loadApp();
  try {
    w.eval('song=parseChart(DEFAULT_CHART); barOv={}; computeVoicings();');
    let tick = null;
    const real = w.setInterval;
    w.setInterval = fn => { tick = fn; return 1; };
    const before = w.__audio.stats.oscStarted;
    w.eval('playBars(flatBars,null,"테스트")');
    for (let i = 0; i < 20 && !tick; i++) await new Promise(r => setTimeout(r, 5));
    w.setInterval = real;
    const first = w.__audio.stats.oscStarted - before;
    assert.ok(first > 0 && first < 60, `첫 tick 에 오실레이터 ${first}개 예약`);
    w.eval('stopAll()');
  } finally { w.close(); }
});
