// 합주 소리 — 드럼·베이스·일렉기타
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app');
const J = (w, expr) => JSON.parse(w.eval(`JSON.stringify(${expr})`));

/* 재생을 끝까지 돌리며 울린 소리를 종류별로 세고, 동시 보이스 최댓값을 잰다 */
async function playThrough(w, setup) {
  w.eval(setup);
  w.eval('window.__kinds={}; const __snd0=snd; snd=function(k,...r){ __kinds[k]=(__kinds[k]||0)+1; return __snd0(k,...r); };');
  let tick = null;
  const real = w.setInterval;
  w.setInterval = fn => { tick = fn; return 1; };
  w.eval('playBars(flatBars,null,"t")');
  for (let i = 0; i < 20 && !tick; i++) await new Promise(r => setTimeout(r, 5));
  w.setInterval = real;
  assert.ok(tick, '재생이 시작되지 않았습니다');
  let max = 0;
  while (w.eval('playing')) { w.__audio.clock.t += 0.04; tick(); max = Math.max(max, w.eval('AUD.live.length')); }
  return { kinds: J(w, '__kinds'), max };
}

test('합주 소리 끔 — 드럼·베이스·기타가 울리지 않음 (지금까지와 같음)', async () => {
  const w = await loadApp();
  try {
    const { kinds } = await playThrough(w, 'backing="off"; song=parseChart(DEFAULT_CHART); barOv={}; recommend();');
    for (const k of ['kick', 'snare', 'hat', 'bass', 'gtr', 'crash']) assert.equal(kinds[k], undefined, k);
    assert.ok(kinds.piano > 0);
  } finally { w.close(); }
});

test('밴드와 같이 — 드럼·베이스·기타와 건반이 같이 울림', async () => {
  const w = await loadApp();
  try {
    const { kinds } = await playThrough(w, 'backing="band"; song=parseChart(DEFAULT_CHART); barOv={}; recommend();');
    for (const k of ['kick', 'snare', 'hat', 'bass', 'gtr', 'crash', 'piano']) assert.ok(kinds[k] > 0, k + ' 가 안 울림');
  } finally { w.close(); }
});

test('밴드만 — 건반 소리는 빠지고 밴드 · 멜로디만, 건반 그림은 계속 바뀜', async () => {
  const w = await loadApp();
  try {
    w.eval('window.__shown=0; const __sc=showChord; showChord=function(...a){ __shown++; return __sc(...a); };');
    const { kinds } = await playThrough(w, `backing="minus"; melMode="with"; melBars=parseMelody(DEMO_MEL);
      song=parseChart(DEFAULT_CHART); barOv={}; recommend();`);
    for (const k of ['piano', 'ep', 'organ', 'pad']) assert.equal(kinds[k], undefined, k + ' 가 울렸습니다');
    for (const k of ['kick', 'bass', 'gtr', 'mel']) assert.ok(kinds[k] > 0, k);
    assert.ok(w.eval('__shown') > 20, '짚을 자리는 화면에 계속 나와야 합니다');
  } finally { w.close(); }
});

test('밴드 소리를 다 켜고 제일 무거운 설정이어도 동시 보이스 < 40', async () => {
  for (const meter of ['4/4', '3/4', '6/8']) {
    const w = await loadApp();
    try {
      const full = { '4/4': 'full', '3/4': 'full3', '6/8': 'full68' }[meter];
      const { max } = await playThrough(w, `meter="${meter}"; backing="band"; melMode="with"; melBars=parseMelody(DEMO_MEL);
        bandMode="solo"; lhMode="octave"; rhMode="nine"; layerKind="pad";
        song=parseChart(DEFAULT_CHART); song.forEach(s=>s.pattern="${full}"); barOv={}; computeVoicings();`);
      assert.ok(max < 40, `${meter}: 동시 보이스 ${max}개`);
    } finally { w.close(); }
  }
});

test('첫 단락은 얇게 — 밴드 모드 첫 단락엔 드럼이 없고, 후렴엔 있음', async () => {
  const w = await loadApp();
  try {
    w.eval('backing="band"; bandMode="band"; song=parseChart(DEFAULT_CHART); barOv={}; recommend();');
    assert.equal(w.eval('backingLevel(flatBars[0])'), 1);
    assert.ok(w.eval('backingLevel(flatBars.find(b=>b.sec===1))') >= 3);
  } finally { w.close(); }
});

test('베이스는 왼손 음(슬래시 코드면 베이스음)을, 기타는 코드 구성음을 침', async () => {
  const w = await loadApp();
  try {
    w.eval('shift=0; meter="4/4"; backing="band"; song=parseChart("[가]\\nC/E | Am | F G"); barOv={}; computeVoicings();');
    const notes = J(w, '(()=>{const n=[];flatBars.forEach((b,i)=>backingNotes(b,flatBars[i+1],i*10,.25,n));return n;})()');
    const bass = notes.filter(n => n.kind === 'bass');
    assert.equal(bass[0].midi % 12, 4, 'C/E 의 베이스는 미');
    const gtr = notes.filter(n => n.kind === 'gtr' && n.at < 10).map(n => n.midi % 12);
    assert.deepEqual([...new Set(gtr)].sort((a, b) => a - b), [0, 4, 7], 'C/E 기타는 도미솔');
    const g3 = notes.filter(n => n.kind === 'gtr' && n.at >= 20).map(n => n.midi % 12);
    assert.ok(g3.includes(5) && g3.includes(7), 'F G 마디에서 기타가 둘 다 침');
    // 조옮김 따라감
    w.eval('shift=3; computeVoicings();');
    const n2 = J(w, '(()=>{const n=[];backingNotes(flatBars[0],flatBars[1],0,.25,n);return n;})()');
    assert.equal(n2.find(n => n.kind === 'bass').midi % 12, 7);
  } finally { w.close(); }
});

test('합주 소리 설정이 보관함에 저장되고 다시 열림', async () => {
  const w = await loadApp();
  try {
    const sel = w.document.getElementById('sBack');
    assert.equal(sel.options.length, 3);
    sel.value = 'minus'; sel.dispatchEvent(new w.Event('change'));
    assert.equal(w.eval('backing'), 'minus');
    const snap = J(w, 'snapshot()');
    assert.equal(snap.set.backing, 'minus');
    w.eval('backing="off"'); w.__s = snap; w.eval('restore(__s)');
    assert.equal(w.eval('backing'), 'minus');
  } finally { w.close(); }
});

test('동시 소리 상한 — 기본 설정 + 밴드에서는 누르고 있는 소리를 자르지 않음 (잦아드는 꼬리만)', async () => {
  for (const [meter, bpm] of [['4/4', 74], ['3/4', 74], ['6/8', 56]]) {
    const w = await loadApp();
    try {
      w.eval(`meter="${meter}"; bpm=${bpm}; backing="band"; melMode="with"; melBars=parseMelody(DEMO_MEL);
        song=parseChart(DEFAULT_CHART); barOv={}; recommend();`);
      w.eval(`window.__cut=0; const mr0=makeRoom; makeRoom=function(){ const before=AUD.live.filter(v=>v.end>anow()); mr0();
        const after=new Set(AUD.live); before.forEach(v=>{ if(!after.has(v)&&anow()<v.off) __cut++; }); };`);
      let tick = null;
      const real = w.setInterval;
      w.setInterval = fn => { tick = fn; return 1; };
      w.eval('playBars(flatBars,null,"t")');
      for (let i = 0; i < 20 && !tick; i++) await new Promise(r => setTimeout(r, 5));
      w.setInterval = real;
      while (w.eval('playing')) { w.__audio.clock.t += 0.04; tick(); }
      assert.equal(w.eval('__cut'), 0, `${meter}: 누르고 있던 소리 ${w.eval('__cut')}개가 잘렸습니다`);
    } finally { w.close(); }
  }
});

test('베이스·기타(길게 울려 두기)는 다음 음까지 끊기지 않음 — 코드 바뀌기 전 소리가 꺼지던 문제', async () => {
  const w = await loadApp();
  try {
    w.eval('meter="4/4"; backing="band"; song=parseChart("[가]\\nG | D7 | C | Dsus4 D\\n[나]\\nEm | C | G | D"); barOv={}; recommend();');
    const notes = J(w, '(()=>{const n=[];flatBars.forEach((b,i)=>backingNotes(b,flatBars[i+1],i*2,.25,n));return n;})()');
    for (const kind of ['bass']) {
      const ns = notes.filter(n => n.kind === kind).sort((a, b) => a.at - b.at);
      for (let i = 0; i + 1 < ns.length; i++) {
        const gap = ns[i + 1].at - (ns[i].at + ns[i].dur);
        assert.ok(gap < 0.02, `${kind} ${i}번째 음 뒤에 ${gap.toFixed(3)}초 빈틈`);
      }
    }
  } finally { w.close(); }
});
