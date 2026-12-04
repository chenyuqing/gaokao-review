// Each new rating is a separate event. Legacy summaries provide the earliest known state.
const DAY_MS = 86400000;
const reviewIntervals = [1,3,7,14,30];
const legacySummary = new Map();
const ratingEvents = new Map();
const historyByCard = new Map();
// A durable reset also covers older ratings uploaded later by another device.
const clearedThrough = new Map();
let eventStore = null;
let studentDoc = null;
let cachePrefix = "chem-curve-v1:local:";
let curveFilter = "all", curveSearch = "", curveId = null, curveReturn = null;
function calendarDays(start,end) {
  return Math.round((Date.parse(end+"T00:00:00Z")-Date.parse(start+"T00:00:00Z"))/DAY_MS);
}
function plusDays(day,n) {
  return new Date(Date.parse(day+"T00:00:00Z")+n*DAY_MS).toISOString().slice(0,10);
}
function validDay(day) {
  if(typeof day!=="string" || !/^\d{4}-\d{2}-\d{2}$/.test(day))return false;
  const date=new Date(day+"T00:00:00Z");
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0,10)===day;
}
function validRating(r) {return Number.isInteger(r) && r>=0 && r<labels.length}
function cutoff(card) {
  return Math.max(clearedThrough.get("all")||0,clearedThrough.get(card)||0);
}
function clearedRating(event) {
  return event && event.kind!=="clear" && byId.has(event.card) && event.at<=cutoff(event.card);
}
function importLegacy(data) {
  for(const [id,rec] of Object.entries(data||{})){
    if(!byId.has(id) || cutoff(id) || !rec || !validDay(rec.day) || !validDay(rec.due) || !validRating(rec.last))continue;
    const base={day:rec.day,due:rec.due,streak:Math.max(0,Number(rec.streak)||0),last:rec.last};
    legacySummary.set(id,base);
    records[id]=base;
    historyByCard.set(id,[{...base,at:new Date(base.day+"T00:00:00").getTime(),legacy:true}]);
  }
}
function rememberEvent(id,event) {
  if(!event || clearedRating(event) || ratingEvents.has(id) || !byId.has(event.card) || !Number.isFinite(event.at) ||
     !validDay(event.day) || !validRating(event.rating))return false;
  ratingEvents.set(id,{...event,id});
  return true;
}
function rebuildHistory(cardId) {
  const events=[...ratingEvents.values()].filter(e=>e.card===cardId);
  const base=legacySummary.get(cardId);
  if(base)events.push({id:"",at:new Date(base.day+"T00:00:00").getTime(),legacy:true,...base});
  events.sort((a,b)=>a.at-b.at || a.id.localeCompare(b.id));
  const history=[];
  for(const event of events){
    const prev=history[history.length-1];
    if(event.legacy){history.push(event);continue}
    const streak=event.rating===2?Math.max(1,(prev?.streak||0)+(prev?.day===event.day?0:1)):0;
    const interval=event.rating===2?reviewIntervals[Math.min(streak-1,reviewIntervals.length-1)]:1;
    history.push({at:event.at,day:event.day,last:event.rating,streak,due:plusDays(event.day,interval)});
  }
  if(history.length){
    historyByCard.set(cardId,history);
    records[cardId]=history[history.length-1];
  }else{
    historyByCard.delete(cardId);
    delete records[cardId];
    ratedCards.delete(cardId);
  }
}
function applyClear(event) {
  if(event?.kind!=="clear" || !Number.isFinite(event.at) || event.at<=cutoff(event.card) ||
     (event.card!=="all" && !byId.has(event.card)))return false;
  clearedThrough.set(event.card,event.at);
  const affected=event.card==="all"?Object.keys(records):[event.card];
  for(const [id,rating] of ratingEvents)if(clearedRating(rating))ratingEvents.delete(id);
  for(const card of affected){
    legacySummary.delete(card);
    rebuildHistory(card);
  }
  return true;
}
function refreshCurveScreen() {
  if(section==="curve" && curveId)curveDetail(curveId);
  else if(section==="curve" && page.querySelector("#curve-results"))renderCurveResults();
  else if(section==="home")home();
}
function readCachedEvents() {
  const entries=[];
  if(!cachePrefix)return entries;
  if (window.AndroidReviews) {
    for (const [id, value] of Object.entries(JSON.parse(AndroidReviews.read()))) {
      entries.push([id, JSON.parse(value)]);
    }
  }
  for(let i=0;i<localStorage.length;i++){
    const key=localStorage.key(i);
    if(key?.startsWith(cachePrefix)){
      try{entries.push([key.slice(cachePrefix.length),JSON.parse(localStorage.getItem(key))])}catch{}
    }
  }
  return entries;
}
// WebView can defer localStorage writes past process shutdown. The Android
// host commits each review to its private journal before the card advances.
function persistReviewEvent(id, event) {
  const value = JSON.stringify(event);
  if (window.AndroidReviews) {
    if (!AndroidReviews.put(id, value)) throw new Error("复习记录写入失败");
  } else {
    localStorage.setItem(cachePrefix + id, value);
  }
}
function pruneLocalHistory() {
  const expired = [];
  for(const [id,event] of readCachedEvents()){
    if(clearedRating(event)){
      expired.push(id);
      localStorage.removeItem(cachePrefix+id);
    }
  }
  if(window.AndroidReviews && expired.length)AndroidReviews.remove(JSON.stringify(expired));
  if(window.claude)return;
  const summary=JSON.parse(localStorage.getItem("chem-study-v1")||"{}");
  const obsolete=Object.keys(summary).filter(id=>byId.has(id) && cutoff(id));
  if(obsolete.length){
    for(const id of obsolete)delete summary[id];
    localStorage.setItem("chem-study-v1",JSON.stringify(summary));
  }
}
async function pruneCloudHistory(saved,summary) {
  if(!clearedThrough.size)return;
  const oldFields=Object.keys(summary||{}).filter(id=>summary[id] && byId.has(id) && cutoff(id));
  if(oldFields.length)await studentDoc.update(Object.fromEntries(oldFields.map(id=>[id,null])));
  for(const doc of saved.docs){
    if(clearedRating(doc.data()))await eventStore.doc(doc.id).delete();
  }
}
async function initializeMemory() {
  let summary;
  if(window.claude){
    cachePrefix=null;
    const db=await claude.use("db"),user=await claude.use("user"),uid=user&&await user.id();
    if(!db || !uid){persistError="本次自评仅保留在当前页面。";return}
    cachePrefix="chem-curve-v1:"+uid+":";
    eventStore=db.collection("students/"+uid+"/reviews");
    studentDoc=db.doc("students/"+uid);
    const snapshot=await studentDoc.get();
    summary=snapshot.data();
  }else{
    summary=JSON.parse(localStorage.getItem("chem-study-v1")||"{}");
  }
  const changed=new Set();
  let cached=[];
  try{cached=readCachedEvents()}catch{}
  for(const [,event] of cached)applyClear(event);
  importLegacy(summary);
  for(const [id,event] of cached)if(rememberEvent(id,event))changed.add(event.card);
  if(eventStore){
    try{
      const saved=await eventStore.get();
      for(const doc of saved.docs)applyClear(doc.data());
      for(const doc of saved.docs){
        const event=doc.data();
        if(rememberEvent(doc.id,event))changed.add(event.card);
      }
      for(const [id,event] of cached){
        if(!ratingEvents.has(id))continue;
        await eventStore.doc(id).set(event);
        localStorage.removeItem(cachePrefix+id);
      }
      await pruneCloudHistory(saved,summary);
    }catch{persistError="部分历史记录等待同步，请稍后重新打开。"}
  }
  for(const cardId of changed)rebuildHistory(cardId);
  if(clearedThrough.size){try{pruneLocalHistory()}catch{}}
  if(eventStore){
    eventStore.where("kind","==","clear").onSnapshot(snapshot=>{
      let changed=false;
      for(const doc of snapshot.docs)if(applyClear(doc.data()))changed=true;
      if(changed)refreshCurveScreen();
    },()=>{});
  }
  window.addEventListener("storage",e=>{
    if(!cachePrefix || !e.key?.startsWith(cachePrefix) || !e.newValue)return;
    try{
      const event=JSON.parse(e.newValue);
      if(applyClear(event))refreshCurveScreen();
      else if(rememberEvent(e.key.slice(cachePrefix.length),event)){rebuildHistory(event.card);refreshCurveScreen()}
    }catch{}
  });
}
function newEventId(at) {
  const entropy=Array.from(crypto.getRandomValues(new Uint32Array(3)),n=>n.toString(36)).join("-");
  return at.toString(36)+"-"+entropy;
}
async function saveRating(card,rating) {
  const at=Math.max(Date.now(),cutoff(card)+1);
  const id=newEventId(at);
  const event={card,at,day:localDay(),rating};
  let cached=false;
  if(cachePrefix){
    try{persistReviewEvent(id,event);cached=true}catch{}
  }
  if(eventStore){
    try{
      await eventStore.doc(id).set(event);
      if(cached){try{localStorage.removeItem(cachePrefix+id)}catch{}}
    }catch(error){
      if(!cached)throw error;
      persistError="自评已保存在此设备，重新打开时会再同步。";
    }
  }else if(!cached){
    throw new Error("无法保存自评");
  }
  if(rememberEvent(id,event))rebuildHistory(card);
}
async function clearCurves(card) {
  let at=Date.now();
  for(const event of ratingEvents.values()){
    if(card==="all" || event.card===card)at=Math.max(at,event.at);
  }
  const event={kind:"clear",card,at};
  const id="clear-"+newEventId(at);
  if(eventStore)await eventStore.doc(id).set(event);
  if(cachePrefix){
    try{persistReviewEvent(id,event)}
    catch(error){if(!eventStore)throw error}
  }
  applyClear(event);
  // The reset is already durable. Interrupted cleanup is retried on the next load.
  try{pruneLocalHistory()}catch{}
  if(eventStore){
    try{
      const [saved,student]=await Promise.all([eventStore.get(),studentDoc.get()]);
      await pruneCloudHistory(saved,student.data());
    }catch{} 
  }
}
const clearDialog=document.querySelector("#clear-curves-dialog");
function confirmCurveClear(card) {
  const all=card==="all", count=all?historyByCard.size:historyByCard.get(card)?.length;
  if(!count)return;
  clearDialog.querySelector("h2").textContent=all?"清空全部曲线？":"清空本题曲线？";
  clearDialog.querySelector(".clear-description").textContent=(all?
    "将清空全部 "+count+" 个已记录知识点的自评历史和复习日期，包括当前筛选以外的知识点。":
    "将清空「"+byId.get(card).name+"」的 "+count+" 次自评记录和复习日期。")+"清空后无法撤销。";
  clearDialog.querySelector("[role=status]").textContent="";
  clearDialog.dataset.scope=card;
  clearDialog.showModal();
}
const clearConfirm=clearDialog.querySelector("[data-confirm-clear]");
const clearCancel=clearDialog.querySelector("[data-cancel-clear]");
clearCancel.onclick=()=>clearDialog.close();
clearDialog.addEventListener("cancel",e=>{if(clearConfirm.disabled)e.preventDefault()});
clearConfirm.onclick=async()=>{
  const scope=clearDialog.dataset.scope;
  clearConfirm.disabled=clearCancel.disabled=true;
  const status=clearDialog.querySelector("[role=status]");
  status.textContent="正在清空…";
  try{
    await clearCurves(scope);
    clearDialog.close();
    refreshCurveScreen();
    const feedback=page.querySelector(".clear-feedback");
    if(feedback)feedback.textContent=scope==="all"?"已清空全部曲线。":"已清空本题曲线。";
  }catch{
    status.textContent="未能保存清空操作，请重试。";
  }finally{
    clearConfirm.disabled=clearCancel.disabled=false;
  }
};
function curveList(reset=false) {
  if(reset){curveSearch="";curveFilter="all"}
  curveId=null;
  curveReturn=null;
  show("curve",'<header class="curve-head"><h1>记忆曲线</h1><button class="curve-clear" data-clear-curves="all">清空全部曲线</button></header><dl class="curve-summary"></dl><p class="clear-feedback" role="status"></p>'+
    '<input id="curve-search" type="search" aria-label="搜索知识点" placeholder="搜索知识点、题型或编号">'+
    '<div class="seg curve-tabs">'+[["all","全部"],["studied","已记录"],["due","待复习"]].map(([k,label])=>
      '<button data-curve-filter="'+k+'" aria-pressed="'+(k===curveFilter)+'">'+label+'</button>').join("")+'</div>'+
    '<div id="curve-results"></div>');
  const input=page.querySelector("#curve-search");
  input.value=curveSearch;
  input.oninput=()=>{curveSearch=input.value;renderCurveResults()};
  renderCurveResults();
}
function renderCurveResults() {
  const today=localDay();
  const recorded=cards.filter(c=>records[c.id]);
  const due=recorded.filter(c=>records[c.id].due<=today);
  page.querySelector("[data-clear-curves]").disabled=!recorded.length;
  page.querySelector(".curve-summary").innerHTML = [["知识点",cards.length],["已有记录",recorded.length],["待复习",due.length]].map(
    ([label,value])=>'<div><dt>'+label+'</dt><dd>'+value+'</dd></div>'
  ).join("");
  const q=curveSearch.trim().toLowerCase();
  const source=curveFilter==="studied"?recorded:curveFilter==="due"?due:cards;
  const rank=c=>!records[c.id]?2:records[c.id].due<=today?0:1;
  const matches=source.filter(c=>(c.name+" "+c.id+" "+c.group+" "+c.q).toLowerCase().includes(q))
    .sort((a,b)=>rank(a)-rank(b) || (records[a.id]?.due||"").localeCompare(records[b.id]?.due||"") || a.id.localeCompare(b.id));
  page.querySelector("#curve-results").innerHTML=matches.map(c=>{
    const r=records[c.id], count=historyByCard.get(c.id)?.length||0;
    const state=!r?"尚未自评":r.due<=today?"待复习":r.due.slice(5).replace("-","/")+" 复习";
    return '<button class="row listrow curve-row" data-point="'+c.id+'"><span class="label"><strong>'+esc(c.name)+'</strong><small>'+c.id+' · '+esc(c.group)+(count?" · "+count+" 次记录":"")+'</small></span><span class="curve-status">'+state+' ›</span></button>';
  }).join("") || '<p class="curve-empty">'+(q?'没有找到匹配的知识点。':curveFilter==="due"?'今天没有到期的知识点。':'完成一次卡片自评后，可以在这里查看记录。')+'</p>';
}
const chartLevels=[0.18,0.55,0.94];
function estimatedLevel(point,time) {
  const days=Math.max(0,time-point.at)/DAY_MS;
  const interval=Math.max(1,calendarDays(point.day,point.due));
  return chartLevels[point.last]*Math.pow(0.5,days/(interval*2));
}
function chartDate(at) {
  const date=new Date(at);
  return (date.getMonth()+1)+"/"+date.getDate();
}
function memoryChart(points) {
  const first=points[0].at,last=points[points.length-1],now=Math.max(last.at,Date.now());
  const dueAt=new Date(last.due+"T00:00:00").getTime();
  const end=Math.max(now+DAY_MS*2,dueAt),left=35,right=303,top=18,bottom=125;
  const x=t=>left+(t-first)/(end-first)*(right-left), y=strength=>bottom-strength*(bottom-top);
  const xy=(t,v)=>x(t).toFixed(2)+" "+y(v).toFixed(2);
  function segment(p,from,to){
    const pieces=Math.max(1,Math.ceil((x(to)-x(from))/3));
    const path=["M"+xy(from,estimatedLevel(p,from))];
    for(let j=1;j<=pieces;j++){const t=from+(to-from)*j/pieces;path.push("L"+xy(t,estimatedLevel(p,t)))}
    return path.join(" ");
  }
  const paths=points.map((p,i)=>{
    const next=points[i+1];
    let path=segment(p,p.at,next?.at??now);
    if(next)path+=" L"+xy(next.at,chartLevels[next.last]);
    return '<path d="'+path+'" class="curve-past"/>';
  }).join("");
  const dots=points.map(p=>'<circle cx="'+x(p.at)+'" cy="'+y(chartLevels[p.last])+'" r="3.2"><title>'+p.day+' · '+labels[p.last]+'</title></circle>').join("");
  const guides=[["强",1],["中",0.5],["弱",0]].map(([s,v])=>'<text x="8" y="'+(y(v)+4)+'">'+s+'</text><path class="grid" d="M35 '+y(v)+' H303"/>').join("");
  return '<figure class="curve-plot"><figcaption>根据自评估算的记忆趋势</figcaption><svg viewBox="0 0 320 157" role="img" aria-label="从 '+points[0].day+' 起的自评和记忆趋势估计">'+
    guides+paths+'<path class="curve-future" d="'+segment(last,now,end)+'"/>'+dots+
    '<text x="35" y="149">'+chartDate(first)+'</text><text x="303" y="149" text-anchor="end">'+chartDate(end)+'</text></svg>'+
    '<div class="curve-key"><span>● 自评</span><span>━ 历史估计</span><span>┄ 未来估计</span></div></figure>';
}
function curveDetail(id) {
  const card=byId.get(id);if(!card)return curveList();
  curveId=id;
  const history=historyByCard.get(id)||[],latest=history[history.length-1];
  let content='<div class="top curve-head"><button data-curve-back class="back">‹　'+(curveReturn?'返回卡片':'全部知识点')+'</button>'+
    '<button class="curve-clear" data-clear-curves="'+card.id+'" '+(latest?'':'disabled')+'>清空本题曲线</button></div><p class="clear-feedback" role="status"></p>'+
    '<p class="eyebrow">'+esc(card.group)+' · '+card.id+'</p><h1 class="curve-title">'+esc(card.name)+'</h1>';
  if(latest){
    content+='<p class="fine">此处仅展示自评与复习安排，不作为独立作答证据。</p>'+memoryChart(history)+'<div class="curve-facts"><div><small>最近自评</small><strong>'+labels[latest.last]+'</strong></div>'+
      '<div><small>下次复习</small><strong>'+esc(latest.due)+'</strong></div></div>';
  }else{
    content+='<div class="curve-empty-card"><h2>还没有自评记录</h2><p>复习这个知识点并完成首次自评后，这里会出现你的曲线。</p></div>';
  }
  content+='<button class="primary curve-practice" data-curve-practice="'+card.id+'">复习这个知识点</button>';
  if(latest){
    content+='<div class="sectionhead"><h2>自评记录</h2><span>'+history.length+' 次</span></div>'+
      [...history].reverse().map(p=>{
        const time=p.legacy?'旧版记录':new Date(p.at).toLocaleTimeString("zh-CN",{hour:"2-digit",minute:"2-digit",hour12:false});
        return '<div class="curve-entry"><span>'+esc(p.day)+' <small>'+esc(time)+'</small></span><strong>'+labels[p.last]+'</strong></div>';
      }).join("")+'<details><summary>曲线怎样估算？</summary><p>圆点对应三档自评。两次自评之间按指数衰减示意，复习间隔越长，曲线下降越慢。虚线显示未来的估计走势。自评记录保留每次选择的结果。</p></details>';
  }
  if(persistError)content+='<p class="fine spacer" role="status">'+esc(persistError)+'</p>';
  show("curve",content);
}
