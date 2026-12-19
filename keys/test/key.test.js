// 곡의 조 — 조 이름 표시 · ♯/♭ 표기
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app');

const keyAt = (w, sh) => { w.eval(`shift=${sh}; renderAll();`); return w.document.getElementById('mKey').textContent; };

test('조 이름 — 곡의 원래 조에서 센다 (예전엔 모든 곡을 C장조로 봤다)', async () => {
  const w = await loadApp();
  try {
    w.eval('restore(lib.find(s=>s.id==="s325"))');            // 첫 성탄 — D장조
    assert.equal(keyAt(w, 0), 'D장조');
    assert.equal(keyAt(w, -2), 'C장조', 'D장조 곡을 두 키 내리면 C장조');
    assert.equal(keyAt(w, -1), 'Db장조');
    w.eval('restore(lib.find(s=>s.id==="s-toesa"))');         // 퇴사할께요 — G키로 적음
    assert.equal(keyAt(w, 0), 'G장조');
    assert.equal(keyAt(w, 2), 'A장조', '두 키 올리면 원곡 A장조');
    assert.equal(w.document.getElementById('keyName').textContent, 'A');
  } finally { w.close(); }
});

test('조가 안 적힌 곡은 마지막 코드로 짐작 — 단조도', async () => {
  const w = await loadApp();
  try {
    w.document.getElementById('chart').value = 'G | C | D | G';
    w.eval('songKey=null'); w.document.getElementById('apply').click();
    assert.equal(keyAt(w, 0), 'G장조');
    w.document.getElementById('chart').value = 'Dm | Gm | A7 | Dm';
    w.document.getElementById('apply').click();
    assert.equal(keyAt(w, 0), 'D단조');
    assert.equal(w.eval('chordLabel(flatBars[1].slots[0].chord,shift)'), 'Gm');
    // 예전에 저장한 곡(조 없음)도 — 함께 실은 곡은 마지막 코드가 으뜸화음
    w.eval('restore({id:"old",title:"옛 저장",meter:"4/4",chart:"[가]\\nG | D7 | C | Dsus4 D | G",melody:"",set:{}})');
    assert.equal(keyAt(w, 0), 'G장조');
  } finally { w.close(); }
});

test('조가 저장되고 다시 열림', async () => {
  const w = await loadApp();
  try {
    w.eval('restore(lib.find(s=>s.id==="s-toesa"))');
    const snap = JSON.parse(w.eval('JSON.stringify(snapshot())'));
    assert.equal(snap.key, 'G');
    w.eval('songKey=null'); w.__s = snap; w.eval('restore(__s)');
    assert.equal(w.eval('songKey'), 'G');
  } finally { w.close(); }
});

test('♯/♭ — 조옮김 안 했을 땐 악보에 적힌 그대로, 옮기면 그 조에 맞게', async () => {
  const w = await loadApp();
  try {
    w.eval('restore(lib.find(s=>s.id==="s-toesa"))');
    const lbl = (bar, k, sh) => { w.eval(`shift=${sh}; computeVoicings();`); return w.eval(`chordLabel(flatBars[${bar}].slots[${k}].chord,shift)`); };
    assert.equal(lbl(1, 1, 0), 'Cm/Eb', '적힌 그대로');
    assert.equal(lbl(0, 1, 0), 'B/F#');
    assert.equal(lbl(0, 1, 2), 'C#/G#', '원곡(A장조)으로 올리면 원래 악보와 같은 이름');
    assert.equal(lbl(1, 0, 2), 'F#m7');
    assert.equal(lbl(1, 1, 1), 'Dbm/E', '한 키 올리면 A♭장조 — ♭ 으로');
    assert.equal(lbl(0, 1, 1), 'C/G');
  } finally { w.close(); }
});

test('템포 — 160까지 올리고, 저장한 템포가 다시 열림', async () => {
  const w = await loadApp();
  try {
    const t = w.document.getElementById('tempo');
    assert.equal(t.max, '160');
    t.value = '156'; t.dispatchEvent(new w.Event('input'));
    assert.equal(w.eval('bpm'), 156);
    assert.equal(w.document.getElementById('tempoVal').textContent, '156');
    const snap = w.eval('JSON.stringify(snapshot())');
    w.eval('restore(lib.find(s=>s.id==="s325"))');
    w.eval(`restore(${snap})`);
    assert.equal(w.eval('bpm'), 156);
    assert.equal(t.value, '156', '슬라이더도 156 자리 (132에서 잘리지 않음)');
  } finally { w.close(); }
});
