/* Local, explainable spaced review. Intervals are a heuristic, not measured forgetting probabilities. */
(function(root,factory){const C=typeof module==='object'&&module.exports?require('./content.js'):root.ChineseContent;const F=typeof module==='object'&&module.exports?require('./foundations.js'):root.ChineseFoundations;const R=typeof module==='object'&&module.exports?require('./recitation.js'):root.ChineseRecitation;const api=factory(C,F,R);if(typeof module==='object'&&module.exports)module.exports=api;else root.ChineseProgress=api;})(globalThis,(C,F,R)=>{
'use strict';
const DAY=86400000,steps=C.reviewSteps,known=id=>Object.hasOwn(C.byId,id),qid=id=>Object.hasOwn(C.byQuestion,id);
const uid=()=>globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
const time=n=>Number.isFinite(n)&&n>=0&&n<=8640000000000000;
function fresh(){return {schema:1,app:'gaokao-chinese',events:[],drafts:{},notes:{},writing:{},recitations:{events:[],drafts:{}},foundations:F.fresh(),minutes:15,view:{route:'today',nodeId:'claim',mode:'basic',group:'all',lab:'studio',treeMode:'concepts',lessonMode:'learn'}};}
function history(s,id){return s.events.filter(e=>e.nodeId===id).map((e,i)=>({...e,order:i})).sort((a,b)=>a.at-b.at||a.order-b.order);}
function status(s,id,now=Date.now()){
 const r={attempts:0,correct:0,stage:0,delayed:0,independent:0,due:null,last:null,lastExposure:null,lastCorrect:null,verified:false,transfer:false};const variants=new Set();
 for(const e of history(s,id)){
  if(e.type==='exposure'){r.lastExposure=e.at;continue;}
  const q=C.byQuestion[e.questionId],correct=e.answer===q.answer&&e.reason===q.reasonAnswer;
  const hinted=e.hint||r.lastExposure!==null&&e.at-r.lastExposure<DAY;
  const delayed=r.last!==null&&e.at-r.last>=DAY&&!hinted;
  r.attempts++;if(correct)r.correct++;if(correct&&!hinted)r.independent++;
  if(!correct){r.stage=0;r.delayed=0;variants.clear();r.transfer=false;r.due=e.at+10*60000;}
  else if(hinted){r.stage=0;r.delayed=0;variants.clear();r.transfer=false;r.due=e.at+DAY;}
  else if(delayed){r.delayed++;r.stage=Math.min(steps.length-1,r.stage+1);variants.add(q.id);if(q.mode==='transfer')r.transfer=true;r.due=e.at+steps[r.stage]*DAY;}
  else if(r.last===null||r.lastCorrect===false){r.due=e.at+DAY;}
  r.last=e.at;r.lastCorrect=correct;r.lastHinted=hinted;r.lastDelayed=correct&&delayed;
 }
 if(r.lastCorrect===true&&r.lastExposure!==null)r.due=Math.max(r.due,r.lastExposure+DAY);
 r.verified=r.lastCorrect===true&&r.delayed>=2&&variants.size>=2&&r.transfer;
 r.dueNow=r.due!==null&&r.due<=now;
 r.label=!r.attempts?'待检验':r.lastCorrect===false?'需订正':r.dueNow?'到期复测':r.verified?'跨日验证':r.delayed?'已复测':'待隔天复测';
 return r;
}
function draft(s,nodeId,mode='basic',force=false){
 if(!known(nodeId)||!['basic','transfer'].includes(mode))throw Error('练习入口无效');
 const key=nodeId+':'+mode;
 if(!force&&s.drafts[key])return s.drafts[key];
 return s.drafts[key]={id:uid(),nodeId,questionId:nodeId+'-'+mode,answer:null,reason:null,hint:false,work:''};
}
function expose(s,nodeId,now=Date.now()){
 if(!known(nodeId)||!time(now))throw Error('无法记录提示');
 s.events.push({id:uid(),type:'exposure',nodeId,at:now});
 for(const d of Object.values(s.drafts))if(d.nodeId===nodeId&&!s.events.some(e=>e.id===d.id))d.hint=true;
}
function submit(s,nodeId,mode,now=Date.now()){
 const d=draft(s,nodeId,mode),q=C.byQuestion[d.questionId],old=s.events.find(e=>e.id===d.id);if(old)return old;
 if(!time(now)||!Number.isInteger(d.answer)||d.answer<0||d.answer>=q.options.length||!Number.isInteger(d.reason)||d.reason<0||d.reason>=q.reasons.length)throw Error('请同时选择答案与判断依据');
 const e={id:d.id,type:'answer',nodeId,questionId:q.id,at:now,answer:d.answer,reason:d.reason,hint:d.hint,work:d.work};
 s.events.push(e);return e;
}
function due(s,now=Date.now()){return C.nodes.map(node=>({node,record:status(s,node.id,now)})).filter(x=>x.record.dueNow).sort((a,b)=>a.record.due-b.record.due);}
function recommendations(s,now=Date.now()){
 const limit=Math.max(1,Math.floor(s.minutes/5)),out=[],chosen=new Set();
 function add(n,reason){if(out.length<limit&&!chosen.has(n.id)){out.push({node:n,reason});chosen.add(n.id);}}
 for(const {node,record} of due(s,now)){
  if(record.lastCorrect===false){const p=node.pre.map(id=>C.byId[id]).find(n=>status(s,n.id,now).lastCorrect!==true);if(p)add(p,'先补前置方法');}
  add(node,record.lastCorrect===false?'上次失分，先检查依据':'已到期，先独立回忆');
 }
 for(const node of C.nodes)if(!status(s,node.id,now).attempts&&node.pre.every(id=>status(s,id,now).lastCorrect===true))add(node,node.pre.length?'尝试连接已有方法':'从基础概念开始');
 return out;
}
function nextMode(s,nodeId){const last=history(s,nodeId).filter(e=>e.type==='answer').at(-1);return last&&C.byQuestion[last.questionId].mode==='basic'?'transfer':'basic';}
function normalize(raw){
 if(raw?.schema!==1||raw.app!=='gaokao-chinese'||!Array.isArray(raw.events))throw Error('这不是高考语文的学习记录，未修改当前数据');
 if(raw.events.length>100000)throw Error('记录过大，请保留原备份');
 const s=fresh(),ids=new Set();
 for(const e of raw.events){
  if(!e||typeof e.id!=='string'||!/^[a-zA-Z0-9-]{1,100}$/.test(e.id)||ids.has(e.id)||!known(e.nodeId)||!time(e.at)||!['exposure','answer'].includes(e.type))throw Error('学习记录包含无效事件');
  ids.add(e.id);const out={id:e.id,type:e.type,nodeId:e.nodeId,at:e.at};
  if(e.type==='answer'){
   const q=qid(e.questionId)&&C.byQuestion[e.questionId];
   if(!q||q.nodeId!==e.nodeId||!Number.isInteger(e.answer)||e.answer<0||e.answer>=q.options.length||!Number.isInteger(e.reason)||e.reason<0||e.reason>=q.reasons.length||typeof e.hint!=='boolean')throw Error('作答记录与题目不匹配');
   Object.assign(out,{questionId:e.questionId,answer:e.answer,reason:e.reason,hint:e.hint,work:typeof e.work==='string'?e.work.slice(0,3000):''});
  }s.events.push(out);
 }
 for(const [key,d] of Object.entries(raw.drafts||{})){
  const q=d&&qid(d.questionId)&&C.byQuestion[d.questionId];
  if(!q||key!==q.nodeId+':'+q.mode||d.nodeId!==q.nodeId||typeof d.id!=='string'||!/^[a-zA-Z0-9-]{1,100}$/.test(d.id))continue;
  const event=s.events.find(e=>e.id===d.id);if(event&&(event.type!=='answer'||event.questionId!==d.questionId))continue;
  s.drafts[key]={id:d.id,nodeId:d.nodeId,questionId:d.questionId,answer:Number.isInteger(d.answer)&&d.answer>=0&&d.answer<q.options.length?d.answer:null,reason:Number.isInteger(d.reason)&&d.reason>=0&&d.reason<q.reasons.length?d.reason:null,hint:d.hint===true,work:typeof d.work==='string'?d.work.slice(0,3000):''};
  if(event)Object.assign(s.drafts[key],{answer:event.answer,reason:event.reason,hint:event.hint,work:event.work});
 }
 for(const [id,note] of Object.entries(raw.notes||{}))if(known(id)&&typeof note==='string')s.notes[id]=note.slice(0,3000);
 for(const [id,d] of Object.entries(raw.writing||{}))if(known(id)&&d&&typeof d==='object')s.writing[id]={original:typeof d.original==='string'?d.original.slice(0,3000):'',revision:typeof d.revision==='string'?d.revision.slice(0,3000):'',revealed:d.revealed===true,reviewed:d.reviewed===true&&d.revealed===true,startedAt:Number.isFinite(d.startedAt)?d.startedAt:null,deadline:Number.isFinite(d.deadline)&&d.deadline>=0?d.deadline:null,history:Array.isArray(d.history)?d.history.filter(h=>h&&typeof h.original==='string'&&typeof h.revision==='string'&&time(h.at)).map(h=>({original:h.original.slice(0,3000),revision:h.revision.slice(0,3000),reviewed:h.reviewed===true,at:h.at})):[]};
 s.foundations=F.normalize(raw.foundations);
 s.recitations=R.normalize(raw.recitations);
 s.recitationId=R.has(raw.recitationId)?raw.recitationId:null;
 s.minutes=[15,30].includes(raw.minutes)?raw.minutes:15;
 const v=raw.view||{};s.view={route:['today','tree','node','lab','review','settings','writing','lesson','recite'].includes(v.route)?v.route:'today',nodeId:known(v.nodeId)?v.nodeId:'claim',mode:v.mode==='transfer'?'transfer':'basic',group:C.groups.some(g=>g.id===v.group)?v.group:'all',lab:'studio',treeMode:v.treeMode==='methods'?'methods':'concepts',lessonMode:v.lessonMode==='recall'?'recall':'learn'};
 return s;
}
return {DAY,steps,fresh,normalize,status,history,draft,expose,submit,due,recommendations,nextMode};
});
