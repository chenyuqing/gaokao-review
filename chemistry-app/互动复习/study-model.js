(function(r,f){const api=f();if(typeof module==='object'&&module.exports)module.exports=api;else r.ChemStudyModel=api;})(globalThis,()=>{
'use strict';
const empty=()=>({schema:1,checks:Object.create(null),view:{lane:'catalogue',mapId:'00',lessonId:null,query:'',group:'all'}});
function normalize(raw,data){
 if(!raw||raw.schema!==1||!raw.checks||typeof raw.checks!=='object')throw Error('学习记录格式暂无法读取');
 const s=empty();
 for(const l of data.lessons){const c=Object.hasOwn(raw.checks,l.id)?raw.checks[l.id]:null;if(c&&typeof c==='object'){const selected=Number.isInteger(c.selected)&&c.selected>=0&&c.selected<l.quiz.options.length?c.selected:null;s.checks[l.id]={selected,submitted:c.submitted===true&&selected!==null};}}
 const v=raw.view||{};if(['catalogue','maps','lesson'].includes(v.lane))s.view.lane=v.lane;
 if(data.maps.some(m=>m.id===v.mapId))s.view.mapId=v.mapId;
 if(data.lessons.some(l=>l.id===v.lessonId))s.view.lessonId=v.lessonId;
 if(s.view.lane==='lesson'&&!s.view.lessonId)s.view.lane='catalogue';
 if(typeof v.query==='string')s.view.query=v.query.slice(0,120);
 if(v.group==='all'||data.maps.some(m=>m.id===v.group&&m.id!=='00'))s.view.group=v.group;
 return s;
}
function load(storage,key,data){let raw;try{raw=storage.getItem(key);return {state:raw?normalize(JSON.parse(raw),data):empty(),warning:'',recovery:null};}catch{return {state:empty(),warning:'学习小练记录暂时无法读取，原记录仍保留。',recovery:raw||null};}}
function save(storage,key,loaded){if(loaded.recovery){storage.setItem(key+'.recovery.'+Date.now(),loaded.recovery);loaded.recovery=null;}storage.setItem(key,JSON.stringify(loaded.state));loaded.warning='';}
function choose(s,l,n){if(!Number.isInteger(n)||n<0||n>=l.quiz.options.length)throw Error('选项无效');const c=s.checks[l.id]||={selected:null,submitted:false};if(!c.submitted)c.selected=n;}
function submit(s,l){const c=s.checks[l.id];if(!Number.isInteger(c?.selected))throw Error('请先选择答案，再核对依据。');c.submitted=true;return c.selected===l.quiz.answer;}
return {empty,normalize,load,save,choose,submit};
});
