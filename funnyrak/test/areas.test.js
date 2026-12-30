// 영역 7개 (rtVer 3) — 영역별 체크 항목, 점수 직접, 기타 → 체크 항목, 영역별 월간 현황, 정보수집 · 공부 연결
const test = require('node:test');
const assert = require('node:assert');
const { loadApp } = require('./load-app');

const pad = n => String(n).padStart(2, '0');
const key = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const weekend = () => [0, 6].includes(new Date().getDay());
function pastWeekday() {
  const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - 14);
  while ([0, 6].includes(d.getDay())) d.setDate(d.getDate() - 1);
  return d;
}
const blk = () => ({ 아침: [], 오전: [], 오후: [], 저녁: [] });

test('시간대 루틴 → 영역 7개, 지난 점수 그대로 · 오늘 체크는 같은 항목으로 옮김', async () => {
  const past = pastWeekday(), pk = key(past), w0 = past.getDay(), tk = key(new Date()), wt = new Date().getDay();
  const old = { wd: blk(), sat: blk(), sun: blk() };
  for (const t of ['wd', 'sat', 'sun']) {
    old[t].아침 = [{ k: '침대 운동', n: '기본 운동', a: '건강', m: 5, p: 3 }, { k: '아침기도', n: '아침기도', a: '신앙', m: 3, p: 1, pray: true }];
    old[t].오전 = [{ k: '키워드 뉴스 정리', n: '키워드 뉴스 정리', a: '업무', m: 15, p: 3 }];
  }
  const seed = {
    log: { [pk]: [`${w0}-아침-침대 운동`, `${w0}-아침-아침기도`, `${w0}-오전-키워드 뉴스 정리`], [tk]: [`${wt}-아침-아침기도`] },
    rec: {}, extra: {}, todos: [], picks: {}, weekNote: {}, reps: {}, stage: 6, routine: old, rtVer: 2, tpls: [], tplVer: 2
  };
  const w = await loadApp(seed);
  let saved;
  try {
    assert.equal(w.eval('ST.rtVer'), 3);
    assert.equal(w.eval('ST.rtHist.length'), 1);
    const s = JSON.parse(w.eval(`(()=>{const s=scoreOf(new Date('${pk}T00:00:00'));return JSON.stringify({t:s.total,f:s.full,y:s.got['영성'],u:s.got['운동']})})()`));
    assert.deepEqual(s, { t: 7, f: 7, y: 1, u: 3 }, '지난 날은 그때 루틴으로, 예전 영역은 새 영역으로');
    assert.deepEqual(JSON.parse(w.eval('JSON.stringify(ST.log[TODAY])')), [`${wt}-영성-아침기도`]);
    assert.deepEqual(JSON.parse(w.eval("JSON.stringify(Object.keys(ST.routine.wd))")), ['영성', '운동', '독서', '공부', '업무', '취미', '기록']);
    const names = (t, a) => JSON.parse(w.eval(`JSON.stringify(ST.routine.${t}['${a}'].map(x=>x.n))`));
    assert.deepEqual(names('wd', '운동'), ['간단 운동', '30분 이상 운동', '계단 오르기', '흰둥 산책']);
    assert.ok(!names('sat', '운동').includes('계단 오르기'), '계단은 평일만');
    assert.deepEqual(names('wd', '취미'), ['피아노 연습', '반주 연습']);
    assert.ok(names('sun', '업무').includes('주간 업무 정리') && !names('sat', '업무').length);
    assert.equal(w.eval('cfgOf(TODAY).goalPts'), 20);
    assert.equal(w.eval(`cfgOf('${pk}').goalPts`), undefined);
    saved = JSON.parse(w.eval('JSON.stringify(ST)'));
  } finally { w.close(); }
  const w2 = await loadApp(saved);
  try { assert.equal(w2.eval('ST.rtHist.length'), 1, '다시 열어도 한 번만'); } finally { w2.close(); }
});

test('점수 칸을 누르면 직접 점수를 정해 체크 · 목표는 고정 점수', async () => {
  const w = await loadApp(null);
  try {
    w.eval("tab=0;render()");
    const S0 = JSON.parse(w.eval('JSON.stringify((({goal,bonus})=>({goal,bonus}))(scoreOf(cur)))'));
    assert.deepEqual(S0, { goal: 20, bonus: 30 });
    w.document.querySelector('#panel .it .rt').click();                       // 첫 항목(아침기도) 점수 칸
    assert.ok(w.document.getElementById('sheet16').classList.contains('open'));
    [...w.document.querySelectorAll('#s16Body button')].find(b => b.textContent === '4').click();
    const id = `${new Date().getDay()}-영성-아침기도`;
    assert.ok(w.eval(`ST.log[TODAY].includes('${id}')`));
    assert.equal(w.eval(`ST.pts[TODAY]['${id}']`), 4);
    assert.equal(w.eval("scoreOf(cur).got['영성']"), 4);
    w.document.querySelector('#panel .it .main').click();                     // 다시 누르면 해제 · 점수도 지움
    assert.equal(w.eval(`(ST.pts[TODAY]||{})['${id}']`), undefined);
  } finally { w.close(); }
});

test('기타 — 영역 · 점수 직접, 매일 체크 항목으로 올리기', async () => {
  const w = await loadApp(null);
  try {
    w.eval("openAdd('취미')");
    w.document.getElementById('xName').value = '우쿨렐레';
    w.document.getElementById('xPts').value = '3';
    w.document.getElementById('xSave').click();
    assert.equal(w.eval("ST.extra[TODAY]['취미'][0].p"), 3);
    assert.equal(w.eval("scoreOf(cur).got['취미']"), 3);
    w.eval("openPts(blocksOf(cur)['취미'].find(x=>x.extra))");
    [...w.document.querySelectorAll('#s16More button')].find(b => /체크 항목으로/.test(b.textContent)).click();
    for (const t of ['wd', 'sat', 'sun']) assert.ok(w.eval(`ST.routine.${t}['취미'].some(x=>x.n==='우쿨렐레'&&x.p===3)`), t);
    assert.equal(w.eval("(ST.extra[TODAY]['취미']||[]).length"), 0);
    assert.ok(w.eval("blocksOf(cur)['취미'].some(x=>x.n==='우쿨렐레'&&ST.log[TODAY].includes(x.id))"), '오늘 체크는 그대로');
  } finally { w.close(); }
});

test('월간 현황 — 영역을 고르면 그 영역의 날 · 점수 · 항목별 횟수', async () => {
  const w = await loadApp(null);
  try {
    const d1 = new Date(); d1.setHours(0, 0, 0, 0); d1.setDate(1);
    w.eval(`(()=>{for(let i=0;i<3;i++){const d=new Date(${d1.getFullYear()},${d1.getMonth()},1+i);if(dk(d)>TODAY)break;
      ST.log[dk(d)]=blocksOf(d)['영성'].filter(x=>x.n==='아침기도'||x.n==='묵주기도 5단').map(x=>x.id)}})()`);
    const n = Math.min(3, new Date().getDate());
    w.document.getElementById('monBtn').click();
    const body = () => w.document.getElementById('s15Body');
    assert.match(body().querySelector('.mgrp').textContent, new RegExp(`영성${n * 3}점 · ${n}일`));
    [...body().querySelectorAll('.marea button')].find(b => b.textContent === '영성').click();
    const sum = [...body().querySelectorAll('.msum .v')].map(x => x.textContent);
    assert.match(sum[0], new RegExp(`^${n}/`));
    assert.equal(sum[1], `${n * 3}점`);
    const items = [...body().querySelectorAll('.mitem')].map(x => x.textContent);
    assert.ok(items.some(t => /아침기도/.test(t) && t.includes(`${n}회 · ${n}점`)));
    assert.ok(items.some(t => /묵주기도 5단/.test(t) && t.includes(`${n}회 · ${n * 2}점`)));
    assert.match(body().querySelector(`.mcal .d[data-k="${key(d1)}"]`).textContent, /3점/);
  } finally { w.close(); }
});

test('정보함에서 보관하면 정보수집 · 전문지 세부 확인이 체크되고, 직접 적은 입찰도 정보함에 모임', async t => {
  if (weekend()) return t.skip('평일 항목이 필요');
  const w = await loadApp(null);
  try {
    w.eval(`ST.inbox=[{id:'n1',t:'청년 일자리 기사',type:'뉴스·키워드',d:TODAY,at:2},{id:'n2',t:'대학 전문지 기사',type:'전문지·신문',src:'대학저널',d:TODAY,at:1}]`);
    const wd = new Date().getDay();
    const log = () => JSON.parse(w.eval('JSON.stringify(ST.log[TODAY]||[])'));
    w.eval("openInfoBox('')");
    w.document.querySelector('#s13Body .ic .keep').click();
    assert.ok(log().includes(`${wd}-업무-정보수집`));
    w.eval("openInfoBox('전문지·신문')");
    const cards = w.document.querySelectorAll('#s13Body .ic');
    assert.equal(cards.length, 1);
    cards[0].querySelector('.keep').click();
    assert.ok(log().includes(`${wd}-업무-전문지 구독`));
    w.eval("openRec(blocksOf(cur)['업무'].find(x=>x.k==='정보수집'))");
    assert.match(w.document.getElementById('shFields').textContent, /오늘 정보함에서 보관한 것 2건/);
    const ent = w.document.querySelector('#shFields .ent');
    ent.querySelector('.e-ty').value = '입찰';
    ent.querySelector('.e-t').value = '청년 취업 프로그램 운영 용역';
    w.document.getElementById('shSave').click();
    assert.equal(w.eval(`ST.rec[TODAY]['${wd}-업무-정보수집'][0].ty`), '입찰');
    assert.ok(w.eval("collectInfo().some(x=>x.type==='입찰'&&x.t==='청년 취업 프로그램 운영 용역')"));
  } finally { w.close(); }
});

test('공부 — 자격증 항목은 과목이 정해져 있고, 시간을 남기면 월간 현황에 쌓이고 D-day 가 보임', async () => {
  const w = await loadApp(null);
  try {
    const d = new Date(); d.setHours(0, 0, 0, 0);
    const ex = new Date(); ex.setDate(ex.getDate() + 30);
    w.eval(`cur=new Date('${key(d)}T00:00:00');ST.subjects[0].exam='${key(ex)}'`);
    w.eval("openRec(blocksOf(cur)['공부'].find(x=>x.k==='자격증 공부'))");
    const f = w.document.getElementById('shFields');
    assert.deepEqual([...f.querySelectorAll('.sd-s option')].map(o => o.textContent), ['과목 없음', '직업상담사', '경영지도사']);
    assert.equal(f.querySelector('.sd-s').value, 'sj1', '직업상담사 항목은 과목이 미리 골라져 있음');
    f.querySelector('.sd-m').value = '90';
    w.document.getElementById('shSave').click();
    const id = `${d.getDay()}-공부-자격증 공부`;
    assert.deepEqual(JSON.parse(w.eval(`JSON.stringify(ST.study['${key(d)}']['${id}'])`)), { sj: 'sj1', min: 90 });
    assert.equal(w.eval(`noteOf(blocksOf(cur)['공부'].find(x=>x.k==='자격증 공부'))`), 'D-30');
    w.eval(`monCur=new Date(${d.getFullYear()},${d.getMonth()},1);monArea='공부';renderMonth()`);
    assert.match(w.document.getElementById('s15Body').textContent, /직업상담사1시간 30분 · 1일 · D-30/);
  } finally { w.close(); }
});
