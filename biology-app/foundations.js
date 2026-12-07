/* Concept retrieval is self-assessed; it never awards verified method mastery. */
(function(root,factory){const C=typeof module==='object'&&module.exports?require('./content.js'):root.BiologyContent;const api=factory(C);if(typeof module==='object'&&module.exports)module.exports=api;else root.BiologyFoundations=api;})(globalThis,C=>{
'use strict';
const DAY=86400000, known=id=>Object.hasOwn(C.lessons,id), validTime=n=>Number.isFinite(n)&&n>=0&&n<=8640000000000000;
const uid=()=>globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
const fresh=()=>({events:[],drafts:{}});
// An answer is sealed before its feedback, even when both have the same timestamp.
function history(s,id){return (s.foundations?.events||[]).filter(e=>e.nodeId===id).map((e,i)=>({...e,order:i})).sort((a,b)=>a.at-b.at||(a.type==='answer'?0:1)-(b.type==='answer'?0:1)||a.order-b.order);}
function status(s,id,now=Date.now()){
 const r={read:false,attempts:0,independent:0,stage:0,due:null,last:null,lastExposure:null,grade:null};
 for(const e of history(s,id)){
  if(e.type==='exposure'){r.read=r.read||e.partial!==true;r.lastExposure=e.at;continue;}
  const assisted=e.assisted||(r.lastExposure!==null&&e.at-r.lastExposure<DAY);
  const delayed=r.last!==null&&e.at-r.last>=DAY&&!assisted;
  r.attempts++;r.grade=e.grade;
  if(e.grade==='forgot'){r.stage=0;r.due=e.at+600000;}
  else if(e.grade==='partial'||assisted){r.stage=0;r.due=e.at+DAY;}
  else if(delayed){r.stage=Math.min(C.reviewSteps.length-1,r.stage+1);r.due=e.at+C.reviewSteps[r.stage]*DAY;r.independent++;}
  else if(r.last===null){r.due=e.at+DAY;r.independent++;}
  // Repeating immediately after the answer does not extend an existing interval.
  r.last=e.at;
 }
 if(r.grade&&r.grade!=='forgot'&&r.lastExposure!==null)r.due=Math.max(r.due,r.lastExposure+DAY);
 r.dueNow=r.due!==null&&r.due<=now;
 r.label=r.dueNow?'到期回忆':r.grade==='forgot'?'待重学':r.grade==='partial'?'待巩固':r.attempts?'已安排复习':r.read?'已读 · 待回忆':'未学习';
 return r;
}
function expose(s,id,now=Date.now(),partial=false){
 if(!known(id)||!validTime(now))throw Error('概念入口无效');
 s.foundations??=fresh();s.foundations.events.push({id:uid(),nodeId:id,type:'exposure',at:now,...(partial?{partial:true}:{})});
 const d=s.foundations.drafts[id];if(d&&!(d.revealed&&validTime(d.recalledAt))&&!s.foundations.events.some(e=>e.id===d.id))d.assisted=true;
}
function draft(s,id,now=Date.now(),force=false){
 if(!known(id)||!validTime(now))throw Error('概念入口无效');
 s.foundations??=fresh();
 if(!force&&s.foundations.drafts[id])return s.foundations.drafts[id];
 const r=status(s,id,now);
 return s.foundations.drafts[id]={id:uid(),nodeId:id,answer:'',revealed:false,recalledAt:null,assisted:(r.lastExposure!==null&&now-r.lastExposure<DAY)||(r.last!==null&&now-r.last<DAY),startedAt:now};
}
function start(s,id,now=Date.now()){const d=draft(s,id,now);return s.foundations.events.some(e=>e.id===d.id)?draft(s,id,now,true):d;}
function reveal(s,id,now=Date.now()){
 const d=draft(s,id,now);if(!d.answer.trim())throw Error('先用自己的话写一句，想不起来也可以如实写下，再核对。');
 if(!d.revealed){const r=status(s,id,now);d.assisted=d.assisted||(r.lastExposure!==null&&now-r.lastExposure<DAY);d.recalledAt=now;d.revealed=true;}
 return d;
}
function submit(s,id,grade,now=Date.now()){
 if(!['forgot','partial','good'].includes(grade)||!validTime(now))throw Error('回忆评价无效');
 const d=draft(s,id,now),old=s.foundations.events.find(e=>e.id===d.id);if(old)return old;
 if(!d.revealed||!d.answer.trim())throw Error('先完成回忆并查看参考要点，再评价。');
 const at=validTime(d.recalledAt)?d.recalledAt:now;
 const r=status(s,id,at);
 const e={id:d.id,nodeId:id,type:'answer',at,grade,assisted:d.assisted||(!validTime(d.recalledAt)&&r.lastExposure!==null&&at-r.lastExposure<DAY),answer:d.answer.slice(0,3000)};
 s.foundations.events.push(e);expose(s,id,now);return e;
}
function due(s,now=Date.now()){return C.nodes.map(node=>({node,record:status(s,node.id,now)})).filter(x=>x.record.dueNow).sort((a,b)=>a.record.due-b.record.due);}
function normalize(raw){
 if(raw===undefined)return fresh();
 if(!raw||!Array.isArray(raw.events)||raw.events.length>100000)throw Error('概念学习记录格式无效');
 const out=fresh(),ids=new Set(),validId=id=>typeof id==='string'&&/^[a-zA-Z0-9-]{1,100}$/.test(id);
 for(const e of raw.events){
  if(!e||!known(e.nodeId)||!validId(e.id)||ids.has(e.id)||!validTime(e.at)||!['exposure','answer'].includes(e.type))throw Error('概念学习事件无效');
  ids.add(e.id);const v={id:e.id,nodeId:e.nodeId,type:e.type,at:e.at};
  if(e.type==='exposure'&&e.partial===true)v.partial=true;
  if(e.type==='answer'){if(!['forgot','partial','good'].includes(e.grade)||typeof e.assisted!=='boolean'||typeof e.answer!=='string')throw Error('概念回忆记录无效');Object.assign(v,{grade:e.grade,assisted:e.assisted,answer:e.answer.slice(0,3000)});}
  out.events.push(v);
 }
 for(const [id,d] of Object.entries(raw.drafts||{})){
  if(!known(id)||!d||d.nodeId!==id||!validId(d.id)||!validTime(d.startedAt)||typeof d.answer!=='string')continue;
  const e=out.events.find(e=>e.id===d.id);if(e&&(e.type!=='answer'||e.nodeId!==id))continue;
  out.drafts[id]={id:d.id,nodeId:id,answer:e?e.answer:d.answer.slice(0,3000),revealed:e?true:d.revealed===true,recalledAt:e?e.at:validTime(d.recalledAt)&&d.recalledAt>=d.startedAt?d.recalledAt:null,assisted:e?e.assisted:d.assisted===true,startedAt:d.startedAt};
 }
 return out;
}
return {DAY,fresh,history,status,expose,draft,start,reveal,submit,due,normalize};
});
