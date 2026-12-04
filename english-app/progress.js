(function(root,factory){const value=factory();if(typeof module==='object'&&module.exports)module.exports=value;else root.EnglishProgress=value;})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const KEY='gaokao-english-progress-v1',DAY=86400000;
const timestamp=v=>typeof v==='number'?v:Date.parse(v);
const day=(value=Date.now())=>{const d=new Date(value);return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');};
const addDays=(date,n)=>{const d=new Date(date+'T12:00:00');d.setDate(d.getDate()+n);return day(d);};
const uid=()=>globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2);
const object=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{};
const evidenceSelection=(values,q)=>Array.isArray(values)?[...new Set(values.filter(n=>Number.isInteger(n)&&n>=1&&n<=q.evidence.paragraphs))].sort((a,b)=>a-b):[];
const evidencePass=(values,q)=>q.evidence.sets.some(set=>set.length===values.length&&set.every(n=>values.includes(n)));
const passed=r=>r.correct&&(r.skill!=='reading'||r.evidenceVersion===1&&r.evidenceCorrect===true);
function empty(){return {schema:1,welcomed:false,settings:{target:150,dailyMinutes:30},records:[],exposures:{},drafts:{},writing:{},writingChecks:[],plans:{},last:{route:'home'},lastWord:0};}
function normalize(raw,catalog){
 if(!raw||raw.schema!==1)throw Error('不支持的英语学习记录格式');
 const s=empty(),ids=new Set(),known=new Map(catalog.questions.map(q=>[q.id,q]));
 s.welcomed=Boolean(raw.welcomed);const settings=object(raw.settings);
 s.settings.target=[90,100,110,120,130,140,150].includes(Number(settings.target))?Number(settings.target):150;
 s.settings.dailyMinutes=[15,20,30,45,60].includes(Number(settings.dailyMinutes))?Number(settings.dailyMinutes):30;
 for(const r of Array.isArray(raw.records)?raw.records:[]){const q=known.get(r?.qid);if(!q||typeof r.id!=='string'||ids.has(r.id)||!Number.isFinite(Date.parse(r.at))||!Number.isInteger(r.selected)||!q.options[r.selected])continue;ids.add(r.id);s.records.push({id:r.id,qid:q.id,skill:q.skill,selected:r.selected,correct:r.selected===q.answer,at:r.at,day:day(r.at),...(q.evidence&&r.evidenceVersion===1?{evidenceVersion:1,evidenceSelected:evidenceSelection(r.evidenceSelected,q),evidenceCorrect:evidencePass(evidenceSelection(r.evidenceSelected,q),q)}:{}),...(r.ruleVersion===2&&typeof r.hintUsed==='boolean'?{ruleVersion:2,hintUsed:r.hintUsed,exposureAt:Number.isFinite(r.exposureAt)&&r.exposureAt>=0&&r.exposureAt<=Date.parse(r.at)?r.exposureAt:null}:{})});}
 for(const [id,at] of Object.entries(object(raw.exposures)))if(known.has(id)&&Number.isFinite(at)&&at>=0&&at<=8640000000000000)s.exposures[id]=at;
 for(const [id,d]of Object.entries(object(raw.drafts))){const q=known.get(id);if(q&&d&&typeof d.id==='string'&&(!s.records.some(r=>r.id===d.id))&&(d.selected===null||Number.isInteger(d.selected)&&q.options[d.selected]))s.drafts[id]={id:d.id,selected:d.selected,hintUsed:d.hintUsed===true,...(q.evidence?{evidenceSelected:evidenceSelection(d.evidenceSelected,q)}:{})};}
 for(const w of catalog.writing){if(typeof raw.writing?.[w.id]==='string')s.writing[w.id]=raw.writing[w.id].slice(0,10000);}
 s.writingChecks=(Array.isArray(raw.writingChecks)?raw.writingChecks:[]).filter(r=>catalog.writing.some(w=>w.id===r?.id)&&Number.isFinite(Date.parse(r.at))).map(r=>({id:r.id,at:r.at,day:day(r.at),words:Math.max(0,Math.floor(Number(r.words)||0))}));
 for(const [date,tasks] of Object.entries(object(raw.plans))){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||day(date+'T12:00:00')!==date||!Array.isArray(tasks))continue;
  const seen=new Set();
  s.plans[date]=tasks.filter(t=>{
   if(!t||seen.has(t.kind)||!Array.isArray(t.qids)||!t.qids.length||!t.qids.every(id=>known.get(id)?.skill===t.kind))return false;
   const unit=t.kind==='vocabulary'?catalog.vocabulary.find(w=>w.id===t.unit):({grammar:catalog.grammar,reading:catalog.readings,listening:catalog.listening})[t.kind]?.find(x=>x.id===t.unit);
   if(!unit||t.kind==='vocabulary'&&!t.qids.includes(unit.id)||unit.qids&&!t.qids.every(id=>unit.qids.includes(id)))return false;
   seen.add(t.kind);return true;
  }).map(t=>({kind:t.kind,unit:t.unit,qids:[...new Set(t.qids)]}));
 }
 s.lastWord=Math.max(0,Math.min(catalog.vocabulary.length-1,Math.floor(Number(raw.lastWord)||0)));return s;
}
function load(catalog,storage=localStorage){let raw;try{raw=storage.getItem(KEY);return raw?normalize(JSON.parse(raw),catalog):empty();}catch(_){const s=empty();s.warning='旧记录暂时无法读取，原始记录已保留。';if(raw)s.recovery=raw;return s;}}
function save(s,storage=localStorage){if(s.recovery){storage.setItem(KEY+'-recovery-'+Date.now(),s.recovery);delete s.recovery;}storage.setItem(KEY,JSON.stringify(s));}
function draft(s,qid,fresh=false){if(fresh||!s.drafts[qid])s.drafts[qid]={id:uid(),selected:null,hintUsed:false,evidenceSelected:[]};return s.drafts[qid];}
function exposure(s,qids,now=Date.now()){
 const at=timestamp(now);if(!Number.isFinite(at))throw Error('学习时间无效');
 for(const id of Array.isArray(qids)?qids:[qids]){s.exposures[id]=Math.max(s.exposures[id]||0,at);if(s.drafts[id])s.drafts[id].hintUsed=true;}
}
function submit(s,q,attempt,now=new Date().toISOString()){
 const old=s.records.find(r=>r.id===attempt.id);if(old)return old;
 if(!Number.isInteger(attempt.selected)||!q.options[attempt.selected])throw Error('请先选择一个答案');
 const evidence=q.evidence?evidenceSelection(attempt.evidenceSelected,q):null;
 if(q.evidence&&(!evidence.length||!Array.isArray(attempt.evidenceSelected)||attempt.evidenceSelected.some(n=>!evidence.includes(n))))throw Error('请先选择支持答案的原文段落');
 const time=timestamp(now);if(!Number.isFinite(time))throw Error('作答时间无效');
 const seen=s.exposures[q.id],exposureAt=Number.isFinite(seen)&&seen<=time?seen:null;
 const r={id:attempt.id,qid:q.id,skill:q.skill,selected:attempt.selected,correct:attempt.selected===q.answer,at:new Date(time).toISOString(),day:day(time),...(evidence?{evidenceVersion:1,evidenceSelected:evidence,evidenceCorrect:evidencePass(evidence,q)}:{}),ruleVersion:2,hintUsed:attempt.hintUsed===true||(exposureAt!==null&&time-exposureAt<DAY),exposureAt};
 s.records.push(r);delete s.drafts[q.id];return r;
}
function mastery(s,qid,now=Date.now()){
 const records=s.records.filter(r=>r.qid===qid).slice().sort((a,b)=>Date.parse(a.at)-Date.parse(b.at));
 let streak=0,last=null,due=null,lastDelayed=false;
 for(const r of records){
  const at=Date.parse(r.at),known=r.ruleVersion===2&&typeof r.hintUsed==='boolean'&&(r.skill!=='reading'||r.evidenceVersion===1);
  const delayed=known&&!r.hintUsed&&last!==null&&at-Math.max(last,r.exposureAt||0)>=DAY;
  lastDelayed=delayed&&passed(r);
  if(!passed(r)||!known||r.hintUsed){streak=0;due=at+DAY;}
  else if(delayed){streak++;due=at+(streak>=2?7:3)*DAY;}
  else if(due===null||due<=at)due=at+DAY;
  last=at;
 }
 const latest=records.at(-1);
 return {practiced:records.length>0,correct:Boolean(latest&&passed(latest)),answerCorrect:latest?.correct===true,evidencePending:latest?.skill==='reading'&&latest?.evidenceVersion!==1,mastered:streak>=2,streak,lastDelayed,due,dueNow:due!==null&&due<=timestamp(now),legacy:records.some(r=>r.ruleVersion!==2||r.skill==='reading'&&r.evidenceVersion!==1)};
}
function mistakes(s,catalog,now=Date.now()){
 return catalog.questions.filter(q=>s.records.some(r=>r.qid===q.id&&(!r.correct||r.evidenceCorrect===false))&&!mastery(s,q.id,now).mastered).map(q=>({...q,...mastery(s,q.id,now),last:s.records.filter(r=>r.qid===q.id).slice().sort((a,b)=>Date.parse(a.at)-Date.parse(b.at)).at(-1)})).sort((a,b)=>a.due-b.due);
}
function reviewQueue(s,catalog,id,filter='all',now=Date.now()){
 if(!catalog.questions.some(q=>q.id===id))return [];
 return [id,...mistakes(s,catalog,now).filter(q=>q.dueNow&&q.id!==id&&(filter==='all'||q.skill===filter)).map(q=>q.id)];
}
function stats(s,{since=null,until=null}={}){const records=s.records.filter(r=>(!since||r.day>=since)&&(!until||r.day<=until));const correct=records.filter(r=>r.correct).length;return {total:records.length,correct,accuracy:records.length?Math.round(correct/records.length*100):null,days:new Set(records.map(r=>r.day)).size,words:new Set(records.filter(r=>r.skill==='vocabulary'&&r.correct).map(r=>r.qid)).size,records};}
function plan(s,catalog,today=day()){
 if(s.plans[today]?.length)return s.plans[today];
 const at=Date.parse(today+'T12:00:00');
 const unpracticed=items=>items.find(item=>item.qids.some(id=>mastery(s,id,at).dueNow))||items.find(item=>!item.qids.every(id=>mastery(s,id).correct))||items[0];
 const reading=unpracticed(catalog.readings),grammar=unpracticed(catalog.grammar),listening=unpracticed(catalog.listening);
 let words=catalog.vocabulary.filter(w=>!mastery(s,w.id).mastered).slice(0,5);if(!words.length)words=catalog.vocabulary.slice(0,5);
 return s.plans[today]=[{kind:'vocabulary',unit:words[0].id,qids:words.map(w=>w.id)},{kind:'reading',unit:reading.id,qids:reading.qids},{kind:'grammar',unit:grammar.id,qids:grammar.qids},{kind:'listening',unit:listening.id,qids:listening.qids}].slice(0,s.settings.dailyMinutes<=15?2:s.settings.dailyMinutes<=20?3:4);
}
function taskDone(s,task,today=day()){return task.qids.every(id=>s.records.some(r=>r.qid===id&&r.day===today));}
function wordCount(text){return (text.match(/[A-Za-z]+(?:['’-][A-Za-z]+)*/g)||[]).length;}
function writingReview(text,prompt){const words=wordCount(text),sentences=text.split(/[.!?]+/).filter(t=>/[A-Za-z]/.test(t)).length;return {words,sentences,checks:[{ok:words>=prompt.min&&words<=prompt.max,text:`建议 ${prompt.min}–${prompt.max} 词，目前 ${words} 词`},{ok:sentences>=3,text:sentences>=3?'已形成多句表达，继续核对段落衔接':'尝试用至少三句话展开内容'},{ok:/[.!?][”"']?\s*$/.test(text.trim()),text:'检查句末标点是否完整'}]};}
return {KEY,DAY,passed,exposure,day,addDays,uid,empty,normalize,load,save,draft,submit,mastery,mistakes,reviewQueue,stats,plan,taskDone,wordCount,writingReview};
});
