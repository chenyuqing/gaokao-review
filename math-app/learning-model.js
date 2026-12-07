/* Local review heuristics. The curve is an estimate, never measured mastery. */
(function(root,factory){const C=typeof module==='object'&&module.exports?require('./learning-content.js'):root.MathLearningContent;const api=factory(C);if(typeof module==='object'&&module.exports)module.exports=api;else root.MathLearning=api;})(typeof globalThis!=='undefined'?globalThis:this,C=>{
'use strict';
const Maps=typeof module==='object'&&module.exports?require('./learning-map-model.js'):globalThis.MathLearningMaps;
const Knowledge=typeof module==='object'&&module.exports?require('./knowledge-content.js'):globalThis.MathKnowledge;
const DAY=86400000, RETENTION=.85;
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{};
const validTime=v=>Number.isFinite(v)&&v>=0&&v<=8640000000000000;
const uid=()=>globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
const validId=v=>typeof v==='string'&&/^[a-zA-Z0-9-]{1,100}$/.test(v)&&!['constructor','prototype','__proto__'].includes(v);
const known=id=>Object.hasOwn(C.byId,id);
const pairKey=(a,b)=>[a,b].sort().join('|');
const prerequisitePairs=new Set(C.nodes.flatMap(n=>n.prerequisites.map(id=>pairKey(n.id,id))));
const relatedById=Object.fromEntries(C.nodes.map(n=>[n.id,[]]));
const relatedPairs=new Set(C.nodes.flatMap(n=>n.related.filter(id=>known(id)&&id!==n.id).map(id=>pairKey(n.id,id))));
for(const key of relatedPairs){if(prerequisitePairs.has(key))continue;const [a,b]=key.split('|');relatedById[a].push(C.byId[b]);relatedById[b].push(C.byId[a]);}
function fresh(){return {schema:1,atlas:Maps.fresh(),knowledge:Knowledge.fresh(),events:[],drafts:{},pausedDrafts:{},questionDrafts:{},notes:{},deferred:{},view:{nodeId:'range',tab:'check',mode:'tree',query:'',chapter:'all'}};}
function normalize(raw){
 if(raw===undefined||raw===null)return fresh();
 if(raw.schema!==1||!Array.isArray(raw.events))throw Error('学习图记录格式不受支持，请保留原备份');
 const s=fresh(),ids=new Set();s.atlas=Maps.normalize(raw.atlas);s.knowledge=Knowledge.normalize(raw.knowledge);
 for(const e of raw.events){
  if(!e||!validId(e.id)||!validId(e.nodeId)||!validTime(e.at)||ids.has(e.id)||!['exposure','answer'].includes(e.type))throw Error('学习图记录存在无效或重复事件');
  ids.add(e.id);
  if(e.type==='exposure'){s.events.push({id:e.id,nodeId:e.nodeId,at:e.at,type:e.type});continue;}
  if(!validId(e.checkId)||!['check','transfer'].includes(e.kind)||typeof e.correct!=='boolean'||typeof e.hint!=='boolean'||!Number.isInteger(e.selected)||e.selected<0||e.selected>3)throw Error('学习图作答记录不完整');
  const question=C.byCheck[e.checkId];if(question&&question.nodeId!==e.nodeId)throw Error('作答与知识点不匹配');
  s.events.push({id:e.id,nodeId:e.nodeId,at:e.at,type:e.type,checkId:e.checkId,kind:e.kind,selected:e.selected,correct:question?e.selected===question.answer:e.correct,hint:e.hint,effort:e.effort==='hard'?'hard':'ok',questionVersion:Number.isInteger(e.questionVersion)?e.questionVersion:1});
 }
 for(const [id,d] of Object.entries(obj(raw.drafts))){if(!known(id)||!d||!validId(d.id)||!Object.hasOwn(C.byCheck,d.checkId)||C.byCheck[d.checkId].nodeId!==id)continue;s.drafts[id]={id:d.id,checkId:d.checkId,selected:Number.isInteger(d.selected)&&d.selected>=0&&d.selected<=3?d.selected:null,hint:d.hint===true,effort:d.effort==='hard'?'hard':'ok'};}
 for(const [id,bank] of Object.entries(obj(raw.pausedDrafts))){
  if(!known(id))continue;
  for(const kind of ['check','transfer']){
   const d=bank?.[kind],q=C.byCheck[d?.checkId];
   if(!d||!validId(d.id)||q?.nodeId!==id||q.kind!==kind||C.byCheck[s.drafts[id]?.checkId]?.kind===kind)continue;
   (s.pausedDrafts[id]??={})[kind]={id:d.id,checkId:d.checkId,selected:Number.isInteger(d.selected)&&d.selected>=0&&d.selected<q.options.length?d.selected:null,hint:d.hint===true,effort:d.effort==='hard'?'hard':'ok'};
  }
 }
 for(const [id,n] of Object.entries(obj(raw.notes)))if(validId(id)&&typeof n==='string')s.notes[id]=n.slice(0,3000);
 for(const [id,d] of Object.entries(obj(raw.questionDrafts))){const q=C.byCheck[id];if(!q||!d||!validId(d.id)||d.checkId!==id||s.drafts[q.nodeId]?.id===d.id)continue;s.questionDrafts[id]={id:d.id,checkId:id,selected:Number.isInteger(d.selected)&&d.selected>=0&&d.selected<q.options.length?d.selected:null,hint:d.hint===true,effort:d.effort==='hard'?'hard':'ok'};}
 for(const [id,t] of Object.entries(obj(raw.deferred)))if(validId(id)&&validTime(t))s.deferred[id]=t;
 const v=obj(raw.view);s.view={nodeId:known(v.nodeId)?v.nodeId:'range',tab:['check','method','transfer','graph'].includes(v.tab)?v.tab:'check',mode:v.mode==='methods'?'methods':['graph','atlas'].includes(v.mode)?'atlas':'tree',query:typeof v.query==='string'?v.query.slice(0,100):'',chapter:typeof v.chapter==='string'?v.chapter:'all'};
 return s;
}
function history(s,id){return s.events.filter(e=>e.nodeId===id).map((e,i)=>({...e,order:i})).sort((a,b)=>a.at-b.at||a.order-b.order);}
function status(s,id,now=Date.now()){
 const r={attempts:0,correct:0,independent:0,delayed:0,transfer:false,stability:1,due:null,last:null,lastExposure:null,lastCorrect:null,lastDelayed:false};
 const transferIds=new Set();
 for(const e of history(s,id)){
  if(e.type==='exposure'){r.lastExposure=Math.max(r.lastExposure??0,e.at);continue;}
  const gap=e.at-Math.max(r.last??0,r.lastExposure??0),delayed=r.last!==null&&gap>=DAY&&!e.hint;
  r.attempts++;if(e.correct)r.correct++;if(e.correct&&!e.hint)r.independent++;
  if(!e.correct){r.stability=Math.max(.25,r.stability*.45);r.due=e.at+10*60000;r.delayed=0;transferIds.clear();}
  else if(e.hint){r.stability=1;r.due=e.at+DAY;r.delayed=0;}
  else if(delayed){r.stability=Math.min(90,Math.max(1,r.stability*(e.effort==='hard'?1.4:2.5)));r.due=e.at+r.stability*DAY;r.delayed++;}
  else if(r.last===null||r.lastCorrect===false||r.due<=e.at){r.stability=1;r.due=e.at+DAY;}
  if(e.correct&&!e.hint&&e.kind==='transfer')transferIds.add(e.checkId);
  r.lastCorrect=e.correct;r.last=e.at;r.lastDelayed=delayed&&e.correct;
 }
 r.transferCount=transferIds.size;r.transferRequired=Math.min(2,C.byId[id].checks.filter(q=>q.kind==='transfer').length);r.transfer=r.transferCount>=r.transferRequired;
 r.retention=r.last===null||r.lastCorrect===false?null:Math.pow(RETENTION,Math.max(0,now-r.last)/(r.stability*DAY));
 r.deferred=s.deferred[id]>now?s.deferred[id]:null;
 r.dueNow=r.due!==null&&r.due<=now&&!r.deferred;
 r.verified=r.lastCorrect===true&&r.delayed>=2&&r.transfer;
 r.label=!r.attempts?'待检验':r.lastCorrect===false?'需要补强':r.dueNow?'到期复习':r.verified?'已延迟验证':r.delayed?'已复测':'已练习';
 return r;
}
function pickQuestion(s,id,kind){
 const choices=C.byId[id]?.checks.filter(q=>q.kind===kind)||[];if(!choices.length)throw Error('训练类型不存在');
 const attempts=history(s,id).filter(e=>e.type==='answer');
 const count=q=>attempts.filter(e=>e.checkId===q.id).length;
 const last=q=>attempts.filter(e=>e.checkId===q.id).at(-1)?.at??-1;
 return [...choices].sort((a,b)=>count(a)-count(b)||last(a)-last(b))[0];
}
function draft(s,id,kind='check',force=false,questionId=''){
 if(!known(id))throw Error('知识点不存在');
 if(!['check','transfer'].includes(kind))throw Error('训练类型不存在');
 const d=s.drafts[id],previousKind=C.byCheck[d?.checkId]?.kind;
 s.questionDrafts??={};
 if(questionId){const q=C.byCheck[questionId];if(q?.nodeId!==id||q.kind!==kind)throw Error('指定训练题不匹配');if(!force&&d?.checkId===questionId)return d;
  s.pausedDrafts??={};const bank=s.pausedDrafts[id]??={};
  if(d&&previousKind!==kind)bank[previousKind]=d;
  const paused=bank[kind];if(paused&&!s.events.some(e=>e.id===paused.id))s.questionDrafts[paused.checkId]=paused;
  delete bank[kind];if(!Object.keys(bank).length)delete s.pausedDrafts[id];
  if(d&&!s.events.some(e=>e.id===d.id))s.questionDrafts[d.checkId]=d;
  const saved=s.questionDrafts[questionId];delete s.questionDrafts[questionId];
  return s.drafts[id]=!force&&saved?saved:{id:uid(),checkId:questionId,selected:null,hint:false,effort:'ok'};
 }
 if(!force&&d&&previousKind===kind)return d;
 s.pausedDrafts??={};const bank=s.pausedDrafts[id]??={};
 if(d&&previousKind!==kind)bank[previousKind]=d;
 const saved=bank[kind];delete bank[kind];
 if(!Object.keys(bank).length)delete s.pausedDrafts[id];
  if(!force&&saved){delete s.questionDrafts[saved.checkId];return s.drafts[id]=saved;}
 const question=pickQuestion(s,id,kind);
 const byQuestion=s.questionDrafts[question.id];delete s.questionDrafts[question.id];if(!force&&byQuestion)return s.drafts[id]=byQuestion;
 return s.drafts[id]={id:uid(),checkId:question.id,selected:null,hint:false,effort:'ok'};
}
function exposure(s,id,now=Date.now(),token=uid()){
 if(!known(id)||!validTime(now))throw Error('无法记录学习时间');
 const key=token+'-view';if(!s.events.some(e=>e.id===key))s.events.push({id:key,nodeId:id,at:now,type:'exposure'});
 for(const d of [s.drafts[id],...Object.values(s.pausedDrafts?.[id]||{}),...Object.values(s.questionDrafts||{}).filter(d=>C.byCheck[d.checkId]?.nodeId===id)])if(d&&!s.events.some(e=>e.id===d.id))d.hint=true;
}
function submit(s,id,now=Date.now()){
 const d=s.drafts[id],q=d&&C.byCheck[d.checkId];if(!q||q.nodeId!==id||!validTime(now))throw Error('作答记录不匹配');
 const old=s.events.find(e=>e.id===d.id);if(old)return old;
 if(!Number.isInteger(d.selected)||!q.options[d.selected])throw Error('请先选择一个答案');
  const lastExposure=history(s,id).filter(e=>e.type==='exposure').at(-1)?.at;
  const e={id:d.id,nodeId:id,checkId:q.id,kind:q.kind,questionVersion:q.version||1,type:'answer',at:now,selected:d.selected,correct:d.selected===q.answer,hint:d.hint===true||(lastExposure!==undefined&&now-lastExposure<DAY),effort:d.effort==='hard'?'hard':'ok'};
 s.events.push(e);delete s.deferred[id];return e;
}
function due(s,now=Date.now()){return C.nodes.map(n=>({node:n,record:status(s,n.id,now)})).filter(x=>x.record.dueNow).sort((a,b)=>a.record.due-b.record.due);}
// Derive review tasks from the saved paper. Regrading removes obsolete tasks;
// paper scores never become independent method answers or mastery evidence.
function mockFollowups(s,papers=[],now=Date.now()){
 const out=[];
 for(const paper of papers){
  if(!validTime(paper.submittedAt))continue;
  for(const q of paper.paper?.questions||[]){
   const grade=paper.grades?.[q.number],answer=paper.answers?.[q.number];
   const answered=Array.isArray(answer)?answer.length>0:typeof answer==='string'&&answer.trim().length>0;
   if(!known(q.nodeId)||!answered||!grade||!['local','ai','self'].includes(grade.kind)||!Number.isFinite(grade.score)||grade.score<0||grade.score>=q.points)continue;
   let complete=false,last=null,lastExposure=null,lastResult=null;
   for(const e of history(s,q.nodeId)){
    if(e.type==='exposure'){lastExposure=e.at;continue;}
    if(e.at>=paper.submittedAt){
     if(!e.correct||e.hint)complete=false;
     else if(e.at-Math.max(paper.submittedAt,last??0,lastExposure??0)>=DAY)complete=true;
     lastResult=e;
    }
    last=e.at;
   }
   if(complete)continue;
   const due=lastResult?lastResult.correct?Math.max(lastResult.at,lastExposure??0)+DAY:lastResult.at+600000:paper.submittedAt;
   const deferred=s.deferred[q.nodeId]>now?s.deferred[q.nodeId]:null;
   out.push({id:paper.id+':'+q.number,node:C.byId[q.nodeId],paperId:paper.id,title:paper.paper.title,number:q.number,score:grade.score,points:q.points,source:grade.kind,due,dueNow:due<=now&&!deferred,deferred,practiced:Boolean(lastResult)});
  }
 }
 return out.sort((a,b)=>a.due-b.due||a.number-b.number);
}
function recommendations(s,minutes=20,now=Date.now(),papers=[]){
 const limit=Math.max(1,Math.floor(minutes/6)),out=[],chosen=new Set();
 const push=(n,reason)=>{if(out.length<limit&&!chosen.has(n.id)&&!(s.deferred[n.id]>now)){out.push({node:n,reason});chosen.add(n.id);}};
 for(const {node:n,record:r} of due(s,now)){
  if(r.lastCorrect===false){const p=n.prerequisites.map(id=>C.byId[id]).find(p=>status(s,p.id,now).lastCorrect!==true);if(p)push(p,'先补前置方法，帮助理解「'+n.title+'」');}
  push(n,r.lastCorrect===false?'上次答错，先回忆关键依据':'已到复测时间，先不看解析');
 }
 for(const task of mockFollowups(s,papers,now).filter(t=>t.dueNow))push(task.node,'模拟卷第'+task.number+'题失分：'+(task.practiced?'延迟后独立复测这个方法':'先核对错因，再做方法短练'));
 for(const n of C.nodes){const r=status(s,n.id,now);if(r.attempts===0&&n.prerequisites.every(p=>status(s,p,now).lastCorrect===true))push(n,n.prerequisites.length?'前置方法已有作答记录，可以尝试':'起始方法，可以直接检验理解');}
 return out;
}
function links(id){const n=C.byId[id];return {before:n.prerequisites.map(p=>C.byId[p]),after:C.nodes.filter(x=>x.prerequisites.includes(id)),related:relatedById[id]};}
function defer(s,id,now=Date.now()){if(!known(id))throw Error('知识点不存在');s.deferred[id]=now+DAY;}
return {DAY,RETENTION,fresh,normalize,status,history,pickQuestion,draft,submit,exposure,due,mockFollowups,recommendations,links,defer,uid};
});
