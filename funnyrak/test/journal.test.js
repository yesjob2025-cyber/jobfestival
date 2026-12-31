// 기록장 — 모든 영역의 메모를 날짜순으로 · 영역 거르기 · 검색 · 그날로
const test = require('node:test');
const assert = require('node:assert');
const { loadApp } = require('./load-app');

test('기록장 — 영역별 메모 · 독서 쪽수 · 공부 시간 · 정보 목록 · 지금 없는 항목까지 한곳에', async () => {
  const w = await loadApp(null);
  try {
    w.eval(`(()=>{
      const t=new Date();t.setHours(0,0,0,0);const y=new Date(t);y.setDate(t.getDate()-1);
      const T=dk(t),Y=dk(y),bt=blocksOf(t),by=blocksOf(y);
      const id=(bl,a,k)=>bl[a].find(x=>(x.k||x.n)===k).id;
      ST.books.push({id:'bk1',t:'월든',st:'r',pg:300,cur:30});
      ST.rec[T]={[id(bt,'기록','일기쓰기')]:'오늘은 좋은 하루였다',[id(bt,'영성','매일미사')]:'강론: 서로 사랑하라',
        [id(bt,'독서','독서')]:'숲 속의 삶이 인상적',[id(bt,'공부','자격증 공부')]:'직업상담사 1시간'};
      ST.rdg[T]={[id(bt,'독서','독서')]:{b:'bk1',p:30}};
      ST.study[T]={[id(bt,'공부','자격증 공부')]:{sj:'sj1',min:60}};
      ST.extra[Y]={취미:[{id:'x1',n:'우쿨렐레',a:'취미',p:2,m:15}]};
      ST.rec[Y]={x1:'코드 C G Am F 연습','1-오전-제안서':'1장 초안까지'};
      ST.rec[Y][id(by,'운동','침대 운동')]='스쿼트 20';
      window.__Y=Y;
    })()`);
    w.document.getElementById('jrBtn').click();
    const body = () => w.document.getElementById('s17Body');
    const chips = () => [...body().querySelectorAll('.marea button')].map(b => b.textContent);
    assert.equal(chips()[0], '전체 7');
    assert.ok(chips().includes('영성 1') && chips().includes('취미 1') && chips().includes('기록 2'));
    assert.equal(body().querySelectorAll('.jday').length, 2);
    const cards = () => [...body().querySelectorAll('.jcard')].map(c => c.textContent.replace(/\s+/g, ' '));
    assert.ok(cards()[0].includes('영성 · 매일미사'), '오늘 · 영역 순서');
    assert.ok(cards().some(t => t.includes('『월든』 30쪽까지') && t.includes('숲 속의 삶')));
    const st = cards().find(t => t.includes('자격증'));
    assert.equal((st.match(/직업상담사 1시간/g) || []).length, 1, '시간만 남긴 날은 한 번만');
    assert.ok(cards().some(t => t.includes('기타') && t.includes('우쿨렐레') && t.includes('코드 C G')));
    assert.ok(cards().some(t => t.includes('기록 · 제안서') && t.includes('1장 초안')), '지금 루틴에 없는 항목도');

    [...body().querySelectorAll('.marea button')].find(b => b.textContent.startsWith('영성')).click();
    assert.equal(cards().length, 1);
    [...body().querySelectorAll('.marea button')].find(b => b.textContent.startsWith('전체')).click();
    const sr = body().querySelector('.lsearch');
    sr.value = '월든'; sr.dispatchEvent(new w.Event('input'));
    assert.equal(cards().length, 1);
    sr.value = ''; sr.dispatchEvent(new w.Event('input'));

    const card = [...body().querySelectorAll('.jcard')].find(c => c.textContent.includes('스쿼트'));
    card.querySelector('.go').click();
    assert.equal(w.eval('dk(cur)'), w.eval('__Y'));
    assert.equal(w.eval('BLOCKS[tab].id'), '운동');
    assert.ok(!w.document.getElementById('sheet17').classList.contains('open'));
  } finally { w.close(); }
});
