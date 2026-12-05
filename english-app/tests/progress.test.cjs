const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');
const C=require('../content.js'),P=require('../progress.js');const q=C.questions[0];
const storage=()=>{const m=new Map();return{getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v),m};};
test('new learners have no invented accuracy, records or mastered words',()=>{const s=P.empty();assert.equal(s.settings.target,150);assert.equal(P.normalize({schema:1,settings:{}},C).settings.target,150);assert.equal(P.stats(s).accuracy,null);assert.equal(P.stats(s).total,0);assert.equal(P.mistakes(s,C).length,0);assert.equal(P.mastery(s,q.id).mastered,false);});
test('same-day correction stays pending; two delayed independent retries complete review',()=>{
 const s=P.empty(),t=Date.parse('2026-12-04T12:00:00+08:00');
 const answer=(correct,at)=>{const d=P.draft(s,q.id,true);d.selected=correct?q.answer:(q.answer+1)%4;return P.submit(s,q,d,at);};
 const first=answer(false,t);assert.equal(P.submit(s,q,{id:first.id},t),first);assert.equal(s.records.length,1);
 answer(true,t+60000);answer(true,t+120000);assert.equal(P.mastery(s,q.id).streak,0);assert.equal(P.mistakes(s,C).length,1);
 answer(true,t+120000+P.DAY);assert.equal(P.mastery(s,q.id).streak,1);assert.equal(P.mistakes(s,C).length,1);
 answer(true,t+120000+4*P.DAY);assert.equal(P.mastery(s,q.id).mastered,true);assert.equal(P.mistakes(s,C).length,0);
});
test('unfinished selections and writing drafts survive reload in isolated English storage',()=>{const db=storage(),s=P.empty();s.settings.target=120;P.draft(s,q.id).selected=2;s.writing.festival='Dear Tom,\nThis is my draft.';P.save(s,db);const copy=P.load(C,db);assert.equal(copy.drafts[q.id].selected,2);assert.equal(copy.settings.target,120);assert.equal(copy.writing.festival,s.writing.festival);assert.equal(db.m.has('gaokao-math-progress-v2'),false);});
test('import recalculates correctness and rejects unknown, duplicate and invalid answers',()=>{const s=P.empty(),at='2026-12-03T12:00:00Z';s.records=[{id:'a',qid:q.id,selected:(q.answer+1)%4,correct:true,at},{id:'a',qid:q.id,selected:q.answer,at},{id:'b',qid:'unknown',selected:0,at},{id:'c',qid:q.id,selected:77,at}];const n=P.normalize(s,C);assert.equal(n.records.length,1);assert.equal(n.records[0].correct,false);assert.equal(n.records[0].skill,'vocabulary');});
test('corrupt storage is retained in a recovery copy before new progress is saved',()=>{const db=storage();db.setItem(P.KEY,'broken');const s=P.load(C,db);assert.equal(s.recovery,'broken');P.save(s,db);assert.ok([...db.m].some(([k,v])=>k.startsWith(P.KEY+'-recovery-')&&v==='broken'));assert.equal(JSON.parse(db.getItem(P.KEY)).schema,1);});
test('daily plans remain stable and respond to duration changes on the next day',()=>{const s=P.empty();s.settings.dailyMinutes=15;const today=P.plan(s,C,'2026-12-03');assert.equal(today.length,2);s.settings.dailyMinutes=60;assert.deepEqual(P.plan(s,C,'2026-12-03'),today);assert.equal(P.plan(s,C,'2026-12-04').length,4);});
test('completion counts only this day and future reading plans move past completed passages',()=>{const s=P.empty(),task=P.plan(s,C,'2026-12-03').find(t=>t.kind==='reading');for(const id of task.qids){const question=C.questions.find(q=>q.id===id);const d=P.draft(s,id);d.selected=question.answer;if(question.evidence)d.evidenceSelected=question.evidence.sets[0];P.submit(s,question,d,'2026-12-03T12:00:00Z');}assert.equal(P.taskDone(s,task,'2026-12-03'),true);assert.equal(P.taskDone(s,task,'2026-12-04'),false);assert.notEqual(P.plan(s,C,'2026-12-04').find(t=>t.kind==='reading').unit,task.unit);});
test('range analysis uses actual attempts within the selected time interval',()=>{const s=P.empty();for(const [at,correct] of [['2026-12-01T12:00:00Z',true],['2026-12-03T12:00:00Z',false]]){const d=P.draft(s,q.id,true);d.selected=correct?q.answer:(q.answer+1)%4;P.submit(s,q,d,at);}const recent=P.stats(s,{since:'2026-12-03',until:'2026-12-03'});assert.equal(recent.total,1);assert.equal(recent.accuracy,0);assert.equal(P.stats(s).accuracy,50);});
test('writing checks count English words without pretending to grade content',()=>{assert.equal(P.wordCount("I'm learning step-by-step. 中文不计。"),3);const r=P.writingReview('Dear Tom, hello.',C.writing[0]);assert.equal(r.words,3);assert.equal(r.checks[0].ok,false);assert.equal('score'in r,false);});
test('question bank and module references are complete and options have one answer',()=>{assert.equal(C.questions.length,68);assert.equal(new Set(C.questions.map(q=>q.id)).size,68);for(const q of C.questions){assert.ok(C.skills.some(s=>s.id===q.skill));assert.equal(new Set(q.options).size,4);assert.ok(Number.isInteger(q.answer)&&q.answer>=0&&q.answer<4);assert.ok(q.explanation.length>20);}for(const item of [...C.grammar,...C.readings,...C.listening,C.cloze])for(const id of item.qids)assert.ok(C.questions.some(q=>q.id===id));});
test('all vocabulary and listening audio plus reading illustrations are bundled',()=>{for(const file of [...C.vocabulary.map(x=>x.audio),...C.listening.map(x=>x.audio),...C.readings.map(x=>x.image)])assert.ok(fs.statSync(path.join(__dirname,'..',file)).size>100,file);});

test('imported plans reject unknown units, impossible dates and mismatched question groups',()=>{
 const raw=P.empty();raw.plans['2026-12-03']=[{kind:'reading',unit:'missing',qids:C.readings[0].qids},{kind:'reading',unit:C.readings[0].id,qids:C.readings[1].qids},{kind:'reading',unit:C.readings[0].id,qids:C.readings[0].qids}];
 raw.plans['2026-02-31']=raw.plans['2026-12-03'];
 const imported=P.normalize(raw,C);
 assert.equal(imported.plans['2026-12-03'].length,1);assert.equal(imported.plans['2026-12-03'][0].unit,C.readings[0].id);assert.equal(imported.plans['2026-02-31'],undefined);
});

function answerAt(s,question,at,correct=true){const d=P.draft(s,question.id,true);d.selected=correct?question.answer:(question.answer+1)%4;if(question.evidence)d.evidenceSelected=question.evidence.sets[0];return P.submit(s,question,d,at);}
test('midnight alone and recent answer/transcript exposure do not certify independence',()=>{
 const t=Date.parse('2026-12-04T23:59:00+08:00'),s=P.empty();answerAt(s,q,t);answerAt(s,q,t+120000);
 assert.equal(P.mastery(s,q.id).streak,0);P.exposure(s,q.id,t+P.DAY-1000);
 assert.equal(answerAt(s,q,t+P.DAY+120000).hintUsed,true);assert.equal(P.mastery(s,q.id).streak,0);
 const restored=P.normalize(JSON.parse(JSON.stringify(s)),C);assert.equal(restored.exposures[q.id],t+P.DAY-1000);
 answerAt(restored,q,t+3*P.DAY);assert.equal(P.mastery(restored,q.id).streak,1);
});
test('listening transcript taints its whole question group, not reading material',()=>{
 const s=P.empty(),t=Date.parse('2026-12-04T12:00:00Z');P.exposure(s,C.listening[0].qids,t);
 for(const id of C.listening[0].qids){const item=C.questions.find(x=>x.id===id);assert.equal(answerAt(s,item,t+1000).hintUsed,true);}
 const reading=C.questions.find(x=>x.skill==='reading');assert.equal(answerAt(s,reading,t+1000).hintUsed,false);
});
test('old records and notes survive without invented independent successes',()=>{
 const s=P.empty(),t=Date.parse('2026-11-20T00:00:00Z');s.writing.festival='My original draft.';
 s.records=[0,1,2].map((n)=>({id:'old-'+n,qid:q.id,selected:n===0?(q.answer+1)%4:q.answer,at:new Date(t+n*P.DAY).toISOString()}));
 const migrated=P.normalize(s,C);assert.equal(migrated.records.length,3);assert.equal(migrated.writing.festival,s.writing.festival);assert.equal(P.mastery(migrated,q.id).mastered,false);assert.equal(P.mistakes(migrated,C).length,1);
 assert.equal(P.mastery(P.normalize(migrated,C),q.id).streak,0);
});
test('assisted unfinished drafts and due times survive refresh; same-day retries cannot postpone review',()=>{
 const s=P.empty(),t=Date.parse('2026-12-04T00:00:00Z');answerAt(s,q,t);const due=P.mastery(s,q.id).due;
 answerAt(s,q,t+3600000);assert.equal(P.mastery(s,q.id).due,due);
 const d=P.draft(s,q.id,true);P.exposure(s,q.id,t+P.DAY);d.selected=q.answer;
 const copy=P.normalize(s,C);assert.equal(P.submit(copy,q,copy.drafts[q.id],t+3*P.DAY).hintUsed,true);
});

test('reading requires evidence; wrong evidence keeps answer score but enters review',()=>{
 const s=P.empty(),q=C.questions.find(q=>q.id==='reading-green-2'),d=P.draft(s,q.id);d.selected=q.answer;
 assert.throws(()=>P.submit(s,q,d),/原文段落/);assert.equal(s.records.length,0);
 d.evidenceSelected=[1];const r=P.submit(s,q,d);assert.equal(r.correct,true);assert.equal(r.evidenceCorrect,false);assert.equal(P.stats(s).accuracy,100);assert.equal(P.mastery(s,q.id).correct,false);assert.equal(P.mistakes(s,C)[0].id,q.id);
 assert.equal(P.submit(s,q,d),r);assert.equal(s.records.length,1);
});
test('reading evidence persists through answer changes, save, reload and import revalidation',()=>{
 const db=storage(),s=P.empty(),q=C.questions.find(q=>q.id==='reading-green-1'),d=P.draft(s,q.id);d.evidenceSelected=[4,3];d.selected=2;P.save(s,db);
 const copy=P.load(C,db),again=P.draft(copy,q.id);assert.deepEqual(again.evidenceSelected,[3,4]);again.selected=q.answer;
 const r=P.submit(copy,q,again);assert.equal(r.evidenceCorrect,true);r.evidenceSelected=[1];r.evidenceCorrect=true;
 assert.equal(P.normalize(copy,C).records[0].evidenceCorrect,false);
});
test('main idea accepts either direct supporting paragraph, rejects selecting everything',()=>{
 const q=C.questions.find(q=>q.id==='reading-green-1');
 for(const [selection,correct] of [[[3],true],[[4],true],[[3,4],true],[[1,2,3,4],false],[[2],false]]){const s=P.empty(),d=P.draft(s,q.id);d.selected=q.answer;d.evidenceSelected=selection;assert.equal(P.submit(s,q,d).evidenceCorrect,correct);}
 for(const q of C.questions.filter(q=>q.skill==='reading')){assert.equal(q.distractors.length,4);for(const set of q.evidence.sets)for(const n of set)assert.ok(n>=1&&n<=C.readings.find(r=>r.id===q.unit).paragraphs.length);q.distractors.forEach((why,i)=>{if(i!==q.answer)assert.ok(why.length>5);});}
});
test('legacy reading success is preserved but cannot certify evidence or delayed mastery',()=>{
 const q=C.questions.find(q=>q.skill==='reading'),t=Date.parse('2026-12-01T00:00:00Z'),s=P.empty();
 s.records=[0,1,2].map(n=>({id:'legacy-reading-'+n,qid:q.id,selected:q.answer,at:new Date(t+n*P.DAY).toISOString(),ruleVersion:2,hintUsed:false}));
 const copy=P.normalize(s,C);assert.equal(copy.records.length,3);assert.ok(copy.records.every(r=>r.correct));assert.equal(P.stats(copy).accuracy,100);assert.equal(P.mastery(copy,q.id).mastered,false);assert.equal(P.mastery(copy,q.id).evidencePending,true);
 answerAt(copy,q,t+3*P.DAY);assert.equal(P.mastery(copy,q.id).streak,1);answerAt(copy,q,t+6*P.DAY);assert.equal(P.mastery(copy,q.id).mastered,true);
});
test('wrong reading evidence resets delayed success, recent help still disqualifies it',()=>{
 const s=P.empty(),q=C.questions.find(q=>q.id==='reading-green-2'),t=Date.parse('2026-12-01T00:00:00Z');answerAt(s,q,t);answerAt(s,q,t+P.DAY);assert.equal(P.mastery(s,q.id).streak,1);
 const d=P.draft(s,q.id,true);d.selected=q.answer;d.evidenceSelected=[3];P.submit(s,q,d,t+4*P.DAY);assert.equal(P.mastery(s,q.id).streak,0);
 P.exposure(s,q.id,t+5*P.DAY);const assisted=answerAt(s,q,t+5*P.DAY+1000);assert.equal(assisted.evidenceCorrect,true);assert.equal(assisted.hintUsed,true);assert.equal(P.mastery(s,q.id).mastered,false);
});
test('review queue respects the selected skill and starts from the clicked question',()=>{
 const s=P.empty(),now=Date.parse('2026-12-04T12:00:00+08:00');
 const grammar=C.questions.filter(q=>q.skill==='grammar').slice(0,2),listening=C.questions.find(q=>q.skill==='listening');
 for(const item of [...grammar,listening]){const d=P.draft(s,item.id);d.selected=(item.answer+1)%4;P.submit(s,item,d,now-P.DAY);}
 assert.deepEqual(P.reviewQueue(s,C,grammar[1].id,'grammar',now),[grammar[1].id,grammar[0].id]);
 assert.deepEqual(P.reviewQueue(s,C,listening.id,'listening',now),[listening.id]);
 assert.equal(P.reviewQueue(s,C,grammar[0].id,'all',now).length,3);
 assert.deepEqual(P.reviewQueue(s,C,'unknown','all',now),[]);
 const retry=P.draft(s,grammar[0].id);retry.selected=grammar[0].answer;P.submit(s,grammar[0],retry,now);
 assert.deepEqual(P.reviewQueue(s,C,grammar[1].id,'grammar',now),[grammar[1].id]);
});
