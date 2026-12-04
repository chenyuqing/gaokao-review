const test=require('node:test'),assert=require('node:assert/strict');
const M=require('../mock-model.js'),P=require('../progress.js'),C=require('../learning-content.js'),paper=M.paper(require('../mock-content.js'));
const session=()=>{const s=M.fresh();M.start(s,paper,1000);return s;};
test('original full paper has correct structure, all method links and complete rubrics',()=>{
 assert.equal(paper.questions.length,19);assert.equal(paper.questions.reduce((s,q)=>s+q.points,0),150);
 assert.deepEqual(['single','multiple','fill','written'].map(type=>paper.questions.filter(q=>q.type===type).length),[8,3,3,5]);
 for(const q of paper.questions){assert.ok(C.byId[q.nodeId]);assert.ok(Object.values(q.method).every(x=>x.length>8));}
});
test('all objective reference selections and fill aliases produce full credit',()=>{
 const s=session();for(const q of paper.questions.filter(q=>q.type!=='written')){M.setAnswer(s.active,q.number,q.correct||q.accepted[0],1001);assert.equal(M.localGrade(s.active,q).score,q.points);}
});
test('partial multi selection is scored, adding one wrong option gives zero',()=>{
 const s=session(),q=paper.questions[8];M.setAnswer(s.active,9,[0],1001);assert.equal(M.localGrade(s.active,q).score,2);
 M.setAnswer(s.active,9,[0,2],1001);assert.equal(M.localGrade(s.active,q).score,4);
 M.setAnswer(s.active,9,[0,1,2],1001);assert.equal(M.localGrade(s.active,q).score,0);
});
test('unrecognized fill syntax is pending equivalence review, not zero',()=>{
 const s=session();M.setAnswer(s.active,13,'sqrt(8)',1001);M.submit(s,2000);assert.equal(s.active.grades[13].score,null);assert.equal(M.summary(s.active).max,145);
});
test('submission locks answers and is idempotent',()=>{
 const s=session();M.setAnswer(s.active,1,[1],1100);M.submit(s,2000);assert.equal(M.setAnswer(s.active,1,[0],2100),false);M.submit(s,2200);assert.equal(s.history.length,1);assert.equal(s.active.grades[1].score,5);
});
test('deadline survives normalization and late writes are rejected',()=>{
 const s=session();M.setAnswer(s.active,15,'先求导',2000);const r=M.normalize(JSON.parse(JSON.stringify(s)));
 assert.equal(M.remaining(r.active,3601000),3600);assert.equal(M.remaining(r.active,7201000),0);assert.equal(M.setAnswer(r.active,15,'过期',7201000),false);
 M.submit(r,9000000);assert.equal(r.active.submittedAt,7201000);assert.equal(r.active.autoSubmitted,true);
});
test('one active paper cannot be silently replaced',()=>{const s=session();assert.throws(()=>M.start(s,paper,3000));assert.equal(s.active.startedAt,1000);});
test('progress migration preserves existing learning data, settings and exam state',()=>{
 const s=P.empty();s.book.notes.test='旧笔记';s.mock=session();s.learning.notes.range='解释';
 const value=P.normalize(JSON.parse(JSON.stringify(s)));assert.equal(value.book.notes.test,'旧笔记');assert.equal(value.learning.notes.range,'解释');assert.equal(value.mock.active.paper.questions.length,19);
});
test('failed generated batch is atomic and retry preserves prior questions',()=>{
 const draft={questions:paper.questions.slice(0,4)},ids=C.nodes.map(n=>n.id),bad=M.copy(paper.questions.slice(4,8));bad[1].number=5;
 assert.throws(()=>M.acceptBatch(draft,JSON.stringify({questions:bad}),[5,6,7,8],ids));assert.equal(draft.questions.length,4);
 M.acceptBatch(draft,JSON.stringify({questions:paper.questions.slice(4,8)}),[5,6,7,8],ids);assert.equal(draft.questions.length,8);
});
test('missing methodology, repeated options, wrong point totals and invalid node rejected',()=>{
 const q=M.copy(paper.questions[14]);q.rubric[0].points=99;assert.throws(()=>M.question(q));
 const choice=M.copy(paper.questions[0]);choice.options[1]=choice.options[0];assert.throws(()=>M.question(choice));
 const q2=M.copy(paper.questions[0]);delete q2.method.why;assert.throws(()=>M.question(q2));
 q2.method.why='数学依据';q2.nodeId='unknown';assert.throws(()=>M.acceptBatch({questions:[]},JSON.stringify({questions:[q2]}),[1],C.nodes.map(n=>n.id)));
});
test('generation repairs invalid fields once and preserves completed questions',async()=>{
 const draft={questions:M.copy(paper.questions.slice(0,14))},bad=M.copy(paper.questions.slice(14,16)),prompts=[];bad[0].solution=['incorrect shape'];
 await M.generateBatch(draft,async prompt=>{prompts.push(prompt);return JSON.stringify({questions:prompts.length===1?bad:paper.questions.slice(14,16)});},[15,16],C.nodes,new AbortController().signal);
 assert.equal(prompts.length,2);assert.match(prompts[1],/第15题.*solution/);assert.equal(draft.questions.length,16);assert.deepEqual(draft.questions.slice(0,14),paper.questions.slice(0,14));
});
test('repeated invalid generation stops after one repair without partial writes',async()=>{
 const draft={questions:M.copy(paper.questions.slice(0,14))};let calls=0;
 await assert.rejects(M.generateBatch(draft,async()=>{calls++;return '{';},[15,16],C.nodes,new AbortController().signal),/结构化/);
 assert.equal(calls,2);assert.deepEqual(draft.questions,paper.questions.slice(0,14));
});
test('generation connection failures do not trigger a repair request',async()=>{
 let calls=0;await assert.rejects(M.generateBatch({questions:[]},async()=>{calls++;throw Error('HTTP 401');},[1,2,3,4],C.nodes,new AbortController().signal),/401/);assert.equal(calls,1);
});
test('cancelling after response prevents repair and saved draft mutation',async()=>{
 const abort=new AbortController(),draft={questions:[]};let calls=0;
 await assert.rejects(M.generateBatch(draft,async()=>{calls++;abort.abort();return JSON.stringify({questions:paper.questions.slice(0,4)});},[1,2,3,4],C.nodes,abort.signal),/已停止/);
 assert.equal(calls,1);assert.equal(draft.questions.length,0);
});
const promptNumbers=prompt=>JSON.parse(prompt.split('本组精确规格：')[1].split('\n')[0]).map(q=>q.number);
test('two generation workers preserve every batch despite out-of-order replies',async()=>{
 const draft={questions:M.copy(paper.questions.slice(0,14))},started=[],finished=[];let inFlight=0,peak=0;
 await M.generateRemaining(draft,async prompt=>{
  const numbers=promptNumbers(prompt);started.push(numbers[0]);peak=Math.max(peak,++inFlight);
  await new Promise(r=>setTimeout(r,numbers[0]===15?15:1));inFlight--;finished.push(numbers[0]);
  return JSON.stringify({questions:paper.questions.filter(q=>numbers.includes(q.number))});
 },C.nodes,new AbortController().signal);
 assert.equal(peak,2);assert.deepEqual(started,[15,17,19]);assert.deepEqual(finished,[17,19,15]);assert.deepEqual(draft.questions,paper.questions);
});
test('CLI generation stays sequential',async()=>{
 const draft={questions:M.copy(paper.questions.slice(0,14))};let inFlight=0,peak=0;
 await M.generateRemaining(draft,async prompt=>{const numbers=promptNumbers(prompt);peak=Math.max(peak,++inFlight);await new Promise(r=>setTimeout(r,1));inFlight--;return JSON.stringify({questions:paper.questions.filter(q=>numbers.includes(q.number))});},C.nodes,new AbortController().signal,{concurrency:1});
 assert.equal(peak,1);assert.equal(draft.questions.length,19);
});
test('failed parallel generation retains successful in-flight work and stops new groups',async()=>{
 const draft={questions:M.copy(paper.questions.slice(0,14))},started=[];
 await assert.rejects(M.generateRemaining(draft,async prompt=>{const numbers=promptNumbers(prompt);started.push(numbers[0]);if(numbers[0]===15)throw Error('HTTP 429');await new Promise(r=>setTimeout(r,5));return JSON.stringify({questions:paper.questions.filter(q=>numbers.includes(q.number))});},C.nodes,new AbortController().signal),/429/);
 assert.deepEqual(started,[15,17]);assert.equal(draft.questions.length,16);assert.ok(draft.questions.some(q=>q.number===18));assert.ok(!draft.questions.some(q=>q.number===19));
});
function pendingWritten(){const s=session();M.setAnswer(s.active,15,'由余弦定理 c²=9+25-15=19，所以c=√19。',1100);M.submit(s,2000);return s.active;}
const grade=a=>({number:15,reason:'完成第一问，后两问未作答',steps:a.paper.questions[14].rubric.map((r,i)=>({id:r.id,score:i===0?4:0,evidence:i===0?'c²=9+25-15=19':'',reason:i===0?'计算正确':'未作答'}))});
test('AI rubric scores are computed locally with quoted student evidence',()=>{
 const a=pendingWritten();M.applyGrades(a,JSON.stringify({grades:[grade(a)]}),[15]);assert.equal(a.grades[15].score,4);assert.equal(a.grades[15].kind,'ai');assert.equal(M.summary(a).complete,true);
});
test('fabricated evidence and out-of-range AI scores cannot change report',()=>{
 const a=pendingWritten(),g=grade(a);g.steps[0].evidence='学生没有写的内容';assert.throws(()=>M.applyGrades(a,JSON.stringify({grades:[g]}),[15]));assert.equal(a.grades[15].score,null);
 g.steps[0].evidence='c²=9+25-15=19';g.steps[0].score=99;assert.throws(()=>M.applyGrades(a,JSON.stringify({grades:[g]}),[15]));
});
test('ungradable question remains pending with reason and can be retried',()=>{
 const a=pendingWritten();M.applyGrades(a,JSON.stringify({grades:[{number:15,ungradable:true,reason:'需要重新核对'}]}),[15]);assert.equal(M.pending(a).length,1);
 M.applyGrades(a,JSON.stringify({grades:[grade(a)]}),[15]);assert.equal(M.pending(a).length,0);
});
test('manual marking overrides pending/AI only with bounded per-step scores',()=>{
 const a=pendingWritten();M.applyGrades(a,JSON.stringify({grades:[grade(a)]}),[15]);M.selfGrade(a,15,[3,0,0]);assert.equal(a.grades[15].score,3);assert.equal(a.grades[15].kind,'self');assert.equal(a.grades[15].previousAI.score,4);
 assert.throws(()=>M.selfGrade(a,15,[5,0,0]));assert.throws(()=>M.selfGrade(a,1,[5]));assert.throws(()=>M.selfGrade(a,13,[2]));
});
test('late AI result never overwrites a manual correction',()=>{
 const a=pendingWritten();M.selfGrade(a,15,[2,0,0]);M.applyGrades(a,JSON.stringify({grades:[grade(a)]}),[15]);assert.equal(a.grades[15].score,2);
});
test('JSON parser accepts fenced JSON but rejects truncated prose',()=>{
 assert.deepEqual(M.parseJSON('```json\n{"grades":[]}\n```'),{grades:[]});assert.throws(()=>M.parseJSON('{"grades":['));
});
test('malformed saved exam is retained for export rather than silently discarded',()=>{
 const s=session();s.active.deadline=0;const r=M.normalize(s);assert.equal(r.active,null);assert.equal(r.recovery.active.deadline,0);
});
test('written grading is not a false 150-point result while pending',()=>{
 const a=pendingWritten(),r=M.summary(a);assert.equal(r.complete,false);assert.equal(r.max,137);assert.equal(r.pending,1);
});
