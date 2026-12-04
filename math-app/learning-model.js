/* Local review heuristics. The curve is an estimate, never measured mastery. */
(function(root,factory){const C=typeof module==='object'&&module.exports?require('./learning-content.js'):root.MathLearningContent;const api=factory(C);if(typeof module==='object'&&module.exports)module.exports=api;else root.MathLearning=api;})(typeof globalThis!=='undefined'?globalThis:this,C=>{
'use strict';
const DAY=86400000, RETENTION=.85;
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{};
const validTime=v=>Number.isFinite(v)&&v>=0&&v<=8640000000000000;
const uid=()=>globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
const validId=v=>typeof v==='string'&&/^[a-zA-Z0-9-]{1,100}$/.test(v)&&!['constructor','prototype','__proto__'].includes(v);
const known=id=>Object.hasOwn(C.byId,id);
function fresh(){return {schema:1,events:[],drafts:{},notes:{},deferred:{},view:{nodeId:'range',tab:'check',mode:'tree',query:'',chapter:'all'}};}
function normalize(raw){
 if(raw===undefined||raw===null)return fresh();
 if(raw.schema!==1||!Array.isArray(raw.events))throw Error('学习图记录格式不受支持，请保留原备份');
 const s=fresh(),ids=new Set();
 for(const e of raw.events){
  if(!e||!validId(e.id)||!validId(e.nodeId)||!validTime(e.at)||ids.has(e.id)||!['exposure','answer'].includes(e.type))throw Error('学习图记录存在无效或重复事件');
  ids.add(e.id);
  if(e.type==='exposure'){s.events.push({id:e.id,nodeId:e.nodeId,at:e.at,type:e.type});continue;}
  if(!validId(e.checkId)||!['check','transfer'].includes(e.kind)||typeof e.correct!=='boolean'||typeof e.hint!=='boolean'||!Number.isInteger(e.selected)||e.selected<0||e.selected>3)throw Error('学习图作答记录不完整');
  const question=C.byCheck[e.checkId];if(question&&question.nodeId!==e.nodeId)throw Error('作答与知识点不匹配');
  s.events.push({id:e.id,nodeId:e.nodeId,at:e.at,type:e.type,checkId:e.checkId,kind:e.kind,selected:e.selected,correct:question?e.selected===question.answer:e.correct,hint:e.hint,effort:e.effort==='hard'?'hard':'ok'});
 }
 for(const [id,d] of Object.entries(obj(raw.drafts))){if(!known(id)||!d||!validId(d.id)||!Object.hasOwn(C.byCheck,d.checkId)||C.byCheck[d.checkId].nodeId!==id)continue;s.drafts[id]={id:d.id,checkId:d.checkId,selected:Number.isInteger(d.selected)&&d.selected>=0&&d.selected<=3?d.selected:null,hint:d.hint===true,effort:d.effort==='hard'?'hard':'ok'};}
 for(const [id,n] of Object.entries(obj(raw.notes)))if(validId(id)&&typeof n==='string')s.notes[id]=n.slice(0,3000);
 for(const [id,t] of Object.entries(obj(raw.deferred)))if(validId(id)&&validTime(t))s.deferred[id]=t;
 const v=obj(raw.view);s.view={nodeId:known(v.nodeId)?v.nodeId:'range',tab:['check','method','transfer','graph'].includes(v.tab)?v.tab:'check',mode:v.mode==='graph'?'graph':'tree',query:typeof v.query==='string'?v.query.slice(0,100):'',chapter:typeof v.chapter==='string'?v.chapter:'all'};
 return s;
}
function history(s,id){return s.events.filter(e=>e.nodeId===id).map((e,i)=>({...e,order:i})).sort((a,b)=>a.at-b.at||a.order-b.order);}
function status(s,id,now=Date.now()){
 const r={attempts:0,correct:0,independent:0,delayed:0,transfer:false,stability:1,due:null,last:null,lastExposure:null,lastCorrect:null,lastDelayed:false};
 for(const e of history(s,id)){
  if(e.type==='exposure'){r.lastExposure=Math.max(r.lastExposure??0,e.at);continue;}
  const gap=e.at-Math.max(r.last??0,r.lastExposure??0),delayed=r.last!==null&&gap>=DAY&&!e.hint;
  r.attempts++;if(e.correct)r.correct++;if(e.correct&&!e.hint)r.independent++;
  if(!e.correct){r.stability=Math.max(.25,r.stability*.45);r.due=e.at+10*60000;r.delayed=0;r.transfer=false;}
  else if(e.hint){r.stability=1;r.due=e.at+DAY;r.delayed=0;}
  else if(delayed){r.stability=Math.min(90,Math.max(1,r.stability*(e.effort==='hard'?1.4:2.5)));r.due=e.at+r.stability*DAY;r.delayed++;}
  else if(r.last===null||r.lastCorrect===false||r.due<=e.at){r.stability=1;r.due=e.at+DAY;}
  if(e.correct&&!e.hint&&e.kind==='transfer')r.transfer=true;
  r.lastCorrect=e.correct;r.last=e.at;r.lastDelayed=delayed&&e.correct;
 }
 r.retention=r.last===null||r.lastCorrect===false?null:Math.pow(RETENTION,Math.max(0,now-r.last)/(r.stability*DAY));
 r.deferred=s.deferred[id]>now?s.deferred[id]:null;
 r.dueNow=r.due!==null&&r.due<=now&&!r.deferred;
 r.verified=r.lastCorrect===true&&r.delayed>=2&&r.transfer;
 r.label=!r.attempts?'待检验':r.lastCorrect===false?'需要补强':r.dueNow?'到期复习':r.verified?'已延迟验证':r.delayed?'已复测':'已练习';
 return r;
}
function draft(s,id,kind='check',force=false){
 if(!known(id))throw Error('知识点不存在');
 const question=C.byId[id].checks.find(q=>q.kind===kind);if(!question)throw Error('训练类型不存在');
 let d=s.drafts[id];
 if(force||!d||d.checkId!==question.id)d=s.drafts[id]={id:uid(),checkId:question.id,selected:null,hint:false,effort:'ok'};
 return d;
}
function exposure(s,id,now=Date.now(),token=uid()){
 if(!known(id)||!validTime(now))throw Error('无法记录学习时间');
 const key=token+'-view';if(!s.events.some(e=>e.id===key))s.events.push({id:key,nodeId:id,at:now,type:'exposure'});
 const d=s.drafts[id];if(d&&!s.events.some(e=>e.id===d.id))d.hint=true;
}
function submit(s,id,now=Date.now()){
 const d=s.drafts[id],q=d&&C.byCheck[d.checkId];if(!q||q.nodeId!==id||!validTime(now))throw Error('作答记录不匹配');
 const old=s.events.find(e=>e.id===d.id);if(old)return old;
 if(!Number.isInteger(d.selected)||!q.options[d.selected])throw Error('请先选择一个答案');
  const lastExposure=history(s,id).filter(e=>e.type==='exposure').at(-1)?.at;
  const e={id:d.id,nodeId:id,checkId:q.id,kind:q.kind,type:'answer',at:now,selected:d.selected,correct:d.selected===q.answer,hint:d.hint===true||(lastExposure!==undefined&&now-lastExposure<DAY),effort:d.effort==='hard'?'hard':'ok'};
 s.events.push(e);delete s.deferred[id];return e;
}
function due(s,now=Date.now()){return C.nodes.map(n=>({node:n,record:status(s,n.id,now)})).filter(x=>x.record.dueNow).sort((a,b)=>a.record.due-b.record.due);}
function recommendations(s,minutes=20,now=Date.now()){
 const limit=Math.max(1,Math.floor(minutes/6)),out=[],chosen=new Set();
 const push=(n,reason)=>{if(out.length<limit&&!chosen.has(n.id)&&!(s.deferred[n.id]>now)){out.push({node:n,reason});chosen.add(n.id);}};
 for(const {node:n,record:r} of due(s,now)){
  if(r.lastCorrect===false){const p=n.prerequisites.map(id=>C.byId[id]).find(p=>status(s,p.id,now).lastCorrect!==true);if(p)push(p,'先补前置方法，帮助理解「'+n.title+'」');}
  push(n,r.lastCorrect===false?'上次答错，先回忆关键依据':'已到复测时间，先不看解析');
 }
 for(const n of C.nodes){const r=status(s,n.id,now);if(r.attempts===0&&n.prerequisites.every(p=>status(s,p,now).lastCorrect===true))push(n,n.prerequisites.length?'前置方法已有作答记录，可以尝试':'起始方法，可以直接检验理解');}
 return out;
}
function links(id){const n=C.byId[id];return {before:n.prerequisites.map(p=>C.byId[p]),after:C.nodes.filter(x=>x.prerequisites.includes(id)),related:n.related.map(p=>C.byId[p])};}
function defer(s,id,now=Date.now()){if(!known(id))throw Error('知识点不存在');s.deferred[id]=now+DAY;}
return {DAY,RETENTION,fresh,normalize,status,history,draft,submit,exposure,due,recommendations,links,defer,uid};
});
