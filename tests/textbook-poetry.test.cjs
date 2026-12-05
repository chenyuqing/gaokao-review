const {test}=require('node:test'),assert=require('node:assert/strict');
const G=require('../shared/textbook-guide.js'),data=require('../chinese-app/textbook-data.js');
const lessons=require('../curriculum/textbook/lessons/chinese-poetry.json');
const evidence=require('./fixtures/chinese-poetry-evidence.json');
const topics=data.chapters.flatMap(c=>c.topics),byWork=Object.fromEntries(lessons.map(l=>[l.workTitle,l]));
const selected=(work,index)=>{const q=byWork[work].checks[index];return q.options[q.answer];};
const body=work=>byWork[work].sections.map(s=>s.body).join('');

test('the poetry unit links seven separate lessons in catalogue order and indexes their explanations',()=>{
 const t=topics.find(t=>t.title==='诗意探寻');
 assert.deepEqual(t.works,['氓','离骚','孔雀东南飞并序','蜀道难','蜀相','望海潮','扬州慢']);
 assert.deepEqual(t.works,lessons.map(l=>l.workTitle));assert.deepEqual(t.lessons,lessons);
 assert.deepEqual(t.lessonIds,lessons.map(l=>l.id));
 const html=G.results(data,'诗意探寻');assert.match(html,/本单元 7 \/ 7 篇/);assert(!html.includes('待补篇目：'));
 for(const l of lessons){
  assert.equal(l.sections.length,6);assert.equal(l.checks.length,6);
  assert(G.results(data,l.workTitle).includes(`data-tb-lesson="${l.id}"`));
  assert.equal((G.lessonView(l).match(/<fieldset>/g)||[]).length,6);
 }
 assert(G.results(data,'不吾知').includes('data-tb-lesson="chinese-work-li-sao"'));
 assert(G.results(data,'偏义复词').includes('data-tb-lesson="chinese-work-kong-que"'));
});

test('six-question grading blocks an omitted final answer and preserves independent results across lesson lengths',()=>{
 for(const l of lessons){
  for(const q of l.checks){assert.equal(q.options.length,4);assert.equal(new Set(q.options).size,4);assert(q.explanation.length>25);}
  const correct=l.checks.map(q=>q.answer);assert(G.grade(l,correct).every(r=>r.correct));
  assert.throws(()=>G.grade(l,correct.slice(0,5)),/请先完成/);
  assert(G.grade(l,correct.map(a=>(a+1)%4)).every(r=>!r.correct));
  const changed=[...correct];changed[5]=(changed[5]+1)%4;
  const result=G.grade(l,changed);assert(result.slice(0,5).every(r=>r.correct));assert.equal(result[5].correct,false);
  assert(G.grade(l,correct).every(r=>r.correct));
 }
 for(const file of ['chinese-classics','chinese-youth']){
  const old=require('../curriculum/textbook/lessons/'+file+'.json')[0];
  assert(G.grade(old,old.checks.map(q=>q.answer)).every(r=>r.correct));
 }
});

test('source records retain work identity, excerpt limits and the unverified textbook-version boundary',()=>{
 assert.equal(evidence.length,7);
 for(const l of lessons){
  const e=evidence.find(e=>e.lessonId===l.id);assert(e);assert.equal(e.work,l.workTitle);assert.equal(e.author,l.author);
  assert.equal(e.url,l.references[0].url);assert.equal(new URL(e.url).hostname,'chinese.bdfzer.com');
  assert.match(e.sourceType,/课文转录.*未据此认证教材版本/);assert.match(e.fetchedTextSha256,/^[a-f0-9]{64}$/);
  assert.equal(e.anchors.length,2);assert(e.anchors.every(a=>a.length>=5));
  assert.match(l.scope,/不替代全文逐句注释或已核定的必背清单/);assert.match(l.scope,/异文不用于默写判分/);
 }
 assert.match(byWork['离骚'].scope,/帝高阳之苗裔兮.*来吾道夫先路.*长太息以掩涕兮.*岂余心之可惩.*两部分间有删节/);
 assert.match(selected('离骚',5),/两部分节选.*有删节/);
 assert.match(byWork['孔雀东南飞并序'].scope,/小序与全篇.*疑有脱误.*不设字词判分/);
 assert.match(byWork['蜀道难'].scope,/混列异文和断句.*不用于唯一答案/);
});

test('reviewed language and interpretation boundaries remain tied to the actual poetic context',()=>{
 assert.match(selected('氓',0),/差错.*有二心/);assert.match(body('氓'),/反衬有不同解释/);
 assert.match(selected('离骚',0),/不吾与即不与吾.*不等待/);assert.match(selected('离骚',2),/进谏.*贬黜/);
 assert.match(body('离骚'),/美人.*存在不同指向解释/);
 assert.match(selected('孔雀东南飞并序',0),/婆婆.*劳作/);assert.match(selected('孔雀东南飞并序',1),/记着我/);
 assert.match(selected('蜀道难',0),/高；距离/);assert.match(selected('蜀道难',3),/倘若.*条件/);
 assert.match(selected('蜀相',0),/扶助/);assert.match(selected('蜀相',1),/鸟声仍在.*徒然/);
 assert.match(selected('望海潮',0),/浪花.*比喻/);assert.match(selected('望海潮',4),/设想将来回朝/);
 assert.match(selected('扬州慢',0),/旧诗.*记忆.*并非当时季节/);assert.match(selected('扬州慢',3),/设想前人重游/);
});

test('partial poetry units still list the specific missing works without hiding the unknown recitation source',()=>{
 const partial=structuredClone(data),t=partial.chapters.flatMap(c=>c.topics).find(t=>t.title==='诗意探寻');
 t.lessons=t.lessons.slice(0,5);t.lessonIds=t.lessons.map(l=>l.id);
 const html=G.results(partial,'诗意探寻');assert.match(html,/本单元 5 \/ 7 篇/);assert.match(html,/待补篇目：望海潮、扬州慢/);
 assert.equal(G.coverage(partial).lessonCount,46);assert.equal(G.coverage(data).lessonCount,48);
 assert.match(G.results(data,'教材外'),/暂不能编造/);
});
