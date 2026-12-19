// 함께 싣는 곡 (BUILTIN_SONGS) — 코드만 · 다 읽힘 · 보관함에 한 번만 들어감
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app');

const J = (w, expr) => JSON.parse(w.eval(`JSON.stringify(${expr})`));
const IDS = ['s146', 's325', 's204', 's131'];

test('함께 싣는 곡 — 코드만 들어 있음 (가사·멜로디 없음)', async () => {
  const w = await loadApp();
  try {
    for (const b of J(w, 'BUILTIN_SONGS')) {
      assert.equal(b.melody, undefined, b.title + ' 에 멜로디가 있습니다');
      for (const line of b.chart.split('\n')) {
        const t = line.trim();
        if (!t || /^\[[^\]]+\]$/.test(t)) continue;
        assert.doesNotMatch(t, /[가-힣\[]/, `${b.title}: 코드 줄에 가사가 있습니다 — ${t}`);
      }
    }
  } finally { w.close(); }
});

test('함께 싣는 곡 — 모든 코드가 적은 그대로 읽히고 마디 수가 맞음', async () => {
  const w = await loadApp();
  try {
    const want = { s146: 40, s325: 24, s204: 48, s131: 25, 's-toesa': 104 };
    for (const b of J(w, 'BUILTIN_SONGS')) {
      w.__b = b;
      w.eval('meter=__b.meter; song=parseChart(__b.chart); barOv={}; shift=0; computeVoicings();');
      assert.equal(w.eval('flatBars.length'), want[b.id], b.title + ' 마디 수');
      const toks = b.chart.split('\n').filter(l => l.trim() && !/^\[/.test(l.trim()))
        .flatMap(l => l.split(/[|\s]+/).filter(Boolean));
      for (const t of toks) {
        w.__t = t;
        const lbl = w.eval('(()=>{const c=parseChord(__t);return c?chordLabel(c,0):null})()');
        assert.equal(lbl, t, `${b.title}: ${t} 가 ${lbl} 로 읽힘`);
      }
    }
  } finally { w.close(); }
});

test('처음 열면 기본 곡 + 함께 싣는 곡 4개가 보관함에 들어옴', async () => {
  const w = await loadApp();
  try {
    const ids = J(w, 'lib.map(s=>s.id)');
    const n = w.eval('BUILTIN_SONGS.length');
    assert.equal(ids.length, 1 + n);
    IDS.forEach(id => assert.ok(ids.includes(id), id));
    assert.equal(w.document.querySelectorAll('#songPick option').length, 2 + n);
    assert.equal(JSON.parse(w.localStorage.getItem('keyboard-helper.songs.v1')).length, 1 + n);
  } finally { w.close(); }
});

test('기존 보관함이 있는 사람에게도 새 곡이 들어오고, 고친 곡은 덮어쓰지 않음', async () => {
  const mine = { id: 's131', title: '빛과 소금 (내 버전)', no: '131', meter: '4/4', chart: 'G | C', melody: '', set: {} };
  const old = { id: 'sX', title: '옛 곡', no: '', meter: '4/4', chart: 'C | F', melody: '', set: {} };
  const w = await loadApp({ seed: [old, mine] });
  try {
    const lib = J(w, 'lib');
    const n = w.eval('BUILTIN_SONGS.length');
    assert.equal(lib.length, 2 + n - 1);
    assert.equal(lib.find(s => s.id === 's131').title, '빛과 소금 (내 버전)');
    assert.equal(lib.find(s => s.id === 's131').chart, 'G | C');
    assert.match(w.document.getElementById('songMsg').textContent, new RegExp('새 곡 ' + (n - 1) + '개'));
  } finally { w.close(); }
});

test('지운 곡은 다시 들어오지 않음, 다시 열어도 중복 없음', async () => {
  const w0 = await loadApp();
  let store, seen;
  try {
    w0.eval('lib=lib.filter(s=>s.id!=="s325"); lsSet(lib);');
    store = w0.localStorage.getItem('keyboard-helper.songs.v1');
    seen = w0.localStorage.getItem('kh.builtin');
  } finally { w0.close(); }
  const w = await loadApp({ seed: JSON.parse(store), extra: { 'kh.builtin': seen } });
  try {
    const ids = J(w, 'lib.map(s=>s.id)');
    assert.equal(ids.length, w.eval('BUILTIN_SONGS.length'));
    assert.ok(!ids.includes('s325'), '지운 첫 성탄이 다시 들어왔습니다');
    assert.equal(new Set(ids).size, ids.length);
  } finally { w.close(); }
});

test('함께 싣는 곡을 열면 추천이 바로 붙음 (3/4 곡은 3/4 주법)', async () => {
  const w = await loadApp();
  try {
    w.eval('restore(lib.find(s=>s.id==="s325"))');
    assert.equal(w.eval('meter'), '3/4');
    const pats = J(w, 'song.map(s=>s.pattern)');
    const keys3 = J(w, 'Object.keys(METERS["3/4"].patterns)');
    pats.forEach(p => assert.ok(keys3.includes(p), p));
    assert.ok(J(w, 'Object.keys(barOv).length') > 0, '포인트가 붙어야 합니다');
  } finally { w.close(); }
});
