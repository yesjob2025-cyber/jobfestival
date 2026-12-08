// 해석기 · 추천 · 조옮김, 그리고 keys/CLAUDE.md 의 '절대 하지 않는 것' / '함정' 규칙.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { appHtml, appScript, loadApp } = require('./load-app');

const J = (w, expr) => JSON.parse(w.eval(`JSON.stringify(${expr})`));

/* ── 파일 규칙 ─────────────────────────────── */

test('스크립트 문법 오류 없음', () => {
  assert.doesNotThrow(() => new Function(appScript()));
});

test('외부 스크립트를 들이지 않음 (소리는 WebAudio 만 — 인터넷 없이 울려야 한다)', () => {
  const srcs = [...appHtml().matchAll(/<script\s[^>]*src=/g)];
  assert.equal(srcs.length, 0);
  assert.doesNotMatch(appHtml(), /tone(\.min)?\.js/i);
});

test('스크립트 구역 1~11 이 번호 순서대로 그대로 있음', () => {
  const nums = [...appScript().matchAll(/^\s*(\d+)\. /gm)].map(m => +m[1]);
  assert.deepEqual(nums, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
});

test('noindex 메타태그가 있고, robots.txt 는 없음', () => {
  assert.match(appHtml(), /<meta name="robots" content="noindex/);
  const pub = path.join(__dirname, '..', '..', 'public');
  assert.ok(!fs.existsSync(path.join(pub, 'robots.txt')), 'public/robots.txt 가 생기면 사이트 전체가 검색에서 빠집니다');
  assert.ok(!fs.existsSync(path.join(pub, 'keys', 'robots.txt')));
});

test('서비스워커가 앱 파일을 모두 저장본에 담음', () => {
  const sw = fs.readFileSync(path.join(__dirname, '..', '..', 'public', 'keys', 'sw.js'), 'utf8');
  for (const f of ['index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png', 'favicon-32.png']) {
    assert.ok(sw.includes('"./' + f + '"'), f + ' 가 FILES 에 없습니다');
    assert.ok(fs.existsSync(path.join(__dirname, '..', '..', 'public', 'keys', f)), f + ' 파일이 없습니다');
  }
});

test('저작권 — 기본 악보에는 코드만 (가사 없음)', async () => {
  const w = await loadApp();
  try {
    const chart = w.eval('DEFAULT_CHART');
    for (const line of chart.split('\n')) {
      const t = line.trim();
      if (!t || /^\[[^\]]+\]$/.test(t)) continue;      // 빈 줄 · 섹션 머리
      assert.doesNotMatch(t, /[가-힣]/, '코드 줄에 한글(가사)이 있습니다: ' + t);
      assert.doesNotMatch(t, /\[/, '가사형 [C]가사 표기가 있습니다: ' + t);
    }
    // 기본 상태에서 멜로디는 비어 있어야 한다 — 사용자가 직접 넣는다
    assert.equal(w.document.getElementById('melody').value.trim(), '');
    assert.equal(J(w, 'melBars').length, 0);
  } finally { w.close(); }
});

/* ── 1. parseChord ─────────────────────────── */

test('parseChord — 알리아스', async () => {
  const w = await loadApp();
  try {
    const q = s => J(w, `parseChord(${JSON.stringify(s)})`).q;
    const cases = {
      Cmaj7: 'M7', CMaj7: 'M7', Cma7: 'M7', 'CΔ': 'M7', CM7: 'M7',
      'C-7': 'm7', Cmin7: 'm7', Cm7: 'm7',
      Csus: 'sus4', C7sus: '7sus4', C7sus4: '7sus4',
      Cdim7: 'dim', 'C°': 'dim', 'Cø': 'm7b5', Cm7b5: 'm7b5',
      Cadd2: 'add9', C2: 'sus2', C9: '7', C: '', Cm: 'm', Caug: 'aug',
      Cxyz: ''   // 모르는 성질은 장3화음으로
    };
    for (const [s, want] of Object.entries(cases)) assert.equal(q(s), want, s);
  } finally { w.close(); }
});

test('parseChord — 근음 · 반음 · 슬래시 코드', async () => {
  const w = await loadApp();
  try {
    const p = s => J(w, `parseChord(${JSON.stringify(s)})`);
    assert.deepEqual([p('F#m').root, p('Bb').root, p('Cb').root, p('B#').root], [6, 10, 11, 0]);
    const s = p('C/E');
    assert.deepEqual([s.root, s.q, s.bass], [0, '', 4]);
    const s2 = p('Dm7/G');
    assert.deepEqual([s2.root, s2.q, s2.bass], [2, 'm7', 7]);
    assert.equal(p('Ab/Gb').bass, 6);
    assert.equal(p('G').bass, 7, '슬래시가 없으면 베이스 = 근음');
    assert.equal(p('H7'), null);
    assert.equal(p(''), null);
  } finally { w.close(); }
});

test('슬래시 코드는 왼손이 베이스음을 짚음', async () => {
  const w = await loadApp();
  try {
    w.eval('shift=0; song=parseChart("C/E"); barOv={}; computeVoicings();');
    assert.equal(J(w, 'flatBars[0].slots[0].lh') % 12, 4);
  } finally { w.close(); }
});

/* ── 2. parseMelodyBar ─────────────────────── */

test('parseMelodyBar — 길이 · 쉼표 · 단독 - · :숫자', async () => {
  const w = await loadApp();
  try {
    const p = (s, steps = 8) => J(w, `parseMelodyBar(${JSON.stringify(s)},${steps})`)
      .map(e => [e.step, e.len, e.midi]);
    assert.deepEqual(p('도- 레- 미---'), [[0, 2, 60], [2, 2, 62], [4, 4, 64]]);
    assert.deepEqual(p('도:4 솔:4'), [[0, 4, 60], [4, 4, 67]]);
    assert.deepEqual(p('도:4'), p('도---'));
    assert.deepEqual(p('0- 미 -'), [[0, 2, null], [2, 2, 64]], '단독 - 는 앞 음을 늘인다');
    assert.deepEqual(p('도-------'), [[0, 8, 60]]);
    assert.deepEqual(p('C D E'), [[0, 1, 60], [1, 1, 62], [2, 1, 64]], '영어 음이름');
  } finally { w.close(); }
});

test('parseMelodyBar — 칸이 모자라면 그대로, 넘치면 잘라냄', async () => {
  const w = await loadApp();
  try {
    const p = s => J(w, `parseMelodyBar(${JSON.stringify(s)},8)`);
    const short = p('도- 레-');
    assert.equal(short.reduce((a, e) => a + e.len, 0), 4);
    const over = p('도--- 레--- 미--- 파---');
    assert.equal(over.length, 2);
    assert.equal(over.reduce((a, e) => a + e.len, 0), 8);
    const cut = p('도------ 레---');
    assert.deepEqual(cut.map(e => e.len), [7, 1], '마지막 음은 남은 칸만큼');
  } finally { w.close(); }
});

test('parseMelodyBar — 옥타브 ^/v (여러 번) · 반음', async () => {
  const w = await loadApp();
  try {
    const m = s => J(w, `parseMelodyBar(${JSON.stringify(s)},8)`)[0].midi;
    assert.equal(m('도^'), 72);
    assert.equal(m('도^^'), 84);
    assert.equal(m('라v'), 57);
    assert.equal(m('솔vv'), 43);
    assert.equal(m('도#'), 61);
    assert.equal(m('시b'), 70);
    assert.equal(m('파♯'), 66);
    assert.equal(m('레♭^-'), 73);
  } finally { w.close(); }
});

test('parseMelody — 섹션 머리는 건너뛰고 | 로 마디를 나눔', async () => {
  const w = await loadApp();
  try {
    w.__mel = '[A절]\n도- 레- | 미---\n[후렴]\n파';
    assert.equal(J(w, 'parseMelody(window.__mel)').length, 3);
  } finally { w.close(); }
});

/* ── 3. thicken / NO9 ──────────────────────── */

test('thicken — NO9 코드에는 9도를 안 붙임, 나머지는 붙임', async () => {
  const w = await loadApp();
  try {
    const quals = J(w, 'Object.keys(QUAL)');
    const no9 = J(w, 'NO9');
    w.eval('rhMode="nine"; shift=0;');
    for (const q of quals) {
      const c = `parseChord("D${q}")`;
      const base = J(w, `voiceRH(${c},0,null)`);
      const out = J(w, `thicken(voiceRH(${c},0,null),${c})`);
      const hasNinth = out.some(n => n % 12 === 4) && !base.some(n => n % 12 === 4);
      if (no9.includes(q)) assert.deepEqual(out, base, `D${q} 에 9도가 붙었습니다`);
      else assert.ok(hasNinth, `D${q} 에 9도(미)가 없습니다: ${out}`);
    }
  } finally { w.close(); }
});

test('thicken — normal 은 그대로, thick 은 7화음에 루트를 다시 얹음', async () => {
  const w = await loadApp();
  try {
    w.eval('shift=0; rhMode="normal";');
    assert.deepEqual(J(w, 'thicken([65,69,72],parseChord("Dm7"))'), [65, 69, 72]);
    w.eval('rhMode="thick";');
    const t = J(w, 'thicken([65,69,72],parseChord("Dm7"))');
    assert.equal(t.length, 4);
    assert.ok(t.some(n => n % 12 === 2), '레(루트)가 다시 들어가야 합니다');
  } finally { w.close(); }
});

test('7화음은 오른손에서 루트를 뺌 — C → Am7, Dm7 → F 는 오른손이 그대로', async () => {
  const w = await loadApp();
  try {
    w.eval('shift=0; rhMode="normal"; song=parseChart("C | Am7 | Dm7 | F"); barOv={}; computeVoicings();');
    const s = J(w, 'flatBars.map(b=>b.slots[0])');
    assert.ok(!s[2].rh.some(n => n % 12 === 2), 'Dm7 오른손에 레가 없어야 합니다');
    assert.equal(s[1].mv.moved.length, 0, 'C → Am7 오른손 그대로');
    assert.equal(s[3].mv.moved.length, 0, 'Dm7 → F 오른손 그대로');
  } finally { w.close(); }
});

/* ── 4. recommend / findPoints ─────────────── */

const LEVELS = w => J(w, 'LEVELS');

test('recommend — 밴드보다 혼자 반주가 같거나 더 두꺼움, 그리고 결과가 다름', async () => {
  const w = await loadApp();
  try {
    const run = mode => {
      w.eval(`bandMode="${mode}"; song=parseChart(DEFAULT_CHART); barOv={}; recommend();`);
      return J(w, 'song.map(s=>s.pattern)');
    };
    const band = run('band'), solo = run('solo');
    const L = LEVELS(w);
    assert.notDeepEqual(band, solo);
    band.forEach((p, i) => assert.ok(L[solo[i]] >= L[p], `${i}번 단락: 밴드 ${p} > 혼자 ${solo[i]}`));
  } finally { w.close(); }
});

test('recommend — 밴드에서 첫 단락은 0등급, 가장 두꺼운 패(4)는 마지막 단락에만', async () => {
  const w = await loadApp();
  try {
    for (const mode of ['band', 'solo']) {
      w.eval(`bandMode="${mode}"; song=parseChart(DEFAULT_CHART); barOv={}; recommend();`);
      const L = LEVELS(w);
      const pats = J(w, 'song.map(s=>s.pattern)');
      pats.slice(0, -1).forEach((p, i) => assert.ok(L[p] <= 3, `${mode} ${i}번 단락이 ${p}(4)`));
      if (mode === 'band') {
        assert.equal(L[pats[0]], 0, '밴드 첫 단락은 노래가 먼저 들리도록');
        assert.equal(L[pats[1]], 2, '후렴 3 → 밴드 -1 = 2');
      }
    }
  } finally { w.close(); }
});

test('recommend — 밴드 모드의 같은 등급에서는 backbeat 를 먼저 고름', async () => {
  const w = await loadApp();
  try {
    w.eval('bandMode="band";');
    assert.equal(w.eval('pickByLevel(1,BANDS.band.prefer)'), 'backbeat');
    assert.equal(w.eval('pickByLevel(2,BANDS.solo.prefer)'), 'broken');
  } finally { w.close(); }
});

test('findPoints — 마지막 마디는 패드, 단락 끝은 아르페지오, 마지막 단락만 8va', async () => {
  const w = await loadApp();
  try {
    w.eval('bandMode="band"; song=parseChart(DEFAULT_CHART); barOv={}; recommend();');
    const bars = J(w, 'flatBars.map(b=>({sec:b.sec,pattern:b.pattern,oct:b.oct}))');
    const last = bars.length - 1;
    assert.equal(bars[last].pattern, 'pad');
    bars.forEach((b, i) => {
      if (i < last && bars[i + 1].sec !== b.sec) assert.equal(b.pattern, 'arpup', `${i}번 마디(단락 끝)`);
      if (b.sec === 2) assert.equal(b.oct, 12, `${i}번 마디는 마지막 단락이라 8va`);
      else assert.equal(b.oct, 0, `${i}번 마디에 8va 가 걸렸습니다`);
    });
  } finally { w.close(); }
});

test('findPoints — 노래가 길게 끄는 마디에만 아르페지오 (멜로디가 있을 때)', async () => {
  const w = await loadApp();
  try {
    // 단락 하나, 4마디: 촘촘 / 온음표 / 촘촘 / (마지막)
    w.__mel = '도 레 미 파 솔 라 시 도^ | 솔------- | 도 레 미 파 솔 라 시 도^ | 도';
    w.eval('song=parseChart("[가]\\nC | F | G | C"); melBars=parseMelody(window.__mel); barOv={}; recommend();');
    const why = J(w, 'flatBars.map(b=>b.why)');
    assert.match(why[1], /길게 끄는/);
    assert.equal(why[0], '');
    assert.equal(why[2], '');
  } finally { w.close(); }
});

test('recommend — 멜로디가 촘촘하면 얇게, 길게 끌면 두껍게', async () => {
  const w = await loadApp();
  try {
    const lvl = mel => {
      w.__mel = mel;
      w.eval('bandMode="band"; song=parseChart("[가]\\nC\\n[나]\\nC | F\\n[다]\\nG"); melBars=parseMelody(window.__mel); barOv={}; recommend();');
      return J(w, 'LEVELS[song[1].pattern]');
    };
    const dense = lvl('도 | 도 레 미 파 솔 라 시 도^ | 도 레 미 파 솔 라 시 도^ | 도');
    const sparse = lvl('도 | 도------- | 미------- | 도');
    assert.ok(sparse > dense, `길게(${sparse}) > 촘촘(${dense})`);
  } finally { w.close(); }
});

/* ── 5. 조옮김 ─────────────────────────────── */

test('조옮김 — 버튼은 ±6 에서 멈춤', async () => {
  const w = await loadApp();
  try {
    const up = w.document.getElementById('up'), down = w.document.getElementById('down');
    for (let i = 0; i < 10; i++) up.click();
    assert.equal(w.eval('shift'), 6);
    for (let i = 0; i < 20; i++) down.click();
    assert.equal(w.eval('shift'), -6);
  } finally { w.close(); }
});

test('조옮김 — ±6 범위 전부에서 코드와 멜로디가 같이 따라감', async () => {
  const w = await loadApp();
  try {
    w.__mel = '도- 미- 솔- 도^- | 라v--- 시b---';
    w.eval('song=parseChart("C | F"); melBars=parseMelody(window.__mel); melMode="with"; barOv={};');
    // snd 를 가로채 실제로 울리는 멜로디 음을 모은다
    w.eval('window.__played=[]; const __snd=snd; snd=function(k,m,...r){ if(k==="mel") window.__played.push(m); };');
    const base = [60, 64, 67, 72, 57, 70];
    for (let sh = -6; sh <= 6; sh++) {
      w.eval(`shift=${sh}; computeVoicings(); window.__played=[];`);
      let tick = null;
      const real = w.setInterval;
      w.setInterval = fn => { tick = fn; return 1; };
      w.eval('playBars(flatBars,null,"t")');
      for (let i = 0; i < 20 && !tick; i++) await new Promise(r => setTimeout(r, 5));
      w.setInterval = real;
      while (w.eval('playing')) { w.__audio.clock.t += 0.05; tick(); }
      assert.deepEqual(J(w, 'window.__played'), base.map(n => n + sh), `shift ${sh}`);
      const rh = J(w, 'flatBars[0].slots[0].rh');
      assert.ok(rh.some(n => ((n % 12) + 12) % 12 === ((sh % 12) + 12) % 12), `shift ${sh}: 코드 근음이 따라가야 합니다`);
    }
  } finally { w.close(); }
});

/* ── 보관함 ────────────────────────────────── */

test('보관함 — 저장이 막혀도 앱이 죽지 않고 안내함', async () => {
  const w = await loadApp({ wait: 50 });
  try {
    w.Storage.prototype.setItem = () => { throw new Error('QuotaExceededError'); };
    assert.equal(w.eval('lsSet([{id:"a"}])'), false);
  } finally { w.close(); }
});

test('보관함 — 저장된 곡을 열면 코드 · 멜로디 · 조가 돌아옴', async () => {
  const w0 = await loadApp();
  let saved;
  try {
    w0.eval('shift=2; melBars=parseMelody("도- 레-");');
    w0.document.getElementById('melody').value = '도- 레-';
    saved = J(w0, '[snapshot()]');
  } finally { w0.close(); }
  const w = await loadApp({ seed: saved });
  try {
    assert.equal(w.eval('shift'), 2);
    assert.equal(w.document.getElementById('melody').value, '도- 레-');
    assert.ok(J(w, 'melBars').length >= 1);
  } finally { w.close(); }
});
