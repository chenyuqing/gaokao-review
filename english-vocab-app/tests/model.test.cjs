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
 assert.equal(s.records[id].stage,4);assert.equal(M.mastery(s.records[id]),false);M.start(s,words,'review',now);rate(s,'hard',now);assert.equal(s.records[id].stage,3);assert.equal(s.records[id].due,M.addDays(now,1));assert.equal(M.mastery(s.records[id]),false);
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

function practice(s,mode,result,at,hint=false){s.session=null;M.start(s,[words[0]],mode,at);s.session.hintUsed=hint;M.grade(s,result,at,mode==='spell'?'abilty':undefined);return M.get(s,words[0].id);}
test('listening success cannot erase a spelling failure, even after reload',()=>{
 const s=M.fresh(),id=words[0].id;s.records[id]={...M.record(),seen:4,stage:4,due:t+15*M.DAY};
 practice(s,'spell',false,t);practice(s,'listen',true,t+1000);
 assert.equal(M.mastery(s.records[id]),false);assert.equal(M.skill(s.records[id],'spell').pending,true);assert.equal(M.weak(s.records[id]),true);
 const copy=M.validate(JSON.parse(JSON.stringify(s)),words);assert.equal(M.skill(copy.records[id],'spell').pending,true);
 assert.deepEqual(M.queue(copy,words,'spell',t+600001,'due'),[id]);assert.equal(M.queue(copy,words,'listen',t+600001,'weak').length,0);
 assert.equal(copy.records[id].due,t+15*M.DAY);
});
test('instant correction retains weakness; only a delayed same-skill answer resolves it',()=>{
 const s=M.fresh(),id=words[0].id;practice(s,'spell',false,t);practice(s,'spell',true,t+1000);
 assert.equal(M.skill(s.records[id],'spell').pending,true);assert.equal(M.skill(s.records[id],'spell').streak,0);
 practice(s,'listen',true,t+M.DAY);assert.equal(M.skill(s.records[id],'spell').pending,true);
 practice(s,'spell',true,t+2*M.DAY+1000);assert.equal(M.skill(s.records[id],'spell').pending,false);assert.equal(M.skill(s.records[id],'spell').streak,1);
});
test('two delayed checks are required in each mode, with hints resetting only that mode',()=>{
 const s=M.fresh(),id=words[0].id;s.records[id]={...M.record(),seen:1};
 for(const [mode,offset] of [['listen',0],['spell',5]])for(const d of [0,1,4])practice(s,mode,true,t+(d+offset)*M.DAY);
 assert.equal(M.mastery(s.records[id]),true);
 practice(s,'spell',true,t+12*M.DAY,true);assert.equal(M.mastery(s.records[id]),false);assert.equal(M.skill(s.records[id],'spell').streak,0);assert.equal(M.skill(s.records[id],'listen').streak,2);
});
test('legacy evidence is preserved and a later listening result cannot hide a historical spelling error',()=>{
 const s=M.fresh(),id=words[0].id;practice(s,'spell',false,t);practice(s,'listen',true,t+1000);
 delete s.skillsVersion;for(const e of s.events){delete e.evidenceVersion;delete e.hintUsed;}
 s.records[id].quizPending=false;s.records[id].note='original note';
 const restored=M.validate(s,words);assert.equal(restored.records[id].note,'original note');assert.equal(restored.events.length,2);assert.equal(M.skill(restored.records[id],'spell').pending,true);assert.equal(M.skill(restored.records[id],'listen').streak,0);
 assert.deepEqual(M.validate(restored,words),restored);
});
test('merging rebuilds each ability from all events instead of trusting the newer aggregate flag',()=>{
 const a=M.fresh(),b=M.fresh(),id=words[0].id;practice(a,'spell',false,t);practice(b,'listen',true,t+2000);
 const merged=M.merge(a,b,words);assert.equal(M.skill(merged.records[id],'spell').pending,true);assert.equal(M.skill(merged.records[id],'listen').attempts,1);assert.equal(merged.events.length,2);
 assert.deepEqual(M.merge(merged,b,words),merged);
});
test('unknown legacy quiz flags remain pending and exercise hints survive resumed sessions',()=>{
 const s=M.fresh(),id=words[0].id;delete s.skillsVersion;s.records[id]={...M.record(),quizPending:true};
 let copy=M.validate(s,words);assert.equal(M.skill(copy.records[id],'spell').pending,true);assert.equal(M.skill(copy.records[id],'listen').pending,true);
 M.start(copy,[words[0]],'spell',t);copy.session.hintUsed=true;copy=M.validate(copy,words);assert.equal(copy.session.hintUsed,true);
 M.grade(copy,true,t+M.DAY,'ability');assert.equal(M.skill(copy.records[id],'spell').pending,true);
});

test('recent card/answer exposure survives reload and cannot be bypassed by starting a new practice',()=>{
 const s=M.fresh(),id=words[0].id;practice(s,'spell',false,t);M.expose(s,id,['spell'],t+M.DAY-1000);
 const copy=M.validate(s,words);practice(copy,'spell',true,t+M.DAY);assert.equal(M.skill(copy.records[id],'spell').streak,0);assert.equal(M.skill(copy.records[id],'spell').pending,true);
 practice(copy,'listen',true,t+2*M.DAY);practice(copy,'spell',true,t+2*M.DAY+1000);assert.equal(M.skill(copy.records[id],'spell').streak,0);
});

test('clicking spelling switches from unfinished listening and resumes each mode independently',()=>{
 const s=M.fresh();const listen=M.start(s,words,'listen',t);M.grade(s,true,t);M.next(s);
 const spell=M.start(s,words,'spell',t+1);assert.equal(spell.mode,'spell');assert.notEqual(spell.id,listen.id);assert.equal(spell.index,0);
 assert.equal(s.pausedSessions.listen.id,listen.id);assert.equal(s.pausedSessions.listen.index,1);
 M.grade(s,false,t+2,'abiliti');const count=s.events.length;
 const restored=M.validate(JSON.parse(JSON.stringify(s)),words);M.start(restored,words,'listen',t+3);
 assert.equal(restored.session.id,listen.id);assert.equal(restored.session.index,1);assert.equal(restored.session.feedback,null);
 M.start(restored,words,'spell',t+4);assert.equal(restored.session.id,spell.id);assert.equal(restored.session.feedback.answer,'abiliti');assert.equal(M.grade(restored,true,t+5),false);assert.equal(restored.events.length,count);
});
test('legacy single listening session survives switching without changing settings, records or events',()=>{
 const old=M.fresh();delete old.pausedSessions;M.start(old,words,'listen',t);M.grade(old,false,t);const before=JSON.stringify({settings:old.settings,records:old.records,events:old.events});
 const s=M.validate(old,words);M.start(s,words,'spell',t+1);assert.equal(s.session.mode,'spell');assert.equal(s.pausedSessions.listen.feedback.result,false);
 assert.equal(JSON.stringify({settings:s.settings,records:s.records,events:s.events}),before);M.start(s,words,'listen',t+2);assert.equal(s.session.feedback.result,false);
});
test('partial spelling letters and hints survive pause, reload, merge and return',()=>{
 const s=M.fresh();M.start(s,words,'spell',t);s.session.letters=['a','b','','l'];s.session.hintUsed=true;const id=s.session.id;
 M.start(s,words,'listen',t+1);let restored=M.validate(JSON.parse(JSON.stringify(s)),words);restored=M.merge(restored,M.fresh(),words);
 M.start(restored,words,'spell',t+2);assert.equal(restored.session.id,id);assert.deepEqual(restored.session.letters,['a','b','','l']);assert.equal(restored.session.hintUsed,true);
 M.grade(restored,true,t+3,'ability');M.next(restored);assert.deepEqual(restored.session.letters,[]);assert.equal(restored.session.hintUsed,false);
});
test('ending one mode leaves the other paused modes available and empty queues do not switch',()=>{
 const s=M.fresh();M.start(s,words,'listen',t);const id=s.session.id;M.start(s,words,'spell',t+1);s.session=null;
 assert.equal(M.sessions(s).length,1);M.start(s,words,'listen',t+2);assert.equal(s.session.id,id);
 assert.equal(M.start(s,words,'review',t),null);assert.equal(s.session.id,id);assert.throws(()=>M.start(s,words,'invalid',t));
});
test('paused sessions validate by mode, active mode wins duplicate data, and malformed drafts are sanitized',()=>{
 const s=M.fresh();M.start(s,words,'spell',t);s.session.letters=['a','<script>',null,''];s.pausedSessions.listen={...s.session};s.pausedSessions.spell={...s.session,id:'stale'};
 const restored=M.validate(s,words);assert.deepEqual(restored.session.letters,['a','','','']);assert.equal(M.sessions(restored).length,1);assert.deepEqual(restored.pausedSessions,{});assert.deepEqual(M.validate(restored,words),restored);
});
test('ordinary, starred, weak and due practice do not resume a different scope',()=>{
 const s=M.fresh(),all=M.start(s,words,'spell',t);all.letters=['a','b'];
 const star=words[12].id;s.records[star]={...M.record(),starred:true};
 const starred=M.start(s,words,'spell',t+1,'starred');assert.deepEqual(starred.ids,[star]);assert.notEqual(starred.id,all.id);
 M.grade(s,false,t+2,'x');const weak=M.start(s,words,'spell',t+3,'weak');assert.deepEqual(weak.ids,[star]);
 const due=M.start(s,words,'spell',t+600003,'due');assert.deepEqual(due.ids,[star]);assert.notEqual(due.id,weak.id);
 const restored=M.validate(JSON.parse(JSON.stringify(s)),words);assert.equal(M.sessions(restored).length,4);
 M.start(restored,words,'spell',t+600004);assert.equal(restored.session.id,all.id);assert.deepEqual(restored.session.letters,['a','b']);
 M.start(restored,words,'spell',t+600005,'starred');assert.equal(restored.session.id,starred.id);assert.equal(restored.session.feedback.result,false);
 assert.deepEqual(M.validate(restored,words),restored);
});
test('empty scoped queue preserves the active practice and rejects unknown scope',()=>{
 const s=M.fresh(),q=M.start(s,words,'spell',t);
 assert.equal(M.start(s,words,'spell',t,'starred'),null);assert.equal(s.session.id,q.id);
 assert.equal(M.start(s,words,'spell',t,'due'),null);assert.equal(s.session.id,q.id);
 assert.throws(()=>M.start(s,words,'spell',t,'unknown'));
});

test('weak word collection includes card lapses and listening errors without changing skill-specific repair',()=>{
 const s=M.fresh(),[card,listen,spell]=words;
 M.start(s,[card],'learn',t);rate(s,'again');s.session=null;
 M.start(s,[listen],'listen',t+1);M.grade(s,false,t+1);s.session=null;
 M.start(s,[spell],'spell',t+2);M.grade(s,false,t+2,'x');s.session=null;
 assert.deepEqual(new Set(M.queue(s,words,'spell',t+3,'weakWords')),new Set([card.id,listen.id,spell.id]));
 assert.deepEqual(M.queue(s,words,'spell',t+3,'weak'),[spell.id]);
 assert.deepEqual(M.queue(s,words,'listen',t+3,'weak'),[listen.id]);
});

test('starred practice includes unstudied words even when other favorites have been studied or practiced',()=>{
 const s=M.fresh(),[studied,practiced,newWord]=words;
 s.records[studied.id]={...M.record(),seen:1,starred:true};
 s.records[newWord.id]={...M.record(),starred:true};
 M.start(s,[practiced],'spell',t);M.grade(s,true,t,practiced.word);s.records[practiced.id].starred=true;s.session=null;
 assert.deepEqual(new Set(M.queue(s,words,'spell',t+1,'starred')),new Set([studied.id,practiced.id,newWord.id]));
 assert.ok(M.queue(s,words,'spell',t+1,'starred').indexOf(newWord.id)<M.queue(s,words,'spell',t+1,'starred').indexOf(practiced.id));
});

test('weak collection draft survives reload and merge independently of legacy skill repair sessions',()=>{
 const s=M.fresh(),w=words[0];M.start(s,[w],'spell',t);M.grade(s,false,t,'x');s.session=null;
 const old=M.start(s,words,'spell',t+1,'weak');old.letters=['a'];
 const collection=M.start(s,words,'spell',t+2,'weakWords');collection.letters=['a','b'];
 const restored=M.merge(M.validate(JSON.parse(JSON.stringify(s)),words),M.fresh(),words);
 assert.equal(restored.session.id,collection.id);assert.deepEqual(restored.session.letters,['a','b']);
 M.start(restored,words,'spell',t+3,'weak');assert.equal(restored.session.id,old.id);assert.deepEqual(restored.session.letters,['a']);
 M.start(restored,words,'spell',t+4,'weakWords');assert.equal(restored.session.id,collection.id);assert.deepEqual(restored.session.letters,['a','b']);
});
