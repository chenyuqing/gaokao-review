const test=require('node:test'),assert=require('node:assert/strict');
const M=require('../model.js'),words=require('../data/words.json');
const t=new Date(2026,11,4,10,0).getTime();
function rate(s,result,now=t){s.session.revealed=true;assert.equal(M.grade(s,result,now),true);}
test('today starts at zero and next-day new-word plan respects the local calendar',()=>{
 const s=M.fresh();assert.equal(M.today(s,t).learned,0);M.start(s,words,'learn',t);const id=s.session.ids[0];rate(s,'known');
 assert.equal(M.today(s,t).learned,1);assert.equal(M.today(s,M.addDays(t,1)).learned,0);s.session=null;
 assert.equal(M.queue(s,words,'learn',t).length,19);assert.ok(!M.queue(s,words,'learn',t).includes(id));
});
test('a word must be revealed before a rating, and duplicate clicks never duplicate progress',()=>{
 const s=M.fresh();M.start(s,words,'learn',t);assert.equal(M.grade(s,'known',t),false);rate(s,'known');
 assert.equal(M.grade(s,'again',t),false);assert.equal(s.events.length,1);assert.equal(M.next(s),true);assert.equal(M.next(s),false);
});
test('again becomes due in ten minutes; recall intervals advance and hard regresses',()=>{
 const s=M.fresh();M.start(s,words,'learn',t);const id=s.session.ids[0];rate(s,'again');s.session=null;
 assert.equal(M.due(s,words,t+599999).length,0);assert.equal(M.due(s,words,t+600000)[0].id,id);
 let now=t+600000;
 for(const days of [1,3,7,15]){M.start(s,words,'review',now);rate(s,'known',now);assert.equal(s.records[id].due,M.addDays(now,days));now=s.records[id].due;s.session=null;}
 assert.equal(M.mastery(s.records[id]),true);M.start(s,words,'review',now);rate(s,'hard',now);assert.equal(s.records[id].stage,3);assert.equal(s.records[id].due,M.addDays(now,1));assert.equal(M.mastery(s.records[id]),false);
});
test('refresh preserves both an answered card and an unfinished card without double scoring',()=>{
 const s=M.fresh();M.start(s,words,'learn',t);rate(s,'known');const restored=M.validate(JSON.parse(JSON.stringify(s)),words);
 assert.equal(restored.session.feedback.result,'known');assert.equal(M.grade(restored,'known',t),false);M.next(restored);
 const later=M.validate(restored,words);assert.equal(later.session.index,1);assert.equal(later.session.feedback,null);assert.equal(later.session.revealed,false);
});
test('practice tracks errors separately, never counts as learning or postpones review',()=>{
 const s=M.fresh();M.start(s,words,'learn',t);rate(s,'known');const id=s.session.ids[0],due=s.records[id].due;s.session=null;
 M.start(s,words,'spell',t);assert.equal(s.session.ids[0],id);M.grade(s,false,t);assert.equal(s.records[id].quizPending,true);assert.equal(s.records[id].due,due);assert.equal(M.today(s,t).learned,1);assert.equal(M.today(s,t).practices,1);
});
test('import merges newer per-word records and deduplicates events, preserving local plan and session',()=>{
 const a=M.fresh();M.start(a,words,'learn',t);rate(a,'known');a.settings.goal=30;
 const b=M.validate(a,words),id=a.session.ids[0];b.records[id].starred=true;b.records[id].updated=t+100;b.settings.goal=50;b.session=null;
 const merged=M.merge(a,b,words);assert.equal(merged.settings.goal,30);assert.equal(merged.records[id].starred,true);assert.equal(merged.events.length,1);assert.equal(merged.session.id,a.session.id);
 assert.deepEqual(M.merge(merged,b,words),merged);
});
test('foreign, oversized, malformed and unknown-word imports are rejected',()=>{
 assert.throws(()=>M.validate({app:'other',version:1},words));
 const s=M.fresh();s.records.bad=M.record();assert.throws(()=>M.validate(s,words));
 const bad=M.fresh();bad.records[words[0].id]={...M.record(),due:Infinity};assert.throws(()=>M.validate(bad,words));
});
test('spelling handles case, apostrophes and whitespace without accepting missing letters',()=>{
 assert.equal(M.normalizeAnswer('  Actually  '),'actually');assert.equal(M.normalizeAnswer(' don’t '),"don't");assert.notEqual(M.normalizeAnswer('actualy'),'actually');
});
test('submitted spelling survives reload and merge without allowing a second score',()=>{
 for(const [answer,correct] of [['ability',true],['abiliti',false]]){
  const s=M.fresh();M.start(s,words,'spell',t);assert.equal(M.grade(s,correct,t,answer),true);
  let restored=M.validate(JSON.parse(JSON.stringify(s)),words);
  assert.equal(restored.session.feedback.answer,answer);assert.equal(restored.session.feedback.result,correct);
  assert.equal(M.grade(restored,!correct,t+1,'changed'),false);
  restored=M.merge(restored,s,words);assert.equal(restored.session.feedback.answer,answer);assert.equal(restored.events.length,1);
  M.next(restored);assert.equal(M.validate(restored,words).session.feedback,null);
 }
});
test('legacy spelling results remain completed without inventing a submitted answer',()=>{
 const s=M.fresh();M.start(s,words,'spell',t);M.grade(s,false,t);
 const restored=M.validate(JSON.parse(JSON.stringify(s)),words);
 assert.equal(restored.session.feedback.result,false);assert.equal(restored.session.feedback.answer,undefined);
 assert.equal(M.grade(restored,true,t),false);assert.equal(M.next(restored),true);assert.equal(restored.session.feedback,null);
});
test('all listen prompts have four distinct options and exactly one correct word',()=>{
 for(let i=0;i<words.length;i++){const opts=M.options(words[i],words,i);assert.equal(opts.length,4);assert.equal(new Set(opts.map(w=>w.meaning)).size,4);assert.equal(opts.filter(w=>w.id===words[i].id).length,1);}
});
test('all words have stable distinct ids, meaningful entries and bundled pronunciation',()=>{
 const fs=require('node:fs'),path=require('node:path');assert.equal(words.length,3677);assert.equal(new Set(words.map(w=>w.id)).size,3677);
 for(const w of words){assert.ok(w.word&&w.meaning);assert.ok(fs.statSync(path.join(__dirname,'../assets/audio',w.id+'.m4a')).size>1000);}
});
