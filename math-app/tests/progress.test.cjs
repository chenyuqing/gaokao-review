const test=require('node:test'),assert=require('node:assert/strict'),P=require('../progress.js');
const memory=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),m};};
const q={id:'sets-complement-01',lessonId:'sets-operations',chapterId:'sets',options:[{correct:true},{correct:false}]};
const draft=(id,selected,hintUsed=false)=>({id,questionId:q.id,selected,hintUsed,elapsedMs:12000});
const now=new Date(2026,11,3,12).getTime();
test('migration retains legacy counts without inventing attempts and deduplicates old mistake entries',()=>{
 const db=memory();db.setItem(P.LEGACY_KEY,JSON.stringify({attempts:8,correct:3,wrong:5,mistakes:[{error:'全集范围漏看'},{error:'概念没分清'}],completed:{'sets-operations':{day:'2026-12-01'}}}));
 const s=P.load(db);assert.equal(s.records.length,0);assert.equal(s.legacy.attempts,8);assert.equal(Object.keys(s.mistakes).length,1);assert.equal(s.mistakes[q.id].attemptIds.length,0);assert.equal(s.completed[q.lessonId].day,'2026-12-01');P.save(s,db);assert.ok(db.getItem(P.LEGACY_KEY));assert.equal(P.load(db).legacy.wrong,5);
});
test('selection is not a submission; repeated submissions reuse the same attempt',()=>{
 const s=P.empty(),d=draft('a',1);s.drafts[q.id]=d;assert.equal(P.summary(s).total,0);d.selected=0;const a=P.submit(s,q,d,{now});P.submit(s,q,{...d,selected:1},{now:now+100});assert.equal(s.records.length,1);assert.equal(a.correct,true);assert.equal(a.selected,0);assert.equal(s.records[0].elapsedMs,12000);
});
test('mistakes require delayed independent retrieval; assistance and same-day repeats do not consolidate',()=>{
 const s=P.empty();P.submit(s,q,draft('wrong',1),{now});P.setError(s,'wrong','条件漏看');assert.equal(s.mistakes[q.id].error,'条件漏看');assert.equal(s.mistakes[q.id].due,'2026-12-04');
 P.submit(s,q,draft('right',0),{now:now+60000});assert.equal(s.mistakes[q.id].streak,0);
 P.submit(s,q,draft('ind1',0),{now:now+86400000+60000});assert.equal(s.mistakes[q.id].streak,1);
 P.submit(s,q,draft('hint',0,true),{now:now+2*86400000+60000});assert.equal(s.mistakes[q.id].streak,0);
 P.submit(s,q,draft('ind2',0),{now:now+3*86400000+60000});P.submit(s,q,draft('ind3',0),{now:now+4*86400000+60000});assert.equal(s.mistakes[q.id].status,'consolidated');
 P.submit(s,q,draft('wrong2',1),{now:now+5*86400000});assert.equal(s.mistakes[q.id].status,'pending');assert.equal(Object.keys(s.mistakes).length,1);
});
test('migration rechecks old same-day consolidated claims without losing attempts',()=>{
 const s=P.empty();for(const [i,selected] of [1,0,0].entries())P.submit(s,q,draft('old'+i,selected),{now:now+i*60000});
 s.mistakes[q.id].status='consolidated';s.mistakes[q.id].streak=2;delete s.mistakes[q.id].ruleVersion;
 const restored=P.normalize(s);assert.equal(restored.records.length,3);assert.equal(restored.mistakes[q.id].status,'pending');assert.equal(restored.mistakes[q.id].streak,0);
});
test('date arithmetic uses calendar days across month and year',()=>{assert.equal(P.addDays('2026-12-31',1),'2027-01-01');assert.equal(P.addDays('2028-02-28',1),'2028-02-29');assert.equal(P.day(new Date(2026,11,3,23,59)),'2026-12-03');});
test('exam deadline and answers survive reloading; finish is idempotent and unanswered is incorrect',()=>{
 const s=P.empty(),db=memory(),q2={...q,id:'q2'},paper={id:'p',questionIds:[q.id,q2.id],minutes:20,pointsPerQuestion:1};
 const e=P.startExam(s,paper,now);e.answers[q.id]=0;e.flags=[q2.id];P.save(s,db);const resumed=P.load(db);assert.equal(P.startExam(resumed,paper,now+30000).id,e.id);assert.equal(P.examRemaining(resumed.activeExam,now+21*60000),0);
 const result=P.finishExam(resumed,paper,[q,q2],now+21*60000);assert.equal(result.correct,1);assert.equal(result.durationMs,20*60000);assert.equal(resumed.records.find(r=>r.questionId===q2.id).selected,null);P.finishExam(resumed,paper,[q,q2],now+22*60000);assert.equal(resumed.records.length,2);assert.equal(resumed.examHistory.length,1);assert.equal(P.summary(resumed).elapsedMs,0);
});
test('corrupt v2 payload is backed up before replacement; backup failure never overwrites it',()=>{
 const db=memory();db.setItem(P.KEY,'{broken');const s=P.load(db);assert.ok(s.loadWarning);P.save(s,db);assert.ok([...db.m.values()].includes('{broken'));assert.equal(P.load(db).schema,2);
 const denied={getItem:()=>'{broken',setItem:()=>{throw Error('full');}};assert.throws(()=>P.save(P.load(denied),denied));
});
test('summary isolates real attempts and separates assistance',()=>{
 const s=P.empty();s.legacy.attempts=100;P.submit(s,q,draft('old',0),{now:now-8*86400000});P.submit(s,q,draft('new',0,true),{now});P.submit(s,q,draft('wrong',1),{now});const a=P.summary(s,{since:'2026-12-01'});assert.equal(a.total,2);assert.equal(a.accuracy,50);assert.equal(a.independent,1);assert.equal(a.independentAccuracy,0);
});
test('malformed optional containers cannot break a valid state on reload',()=>{const db=memory();db.setItem(P.KEY,JSON.stringify({schema:2,records:[null,{}],mistakes:{x:null},drafts:{x:null},settings:{dailyMinutes:999},plans:null,examHistory:[null]}));const s=P.load(db);assert.equal(s.records.length,0);assert.deepEqual(s.plans,{});assert.equal(s.settings.dailyMinutes,20);});
test('malformed nested plans and lesson stages recover without blocking the home page',()=>{
 const s=P.normalize({schema:2,plans:{'2026-12-01':{},'2026-12-02':[null,{kind:'unknown',id:'x'},{kind:'lesson',id:'sets-operations'},{kind:'lesson',id:'sets-operations',key:'wrong'}]},lessonProgress:{x:'broken',y:{stage:'worked',steps:'2'}},deferred:{x:{},y:'2026-12-04'}});
 assert.equal(s.plans['2026-12-01'],undefined);assert.deepEqual(s.plans['2026-12-02'],[{kind:'lesson',id:'sets-operations',key:'lesson:sets-operations'}]);assert.deepEqual(s.lessonProgress.x,{stage:'concept',steps:0});assert.equal(s.lessonProgress.y.steps,2);assert.deepEqual(s.deferred,{y:'2026-12-04'});
});

const planCatalog={units:['a','b','c','d'].map(id=>({id,volumeId:'main',kind:'lecture'})),lessons:[{id:'lesson'}],questions:[q]};
test('deferred reading is completed once and does not consume following days',()=>{
 const db=memory(),s=P.empty();
 assert.deepEqual(P.planTasks(s,planCatalog,'2026-12-03').tasks.map(t=>t.id),['a','b']);
 s.deferred['book:a']='2026-12-04';
 assert.equal(P.planTasks(s,planCatalog,'2026-12-04').tasks[0].id,'a');
 P.setBookRead(s,'a',true,'2026-12-04');
 assert.equal(s.deferred['book:a'],undefined);
 assert.ok(P.planTasks(s,planCatalog,'2026-12-04').tasks.some(t=>t.id==='a'),'today retains its completed task');
 P.save(s,db);const reloaded=P.load(db);
 assert.deepEqual(P.planTasks(reloaded,planCatalog,'2026-12-05').tasks.map(t=>t.id),['b','c']);
 P.setBookRead(reloaded,'a',false);
 assert.equal(reloaded.deferred['book:a'],undefined);
 assert.equal(P.planTasks(reloaded,planCatalog,'2026-12-06').tasks[0].id,'a');
});
test('old completed deferrals and stale cached plans are repaired without losing today completion or due mistakes',()=>{
 const s=P.empty();s.settings.dailyMinutes=30;
 s.book.completed.a={day:'2026-12-03'};s.book.completed.b={day:'2026-12-04'};
 s.completed.lesson={day:'2026-12-03'};
 s.deferred={'book:a':'2026-12-03','lesson:lesson':'2026-12-03',['question:'+q.id]:'2026-12-04'};
 s.plans['2026-12-04']=[{kind:'book',id:'a',key:'book:a'},{kind:'book',id:'b',key:'book:b'}];
 const plan=P.planTasks(P.normalize(s),planCatalog,'2026-12-04');
 assert.equal(plan.changed,true);assert.deepEqual(plan.tasks.map(t=>t.id),['b',q.id,'c']);
 const repaired=P.normalize(s);P.planTasks(repaired,planCatalog,'2026-12-04');
 assert.deepEqual(repaired.deferred,{['question:'+q.id]:'2026-12-04'});
 assert.equal(repaired.book.completed.a.day,'2026-12-03');
 assert.equal(P.planTasks(repaired,planCatalog,'2026-12-04').changed,false);
});
test('existing daily plans stay stable after changing daily minutes',()=>{
 const s=P.empty();const before=P.planTasks(s,planCatalog,'2026-12-03').tasks;
 s.settings.dailyMinutes=30;
 assert.deepEqual(P.planTasks(s,planCatalog,'2026-12-03').tasks,before);
 assert.equal(P.planTasks(s,planCatalog,'2026-12-04').tasks.length,3);
});

test('reopening an old answer counts as recent assistance and survives reload',()=>{
 const s=P.empty();P.submit(s,q,draft('wrong',1),{now});s.answerSeenAt[q.id]=now+2*86400000;const restored=P.normalize(s);
 const r=P.submit(restored,q,draft('after-view',0),{now:now+2*86400000+60000});assert.equal(r.hintUsed,true);assert.equal(restored.mistakes[q.id].streak,0);
});
