(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.ChemRetrieval=api;})(typeof globalThis!=='undefined'?globalThis:this,()=>{
'use strict';
const KEY='chem-independent-checks-v1',DAY=86400000;
const topics=[{id:'iron',title:'除铁保钴',card:'02-12'},{id:'volume',title:'容量瓶与浓度',card:'01-23'},{id:'titration',title:'滴定误差',card:'04-33'}];
const questions=[
 {id:'iron-oxidize',topic:'iron',title:'先处理哪一种离子？',given:'题设：Fe²⁺完全沉淀的 pH 为8.4，Co²⁺开始沉淀为7.4，Fe³⁺完全沉淀为2.8。忽略其他反应，要求除尽铁并保留钴。',ask:'哪种操作符合要求？',options:['直接调到 pH 8.4','先把 Fe²⁺氧化，再控制 2.8 ≤ pH < 7.4','先氧化，再调到 pH 7.4'],answer:1,reasons:['Fe²⁺比 Co²⁺更早完全沉淀','pH 越高，保留的钴越多','氧化后铁的完全沉淀界限低于钴的开始沉淀界限'],reason:2,explain:'先将 Fe²⁺氧化成 Fe³⁺。pH 达到2.8可除尽铁，但必须小于7.4以避免钴开始沉淀。直接到8.4会损失钴。',trap:'同时比较“完全沉淀”和“开始沉淀”，不能只盯着铁的数值。'},
 {id:'iron-boundary',topic:'iron',title:'条件换了，边界怎样写？',given:'另一道题给定：杂质 Fe³⁺在 pH 3.2 时完全沉淀；需保留的金属离子 M²⁺在 pH 6.0 时开始沉淀。忽略其他反应。数值仅用于本题。',ask:'满足除尽铁且 M²⁺尚未开始沉淀的区间是？',options:['3.2 < pH ≤ 6.0','3.2 ≤ pH ≤ 6.0','3.2 ≤ pH < 6.0'],answer:2,reasons:['左端已达到除杂要求，右端已开始损失目标离子','两个端点都需要保留','凡是 pH 区间都不能取端点'],reason:0,explain:'3.2 已达到 Fe³⁺完全沉淀条件，可以取等号；6.0 已使 M²⁺开始沉淀，不能取等号。答案为 [3.2,6.0)。',trap:'边界是否包含由题设含义决定，不能套用上一次的数值。'},
 {id:'volume-overfill',topic:'volume',title:'定容超过刻线',given:'用容量瓶配制指定浓度的溶液，溶质已全部转移。加水时超过刻线，未洒出、未发生反应；以超过刻线的溶液作为配制结果。',ask:'实际浓度与目标浓度相比怎样？',options:['偏高','不变','偏低'],answer:2,reasons:['水也含有相同量的溶质','溶质的物质的量不变，溶液体积增大','容量瓶标称体积会自动保持溶液体积不变'],reason:1,explain:'用 c=n/V 判断：n 不变，V 大于计划值，因此实际浓度偏低。容量瓶的刻线只是体积标志。',trap:'先分别追踪 n 和 V 的变化，再判断浓度。'},
 {id:'volume-withdraw',topic:'volume',title:'吸回刻线能补救吗？',given:'定容超过刻线后，将溶液充分混匀，再用滴管吸出部分溶液，使液面回到刻线。',ask:'此时能否得到目标浓度？',options:['不能，应重新配制','能，体积已回到刻线','能，而且浓度会偏高'],answer:0,reasons:['吸走的一定是纯水','只要刻线正确，浓度就正确','移出均匀溶液时溶质和溶剂一起减少，剩余浓度不变'],reason:2,explain:'混匀后的各部分浓度相同。吸出溶液同时移走溶质和溶剂，剩余浓度仍是原来偏低的浓度，所以应重新配制。',trap:'回到刻线只修正了体积，不能把已损失的溶质补回来。'},
 {id:'titration-early',topic:'titration',title:'终点判断过早',given:'用已知浓度的标准盐酸滴定固定体积的 NaOH 溶液，反应为 HCl + NaOH → NaCl + H₂O。忽略其他误差，尚未达到终点就停止，并用读数计算 NaOH 浓度。',ask:'计算出的 NaOH 浓度如何变化？',options:['偏低','不变','偏高'],answer:0,reasons:['NaOH 的取样体积增大了','记录的酸体积偏小，按等物质的量关系反算的碱量偏少','反应系数发生了变化'],reason:1,explain:'c(NaOH)=c(HCl)×V(HCl)/V(NaOH)。标准酸浓度与碱取样体积固定，记录的酸体积偏小，因此计算的 NaOH 浓度偏低。',trap:'区分被测溶液的实际浓度和由实验读数算出的浓度。'},
 {id:'titration-bubble',topic:'titration',title:'尖嘴气泡消失',given:'仍用标准盐酸滴定固定体积 NaOH。开始读数时滴定管尖嘴有气泡，终点时气泡消失，尖嘴被酸液充满；终点判断正确，其他操作无误。',ask:'计算出的 NaOH 浓度如何变化？',options:['偏低','偏高','不变'],answer:1,reasons:['读数减少量包括填充尖嘴的酸，大于真正进入锥形瓶的酸体积','气泡使 NaOH 的取样体积增大','气泡消失意味着标准酸浓度变低'],reason:0,explain:'滴定管读数的体积减少量，包含了填充原气泡位置的酸液。那部分酸没有进入锥形瓶，故记录的酸体积偏大，计算的 NaOH 浓度偏高。',trap:'画清酸液去向：进入锥形瓶的量和滴定管读数的量并不总相等。'}
].map(q=>({...q,version:1}));
const byId=Object.fromEntries(questions.map(q=>[q.id,q]));
const validTime=t=>Number.isFinite(t)&&t>=0&&t<=8640000000000000;
const uid=()=>globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2);
const known=t=>topics.some(x=>x.id===t);
const choice=(a,i)=>Number.isInteger(i)&&i>=0&&i<a.length;
function empty(){return {schema:1,events:[],drafts:{},exposures:{},active:null};}
function normalize(raw){
 if(!raw||raw.schema!==1||!Array.isArray(raw.events))throw Error('独立检验记录格式无法读取');
 const s=empty(),seen=new Set();
 for(const e of raw.events){const q=byId[e?.qid];if(!q||typeof e.id!=='string'||!e.id||seen.has(e.id)||!validTime(e.at)||!choice(q.options,e.selected)||!choice(q.reasons,e.reason)||typeof e.hint!=='boolean')throw Error('独立检验记录不完整');seen.add(e.id);const exposureAt=validTime(e.exposureAt)&&e.exposureAt<=e.at?e.exposureAt:null;s.events.push({id:e.id,qid:q.id,topic:q.topic,at:e.at,selected:e.selected,reason:e.reason,answerCorrect:e.selected===q.answer,reasonCorrect:e.reason===q.reason,correct:e.selected===q.answer&&e.reason===q.reason,hint:e.hint||(exposureAt!==null&&e.at-exposureAt<DAY),exposureAt,version:1});}
 for(const t of topics){const d=raw.drafts?.[t.id],q=byId[d?.qid];if(q?.topic===t.id&&typeof d.id==='string'&&(!seen.has(d.id)||s.events.some(e=>e.id===d.id&&e.qid===d.qid)))s.drafts[t.id]={id:d.id,qid:d.qid,selected:choice(q.options,d.selected)?d.selected:null,reason:choice(q.reasons,d.reason)?d.reason:null,hint:d.hint===true};const at=raw.exposures?.[t.id];if(validTime(at))s.exposures[t.id]=at;}
 s.active=known(raw.active)?raw.active:null;return s;
}
function load(storage=localStorage){let raw;try{raw=storage.getItem(KEY);return raw?normalize(JSON.parse(raw)):empty();}catch(_){return {...empty(),recovery:raw||null,warning:'独立检验旧记录暂时无法读取，原文已保留。'};}}
function save(s,storage=localStorage){if(s.recovery){storage.setItem(KEY+'-recovery-'+Date.now(),s.recovery);delete s.recovery;}storage.setItem(KEY,JSON.stringify(s));}
function draft(s,topic,fresh=false){if(!known(topic))throw Error('检验专题不存在');if(!fresh&&s.drafts[topic])return s.drafts[topic];const history=s.events.filter(e=>e.topic===topic),count=q=>history.filter(e=>e.qid===q.id).length,last=q=>history.filter(e=>e.qid===q.id).reduce((m,e)=>Math.max(m,e.at),-1);const q=questions.filter(q=>q.topic===topic).sort((a,b)=>count(a)-count(b)||last(a)-last(b))[0];return s.drafts[topic]={id:uid(),qid:q.id,selected:null,reason:null,hint:false};}
function exposure(s,topic,now=Date.now()){if(!known(topic)||!validTime(now))throw Error('检验时间无效');s.exposures[topic]=Math.max(s.exposures[topic]||0,now);const d=s.drafts[topic];if(d&&!s.events.some(e=>e.id===d.id))d.hint=true;}
function submit(s,topic,now=Date.now()){
 const d=s.drafts[topic],q=byId[d?.qid];if(!q||q.topic!==topic)throw Error('请先打开检验题');const old=s.events.find(e=>e.id===d.id);if(old)return old;
 if(!choice(q.options,d.selected)||!choice(q.reasons,d.reason))throw Error('请同时选择判断结果和依据');if(!validTime(now))throw Error('作答时间无效');
 const at=s.exposures[topic],exposureAt=validTime(at)&&at<=now?at:null,e={id:d.id,qid:q.id,topic,at:now,selected:d.selected,reason:d.reason,answerCorrect:d.selected===q.answer,reasonCorrect:d.reason===q.reason,correct:d.selected===q.answer&&d.reason===q.reason,hint:d.hint||(exposureAt!==null&&now-exposureAt<DAY),exposureAt,version:1};s.events.push(e);return e;
}
function status(s,topic,now=Date.now()){
 const events=s.events.filter(e=>e.topic===topic).slice().sort((a,b)=>a.at-b.at),variants=new Set();let delayed=0,last=null,due=null,independent=0,lastDelayed=false;
 for(const e of events){lastDelayed=false;if(!e.correct||e.hint){delayed=0;variants.clear();due=e.at+(e.correct?DAY:600000);}else{independent++;variants.add(e.qid);if(last!==null&&e.at-Math.max(last,e.exposureAt||0)>=DAY){delayed++;lastDelayed=true;due=e.at+(delayed>=2?7:3)*DAY;}else if(due===null||due<=e.at)due=e.at+DAY;}last=e.at;}
 const latest=events.at(-1),verified=delayed>=2&&variants.size>=2;
 return {attempts:events.length,independent,delayed,lastDelayed,variants:variants.size,verified,due,dueNow:due!==null&&due<=now,label:!latest?'待检验':!latest.correct?'需要订正':verified?'已延迟验证':latest.hint?'已完成订正':delayed?'已独立复测':'已独立通过'};
}
return {KEY,DAY,topics,questions,byId,empty,normalize,load,save,draft,exposure,submit,status};
});
