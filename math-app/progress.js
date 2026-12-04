/* Versioned local learning data. No scores or timestamps are invented during migration. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.MathProgress = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const Learning = typeof module === 'object' && module.exports ? require('./learning-model.js') : globalThis.MathLearning;
  const Mock = typeof module === 'object' && module.exports ? require('./mock-model.js') : globalThis.MathMock;
  const Visual = typeof module === 'object' && module.exports ? require('./visual-model.js') : globalThis.MathVisual;
  const KEY = 'gaokao-math-progress-v2', LEGACY_KEY = 'gaokao-math-progress-v1';
  const object = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  const number = v => Math.max(0, Number.isFinite(Number(v)) ? Number(v) : 0);
  const day = (date = Date.now()) => { const d = new Date(date); return [d.getFullYear(), String(d.getMonth()+1).padStart(2,'0'), String(d.getDate()).padStart(2,'0')].join('-'); };
  const addDays = (value, n) => { const d = new Date(value + 'T12:00:00'); d.setDate(d.getDate()+n); return day(d); };
  const uid = () => typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
  function empty() {
    return {schema:2,learning:Learning.fresh(),mock:Mock.fresh(),visual:Visual.fresh(),answerSeenAt:{},records:[],mistakes:{},completed:{},lessonProgress:{},drafts:{},lastLesson:'sets-operations',book:{lastUnit:null,lastVolume:'main',lastPage:7,mode:'full',view:'typeset',positionVolumes:{},positions:{},completed:{},notes:{},bookmarks:[]},settings:{dailyMinutes:20,targetScore:null},deferred:{},plans:{},activeExam:null,examHistory:[],legacy:{attempts:0,correct:0,wrong:0,mistakes:[],completed:{}},session:null};
  }
  function validRecord(r) {
    return r && typeof r.id === 'string' && typeof r.questionId === 'string' && typeof r.chapterId === 'string' &&
      typeof r.lessonId === 'string' && typeof r.correct === 'boolean' && Number.isFinite(Date.parse(r.submittedAt));
  }
  function normalize(value) {
    const input = object(value), s = empty();
    if (input.schema !== 2) throw Error('不支持的学习记录格式');
    s.learning=Learning.normalize(input.learning);
    s.mock=Mock.normalize(input.mock);
    s.visual=Visual.normalize(input.visual);
    const ids = new Set();
    s.records = (Array.isArray(input.records) ? input.records : []).filter(validRecord).filter(r => !ids.has(r.id) && ids.add(r.id)).map(r => ({...r,elapsedMs:number(r.elapsedMs),day:day(r.submittedAt),hintUsed:r.hintUsed!==false,error:String(r.error||'')}));
    s.completed = {...object(input.completed)};
    for (const [id,progress] of Object.entries(object(input.lessonProgress))) {
      const p=object(progress);
      s.lessonProgress[id]={stage:['concept','worked','quiz'].includes(p.stage)?p.stage:'concept',steps:Math.floor(number(p.steps))};
    }
    for (const [key,due] of Object.entries(object(input.deferred))) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(due)) s.deferred[key]=due;
    }
    for (const [date,tasks] of Object.entries(object(input.plans))) {
      if (!Array.isArray(tasks)) continue;
      const keys=new Set();
      s.plans[date]=tasks.filter(t=>t&&['lesson','question','book'].includes(t.kind)&&typeof t.id==='string').map(t=>({kind:t.kind,id:t.id,key:t.kind+':'+t.id})).filter(t=>!keys.has(t.key)&&keys.add(t.key));
    }
    const book=object(input.book),volumePages={main:264,'practice-a':112,'practice-b':112,answers:160,extension:48,innovation:272};
    const lastVolume=Object.hasOwn(volumePages,book.lastVolume)?book.lastVolume:'main';
    const bookmarkKeys=(Array.isArray(book.bookmarks)?book.bookmarks:[]).map(p=>typeof p==='number'?'main:'+p:p).filter(key=>{if(typeof key!=='string')return false;const [v,p]=key.split(':');return Object.hasOwn(volumePages,v)&&/^\d+$/.test(p)&&Number(p)>=1&&Number(p)<=volumePages[v];});
    s.book={lastUnit:typeof book.lastUnit==='string'?book.lastUnit:null,lastVolume,lastPage:Number.isInteger(book.lastPage)&&book.lastPage>=1&&book.lastPage<=volumePages[lastVolume]?book.lastPage:1,mode:['full','left','center','right','zoom'].includes(book.mode)?book.mode:'full',view:book.view==='scan'?'scan':'typeset',positionVolumes:{},positions:{},completed:{...object(book.completed)},notes:{},bookmarks:[...new Set(bookmarkKeys)]};
    for(const [id,p] of Object.entries(object(book.positions)))if(Number.isInteger(p)&&p>=1&&p<=272)s.book.positions[id]=p;
    for(const [id,v] of Object.entries(object(book.positionVolumes)))if(Object.hasOwn(volumePages,v))s.book.positionVolumes[id]=v;
    for(const [id,note] of Object.entries(object(book.notes)))if(typeof note==='string')s.book.notes[id]=note.slice(0,4000);
    s.lastLesson = typeof input.lastLesson === 'string' ? input.lastLesson : s.lastLesson;
    s.answerSeenAt={};
    for(const [id,at] of Object.entries(object(input.answerSeenAt)))if(typeof at==='number'&&Number.isFinite(at)&&at>=0)s.answerSeenAt[id]=at;
    const settings = object(input.settings);
    s.settings = {dailyMinutes:[10,20,30,45,60].includes(settings.dailyMinutes) ? settings.dailyMinutes : 20,
      targetScore:Number.isInteger(settings.targetScore) && settings.targetScore>0 && settings.targetScore<=150 ? settings.targetScore : null};
    s.legacy = {...s.legacy,...object(input.legacy)};
    s.legacy.attempts=number(s.legacy.attempts);s.legacy.correct=number(s.legacy.correct);s.legacy.wrong=number(s.legacy.wrong);
    s.legacy.mistakes=Array.isArray(s.legacy.mistakes)?s.legacy.mistakes:[];
    for (const [id,m] of Object.entries(object(input.mistakes))) {
      if (!m || typeof m !== 'object' || m.questionId !== id) continue;
      s.mistakes[id] = {...m,error:String(m.error||''),streak:number(m.streak),status:m.status==='consolidated'?'consolidated':'pending',attemptIds:Array.isArray(m.attemptIds)?m.attemptIds:[],due:/^\d{4}-\d{2}-\d{2}$/.test(m.due)?m.due:day()};
      if(m.ruleVersion!==2){
        const history=s.records.filter(r=>r.questionId===id).sort((a,b)=>Date.parse(a.submittedAt)-Date.parse(b.submittedAt));
        let streak=0,previous=null;
        for(const r of history){if(!r.correct||r.hintUsed)streak=0;else if(previous&&Date.parse(r.submittedAt)-Date.parse(previous.submittedAt)>=86400000)streak++;previous=r;}
        Object.assign(s.mistakes[id],{ruleVersion:2,streak,status:streak>=2?'consolidated':'pending'});
        if(m.status==='consolidated'&&streak<2)s.mistakes[id].due=day();
      }
    }
    for (const [id,d] of Object.entries(object(input.drafts))) {
      if (!d || typeof d.id!=='string' || d.questionId!==id) continue;
      s.drafts[id] = {...d,selected:Number.isInteger(d.selected)?d.selected:null,elapsedMs:number(d.elapsedMs),hintUsed:Boolean(d.hintUsed)};
    }
    const exam = input.activeExam;
    if (exam && typeof exam.id==='string' && typeof exam.paperId==='string' && Number.isFinite(exam.deadline) && Number.isFinite(exam.startedAt)) {
      s.activeExam = {...exam,answers:{...object(exam.answers)},flags:Array.isArray(exam.flags)?exam.flags:[],index:Math.max(0,Math.floor(number(exam.index)))};
    }
    s.examHistory=(Array.isArray(input.examHistory)?input.examHistory:[]).filter(e=>e && typeof e.id==='string' && Number.isFinite(e.finishedAt));
    s.session = object(input.session);
    return s;
  }
  function load(storage) {
    storage = storage || localStorage;
    let raw = null;
    try {
      raw = storage.getItem(KEY);
      if (raw) return normalize(JSON.parse(raw));
      const old = JSON.parse(storage.getItem(LEGACY_KEY) || '{}');
      const s = empty();
      s.legacy = {attempts:number(old.attempts),correct:number(old.correct),wrong:number(old.wrong),mistakes:Array.isArray(old.mistakes)?old.mistakes:[],completed:object(old.completed)};
      s.completed={...s.legacy.completed};
      s.lastLesson=typeof old.lastLesson==='string'?old.lastLesson:s.lastLesson;
      if(s.legacy.mistakes.length) {
        const last=s.legacy.mistakes.at(-1), id='sets-complement-01';
        s.mistakes[id]={questionId:id,firstAt:null,lastAt:null,error:String(last.error||'未标记'),due:day(),streak:0,status:'pending',attemptIds:[],legacy:true};
      }
      return s;
    } catch (error) {
      const s=empty();s.loadWarning='旧记录暂时无法读取，原始数据已保留。';
      if(raw)s.recovery={raw,key:KEY};
      return s;
    }
  }
  function save(s, storage) {
    storage = storage || localStorage;
    if(s.recovery) {
      storage.setItem(s.recovery.key+'-recovery-'+Date.now(),s.recovery.raw);
      delete s.recovery;
    }
    storage.setItem(KEY,JSON.stringify(s));
  }
  function submit(s,q,d,{now=Date.now(),mode='practice',examId=null}={}) {
    if(!d || !d.id || d.questionId!==q.id)throw Error('题目记录不匹配');
    const existing=s.records.find(r=>r.id===d.id);if(existing)return existing;
    const selected=Number.isInteger(d.selected)&&d.selected>=0&&d.selected<q.options.length?d.selected:null;
    const r={id:d.id,questionId:q.id,lessonId:q.lessonId,chapterId:q.chapterId,selected,correct:selected!==null&&q.options[selected].correct===true,
      submittedAt:new Date(now).toISOString(),day:day(now),elapsedMs:number(d.elapsedMs),hintUsed:Boolean(d.hintUsed)||(s.answerSeenAt?.[q.id]!==undefined&&now-s.answerSeenAt[q.id]<86400000),error:'',mode,examId};
    const previous=s.records.filter(a=>a.questionId===q.id).at(-1);
    s.records.push(r);
    let m=s.mistakes[q.id];
    if(!r.correct) {
      m=m||{questionId:q.id,firstAt:r.submittedAt,attemptIds:[]};
      Object.assign(m,{lastAt:r.submittedAt,error:m.error||'',due:addDays(r.day,1),streak:0,status:'pending',ruleVersion:2});
      s.mistakes[q.id]=m;
    } else if(m) {
      const delayed=previous&&now-Date.parse(previous.submittedAt)>=86400000;
      m.streak=r.hintUsed?0:number(m.streak)+(delayed?1:0);
      m.status=m.streak>=2?'consolidated':'pending';
      if(delayed||r.hintUsed||m.due<=r.day)m.due=addDays(r.day,m.streak>=2?7:1);
      m.ruleVersion=2;
    }
    if(m)m.attemptIds.push(r.id);
    return r;
  }
  function setError(s,id,error) {
    const r=s.records.find(a=>a.id===id);if(!r)return;
    r.error=String(error);
    if(s.mistakes[r.questionId])s.mistakes[r.questionId].error=r.error;
  }
  function summary(s,{since}={}) {
    const records=s.records.filter(r=>!since||r.day>=since), correct=records.filter(r=>r.correct).length;
    const independent=records.filter(r=>!r.hintUsed), independentCorrect=independent.filter(r=>r.correct).length;
    const timed=records.filter(r=>r.mode!=='exam');
    return {records,total:records.length,correct,accuracy:records.length?Math.round(correct/records.length*100):null,
      independent:independent.length,independentCorrect,independentAccuracy:independent.length?Math.round(independentCorrect/independent.length*100):null,
      elapsedMs:timed.reduce((n,r)=>n+r.elapsedMs,0),timed:timed.length};
  }
  function dueMistakes(s,today=day()) { return Object.values(s.mistakes).filter(m=>m.due<=today); }
  function setBookRead(s,id,read,today=day()) {
    if(read){s.book.completed[id]={day:today};delete s.deferred['book:'+id];}
    else delete s.book.completed[id];
  }
  function planTasks(s,{units,lessons,questions},today=day()) {
    const catalogs={book:new Map(units.map(u=>[u.id,u])),lesson:new Map(lessons.map(l=>[l.id,l])),question:new Map(questions.map(q=>[q.id,q]))};
    const valid=t=>Boolean(t&&catalogs[t.kind]?.has(t.id));
    const completed=t=>t.kind==='book'?s.book.completed[t.id]:t.kind==='lesson'?s.completed[t.id]:null;
    let changed=false;
    // Repair deferrals saved by older versions, including already cached daily plans.
    for(const key of Object.keys(s.deferred)){
      const [kind,id]=key.split(':');if(completed({kind,id})){delete s.deferred[key];changed=true;}
    }
    const previous=s.plans[today],tasks=(previous||[]).filter(t=>{
      const done=completed(t);return valid(t)&&(!done||done.day>=today);
    });
    if(!previous||tasks.length!==previous.length){
      const add=(kind,id)=>{const key=kind+':'+id;if(valid({kind,id})&&!tasks.some(t=>t.key===key))tasks.push({key,kind,id});};
      for(const [key,due] of Object.entries(s.deferred))if(due<=today){const [kind,id]=key.split(':');add(kind,id);}
      dueMistakes(s,today).forEach(m=>add('question',m.questionId));
      units.filter(u=>u.volumeId==='main'&&u.kind==='lecture'&&!s.book.completed[u.id]).forEach(u=>add('book',u.id));
      if(!tasks.length)questions.slice(0,3).forEach(q=>add('question',q.id));
      s.plans[today]=tasks.slice(0,Math.max(1,Math.floor(s.settings.dailyMinutes/10)));changed=true;
    }
    return {tasks:s.plans[today],changed};
  }
  function startExam(s,p,now=Date.now()) {
    if(s.activeExam&&!s.activeExam.submittedAt)return s.activeExam;
    return s.activeExam={id:uid(),paperId:p.id,startedAt:now,deadline:now+p.minutes*60000,answers:{},index:0,flags:[],submittedAt:null};
  }
  const examRemaining=(e,now=Date.now())=>Math.max(0,Math.ceil((e.deadline-now)/1000));
  function finishExam(s,p,questions,now=Date.now()) {
    const e=s.activeExam;if(!e||e.paperId!==p.id)throw Error('考试记录不匹配');
    const old=s.examHistory.find(h=>h.id===e.id);if(old)return old;
    const result={id:e.id,paperId:p.id,startedAt:e.startedAt,finishedAt:now,durationMs:Math.min(Math.max(0,now-e.startedAt),p.minutes*60000),total:p.questionIds.length,correct:0,attemptIds:[]};
    for(const id of p.questionIds) {
      const q=questions.find(q=>q.id===id);if(!q)throw Error('试卷题目缺失');
      const r=submit(s,q,{id:e.id+':'+id,questionId:id,selected:e.answers[id]??null,elapsedMs:0,hintUsed:false},{now,mode:'exam',examId:e.id});
      if(r.correct)result.correct++;result.attemptIds.push(r.id);
    }
    e.submittedAt=new Date(now).toISOString();result.score=result.correct*p.pointsPerQuestion;result.maxScore=result.total*p.pointsPerQuestion;
    s.examHistory.push(result);return result;
  }
  return {KEY,LEGACY_KEY,empty,normalize,load,save,day,addDays,uid,submit,setError,summary,dueMistakes,setBookRead,planTasks,startExam,examRemaining,finishExam};
});
