const {test}=require('node:test'),assert=require('node:assert/strict');
const G=require('../shared/textbook-guide.js'),data=require('../chinese-app/textbook-data.js');
const lessons=require('../curriculum/textbook/lessons/chinese-youth.json');
const evidence=require('./fixtures/chinese-youth-evidence.json');
const topics=data.chapters.flatMap(c=>c.topics),byWork=Object.fromEntries(lessons.map(l=>[l.workTitle,l]));
const selected=(work,index)=>{const q=byWork[work].checks[index];return q.options[q.answer];};
test('the youth unit links all seven distinct works in catalogue order, with full explanations and four checks each',()=>{
 const t=topics.find(t=>t.title==='青春价值');
 assert.equal(lessons.length,7);assert.deepEqual(t.works,lessons.map(l=>l.workTitle));
 assert.deepEqual(t.lessonIds,lessons.map(l=>l.id));assert.deepEqual(t.lessons,lessons);
 const html=G.results(data,'青春价值');assert.match(html,/本单元 7 \/ 7 篇/);assert(!html.includes('待补篇目：'));
 for(const l of lessons){
  assert.equal(l.sections.length,5);assert.equal(l.checks.length,4);
  assert.equal((G.lessonView(l).match(/<fieldset>/g)||[]).length,4);
  assert(G.results(data,l.workTitle).includes(`data-tb-lesson="${l.id}"`));
  assert.match(l.scope,/原创入门导读.*不提供课文全文/);
  for(const q of l.checks){assert.equal(new Set(q.options).size,4);assert(q.explanation.length>25);}
  const correct=l.checks.map(q=>q.answer);assert(G.grade(l,correct).every(r=>r.correct));
  assert.throws(()=>G.grade(l,correct.slice(0,3)),/请先完成/);
  assert(G.grade(l,correct.map(a=>(a+1)%4)).every(r=>!r.correct));
 }
});
test('source evidence identifies the translation and adapted prose scope without claiming textbook certification',()=>{
 assert.equal(evidence.length,7);
 for(const l of lessons){
  const e=evidence.find(e=>e.lessonId===l.id);assert(e);assert.equal(e.work,l.workTitle);assert.equal(e.author,l.author);
  assert.equal(e.url,l.references[0].url);assert.equal(new URL(e.url).hostname,'chinese.bdfzer.com');
  assert.match(e.sourceType,/课文转录.*未据此认证教材版本/);assert.match(e.fetchedTextSha256,/^[a-f0-9]{64}$/);
  assert.equal(e.anchors.length,2);assert(e.anchors.every(a=>a.length>=3));
 }
 assert.match(byWork['致云雀'].scope,/江枫译本/);
 assert(evidence.find(e=>e.work==='致云雀').anchors.includes('江枫译'));
 for(const work of ['百合花','哦，香雪'])assert.match(byWork[work].scope,/略有改动的课文转录/);
});
test('unique-answer checks preserve explicit interpretive limits in the reviewed poems and narratives',()=>{
 const body=work=>byWork[work].sections.map(s=>s.body).join('');
 assert.match(selected('沁园春·长沙',1),/游的轻快自由/);
 assert.match(selected('立在地球边上放号',1),/毁坏与创造、努力/);
 assert.match(selected('红烛',0),/由不理解.*转向认可/);
 assert.match(selected('峨日朵雪峰之侧',0),/峰侧.*此刻的限度/);
 assert.match(body('峨日朵雪峰之侧'),/没有交代已登上峰顶/);
 assert.match(selected('致云雀',1),/理想欢乐形象的想象/);
 assert.match(selected('百合花',0),/担架员转述/);
 assert.match(selected('哦，香雪',3),/区分人物的愿望投射与叙事事实/);
 assert.match(body('哦，香雪'),/不能反过来认同贫穷就应被轻视/);
});
test('multi-work status still names only missing works if the youth unit becomes partial',()=>{
 const partial=structuredClone(data),t=partial.chapters.flatMap(c=>c.topics).find(t=>t.title==='青春价值');
 t.lessons=t.lessons.slice(0,5);t.lessonIds=t.lessons.map(l=>l.id);
 const html=G.results(partial,'青春价值');assert.match(html,/本单元 5 \/ 7 篇/);
 assert.match(html,/待补篇目：百合花、哦，香雪/);
 assert.equal(G.coverage(partial).direct,7);assert.equal(G.coverage(partial).lessonCount,39);
 assert.equal(G.coverage(data).lessonCount,41);
});
