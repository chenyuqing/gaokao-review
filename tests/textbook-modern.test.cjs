const {test}=require('node:test'),assert=require('node:assert/strict');
const G=require('../shared/textbook-guide.js'),data=require('../chinese-app/textbook-data.js');
const lessons=require('../curriculum/textbook/lessons/chinese-modern.json'),evidence=require('./fixtures/chinese-modern-evidence.json');
const topics=data.chapters.flatMap(c=>c.topics),byWork=Object.fromEntries(lessons.map(l=>[l.workTitle,l]));
test('the two previously partial Chinese units provide a separate lesson for every listed work in catalogue order',()=>{
 const expected={'学习之道':6,'自然情怀':5};
 for(const[title,n]of Object.entries(expected)){
  const topic=topics.find(t=>t.title===title);assert.equal(topic.works.length,n);assert.equal(topic.lessons.length,n);
  assert.deepEqual(topic.lessons.map(l=>l.workTitle),topic.works);
  assert.deepEqual(topic.lessonIds,topic.lessons.map(l=>l.id));
  const html=G.results(data,title);assert(html.includes(`本单元 ${n} / ${n} 篇`));assert(!html.includes('待补篇目：'));
 }
 assert.equal(lessons.length,7);assert.equal(lessons.reduce((n,l)=>n+l.checks.length,0),28);
});
test('all seven modern works render original analysis, four independent checks and explicit reading scope',()=>{
 for(const l of lessons){
  assert.equal(l.sections.length,5);assert.equal(l.checks.length,4);
  assert.match(l.scope,/原创入门导读与自测/);assert.match(l.scope,/不提供课文全文/);
  const html=G.results(data,l.workTitle);assert(html.includes(`data-tb-lesson="${l.id}"`));
  assert.equal((G.lessonView(l).match(/<fieldset>/g)||[]).length,4);
  for(const q of l.checks){assert.equal(q.options.length,4);assert.equal(new Set(q.options).size,4);assert(q.explanation.length>25);}
  const correct=l.checks.map(q=>q.answer);assert(G.grade(l,correct).every(r=>r.correct));
  assert.throws(()=>G.grade(l,correct.slice(0,-1)),/请先完成/);
 }
 assert.match(byWork['我与地坛'].scope,/第一、二节.*不覆盖原作其余部分/);
 assert(byWork['荷塘月色'].sections.some(s=>s.body.includes('本课另写的迁移材料')));
});
test('source evidence preserves provenance and the interpretive limits used by the new lessons',()=>{
 assert.equal(evidence.length,7);
 for(const l of lessons){
  const e=evidence.find(e=>e.lessonId===l.id);assert(e);assert.equal(e.work,l.workTitle);assert.equal(e.author,l.author);
  assert.equal(e.url,l.references[0].url);assert.equal(new URL(e.url).hostname,'chinese.bdfzer.com');
  assert.match(e.sourceType,/课文转录.*未据此认证教材版本/);assert.match(e.fetchedTextSha256,/^[a-f0-9]{64}$/);
  assert(e.anchors.length===2&&e.anchors.every(a=>a.length>=5));
 }
 const selected=(work,index)=>{const q=byWork[work].checks[index];return q.options[q.answer];};
 assert(evidence.find(e=>e.work==='反对党八股').anchors.includes('我不是说甲乙丙丁等字不能用'));
 assert.match(selected('反对党八股',1),/堆列概念/);
 assert(evidence.find(e=>e.work==='读书：目的和前提').anchors.includes('杰作需要我们认真对待'));
 assert.match(selected('读书：目的和前提',2),/自主选择入口.*仍需下功夫/);
 assert.match(selected('上图书馆',0),/引出.*再展开回忆/);
 assert.match(selected('我与地坛',2),/区分所见行动与后来推想/);
});
test('unfilled Chinese works and the unknown recitation list remain distinguishable from completed entry coverage',()=>{
 const covered=new Set(topics.flatMap(G.topicLessons).map(l=>l.workTitle));
 const works=topics.flatMap(t=>t.works);assert.equal(works.length,120);assert.equal(covered.size,41);
 assert.equal(works.filter(w=>!covered.has(w)).length,79);
 const drama=topics.find(t=>t.title==='良知与悲悯');assert.equal(G.topicLessons(drama).length,0);
 assert.match(G.results(data,'良知与悲悯'),/不等于本条完整专讲/);
 assert.match(G.results(data,'教材外'),/暂不能编造/);
 assert.equal(G.coverage(data).direct,7);assert.equal(G.coverage(data).lessonCount,41);
});
