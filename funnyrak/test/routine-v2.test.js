// 새 하루 흐름 (rtVer 2) — 평일 루틴 교체, 지난 점수 보존, 정보수집 ↔ 정보함, 공부 과목
const test = require('node:test');
const assert = require('node:assert');
const { loadApp } = require('./load-app');

const weekend = () => [0, 6].includes(new Date().getDay());
const pad = n => String(n).padStart(2, '0');
const key = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
// 지난 평일 하나 (2주 전 근처)
function pastWeekday() {
  const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - 14);
  while ([0, 6].includes(d.getDay())) d.setDate(d.getDate() - 1);
  return d;
}
const blk = () => ({ 아침: [], 오전: [], 오후: [], 저녁: [] });

test('기존 루틴 → 새 평일 루틴, 바꾸기 전 날의 점수 · 목표는 그대로', async () => {
  const past = pastWeekday(), pk = key(past), w0 = past.getDay();
  const old = { wd: blk(), sat: blk(), sun: blk() };
  old.wd.아침 = [{ k: '침대 운동', n: '침대 운동', a: '건강', m: 5, p: 3 }];
  old.wd.오전 = [{ k: '키워드 뉴스 정리', n: '키워드 뉴스 정리', a: '업무', m: 15, p: 3 }];
  old.wd.저녁 = [{ k: '강아지 산책', n: '강아지 산책', a: '건강', m: 20, p: 1 }];
  const seed = {
    log: { [pk]: [`${w0}-아침-침대 운동`, `${w0}-오전-키워드 뉴스 정리`, `${w0}-저녁-강아지 산책`] },
    rec: {}, extra: {}, todos: [], picks: {}, weekNote: {}, reps: {}, stage: 6, routine: old, rtVer: 1,
    tpls: [], tplVer: 2
  };
  const w = await loadApp(seed);
  let saved;
  try {
    assert.equal(w.eval('ST.rtVer'), 2);
    assert.equal(w.eval('ST.rtHist.length'), 1);
    assert.equal(w.eval('ST.rtHist[0].to'), w.eval('TODAY'));
    const s = JSON.parse(w.eval(`(()=>{const s=scoreOf(new Date('${pk}T00:00:00'));return JSON.stringify({t:s.total,f:s.full})})()`));
    assert.deepEqual(s, { t: 7, f: 7 }, '지난 날은 그때 루틴으로 계산');
    const names = b => JSON.parse(w.eval(`JSON.stringify(ST.routine.wd['${b}'].map(x=>x.n))`));
    assert.deepEqual(names('아침').slice(0, 2), ['기본 운동', '아침기도']);
    assert.ok(names('아침').includes('흰둥 산책') && names('아침').includes('영어'));
    assert.ok(names('오후').includes('정보수집'));
    assert.ok(!names('오전').includes('키워드 뉴스 정리'));
    assert.ok(names('저녁').includes('묵주기도 5단') && names('저녁').includes('일기 · 메모'));
    assert.equal(w.eval("ST.routine.wd['아침'][0].k"), '침대 운동', 'k 는 예전 그대로');
    assert.equal(w.eval('cfgOf(TODAY).goalImp'), 2);
    assert.equal(w.eval(`cfgOf('${pk}').goalImp`), 3);
    saved = JSON.parse(w.eval('JSON.stringify(ST)'));
  } finally { w.close(); }
  const w2 = await loadApp(saved);
  try { assert.equal(w2.eval('ST.rtHist.length'), 1, '다시 열어도 한 번만'); } finally { w2.close(); }
});

test('정보함에서 보관하면 정보수집 · 전문지 세부 확인이 체크되고, 직접 적은 입찰도 정보함에 모임', async t => {
  if (weekend()) return t.skip('평일 루틴이 필요');
  const w = await loadApp(null);
  try {
    w.eval(`ST.inbox=[{id:'n1',t:'청년 일자리 기사',type:'뉴스·키워드',d:TODAY,at:2},{id:'n2',t:'대학 전문지 기사',type:'전문지·신문',src:'대학저널',d:TODAY,at:1}]`);
    const wd = new Date().getDay();
    w.eval("openInfoBox('')");
    w.document.querySelector('#s13Body .ic .keep').click();
    const log = () => JSON.parse(w.eval('JSON.stringify(ST.log[TODAY]||[])'));
    assert.ok(log().includes(`${wd}-오후-정보수집`));
    w.eval("openInfoBox('전문지·신문')");
    const cards = w.document.querySelectorAll('#s13Body .ic');
    assert.equal(cards.length, 1);
    cards[0].querySelector('.keep').click();
    assert.ok(log().includes(`${wd}-저녁-전문지 구독`));

    w.eval("openRec(blocksOf(cur)['오후'].find(x=>x.k==='정보수집'))");
    assert.match(w.document.getElementById('shFields').textContent, /오늘 정보함에서 보관한 것 2건/);
    const ent = w.document.querySelector('#shFields .ent');
    ent.querySelector('.e-ty').value = '입찰';
    ent.querySelector('.e-t').value = '청년 취업 프로그램 운영 용역';
    w.document.getElementById('shSave').click();
    const id = `${wd}-오후-정보수집`;
    assert.equal(w.eval(`ST.rec[TODAY]['${id}'][0].ty`), '입찰');
    assert.ok(w.eval("collectInfo().some(x=>x.type==='입찰'&&x.t==='청년 취업 프로그램 운영 용역')"));
  } finally { w.close(); }
});

test('공부 — 과목 · 분을 남기면 월간 현황에 과목별로 쌓이고 시험 D-day 가 보임', async () => {
  const w = await loadApp(null);
  try {
    const d = new Date(); d.setHours(0, 0, 0, 0);
    while ([0, 6].includes(d.getDay())) d.setDate(d.getDate() - 1);
    const ex = new Date(); ex.setDate(ex.getDate() + 30);
    w.eval(`cur=new Date('${key(d)}T00:00:00');ST.subjects[0].exam='${key(ex)}'`);
    w.eval("openRec(blocksOf(cur)['저녁'].find(x=>x.k==='자격증 공부'))");
    const f = w.document.getElementById('shFields');
    assert.deepEqual([...f.querySelectorAll('.sd-s option')].map(o => o.textContent), ['과목 없음', '직업상담사', '경영지도사']);
    f.querySelector('.sd-s').value = 'sj1';
    f.querySelector('.sd-m').value = '90';
    w.document.getElementById('shSave').click();
    const id = `${d.getDay()}-저녁-자격증 공부`;
    assert.deepEqual(JSON.parse(w.eval(`JSON.stringify(ST.study['${key(d)}']['${id}'])`)), { sj: 'sj1', min: 90 });
    assert.ok(w.eval(`ST.log['${key(d)}'].includes('${id}')`));
    assert.match(w.eval(`noteOf(blocksOf(cur)['저녁'].find(x=>x.k==='자격증 공부'))`), /직업상담사 D-30/);
    w.eval(`monCur=new Date(${d.getFullYear()},${d.getMonth()},1);renderMonth()`);
    const txt = w.document.getElementById('s15Body').textContent;
    assert.match(txt, /직업상담사1시간 30분 · 1일 · D-30/);
  } finally { w.close(); }
});
