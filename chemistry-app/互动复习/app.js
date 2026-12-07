const page = document.querySelector("#page");
const nav = document.querySelector("nav");
const byId = new Map(cards.map(card=>[card.id,card]));
const categories = [...new Set(cards.map(card=>card.group))];
const categoryIcons = ["◇","⇄","⌬","Δ","⇌"];
const labels=["没想起","漏了要点","自评能答出"];
const specialOrder=["02-12","01-23","03-32","04-01","05-01","01-01","02-01","03-01"];
const ordered=[...specialOrder.map(id=>byId.get(id)),...cards.filter(c=>!specialOrder.includes(c.id))];
let records={},persistError="",queue=[],index=0,origin="home",section="",modelKey="lac",viewer=null,lab,returnToReview=false;
const revealedCards = new Set();
let ratedCards = new Set();
const sessionSize = 8;
let roundActivity=null;
const esc=s=>String(s).replace(/[&<>"']/g,k=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[k]));
const buttons=(values,attr)=>values.map((v,i)=>'<button data-'+attr+'="'+i+'">'+esc(v)+'</button>').join("");
const localDay=(offset=0)=>{const d=new Date();d.setDate(d.getDate()+offset);return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-")};
const params=new URLSearchParams(location.search);
document.body.classList.toggle("export",params.has("frame"));
function dueQueue(){
  const today=localDay(),done=Object.values(records).filter(x=>x.day===today).length;
  const due=ordered.filter(c=>records[c.id]?.due<=today).sort((a,b)=>records[a.id].due.localeCompare(records[b.id].due));
  return [...due,...ordered.filter(c=>!records[c.id])].slice(0,Math.min(sessionSize,Math.max(due.length,sessionSize-done,0)));
}
function show(screen,markup){
  if(stopLabView){stopLabView();stopLabView=null}
  if(viewer){viewer.dispose();viewer=null}
  section=screen;
  page.classList.toggle("review-card",screen==="question" || screen==="answer");
  page.innerHTML=(returnToReview&&(screen==="lab"||screen==="mol")?'<div class="top"><button class="back" data-return-review>‹　返回本题解析</button></div>':"")+markup;
  if(screen==='lab'&&page.querySelector('.bench-controls,.bench-actions,[data-sight]')){for(const id of (interactiveSources[benchKey]?.cardIds||[]))ChemChecks.cardExposure(id);}
  if(!['home','tutor','about'].includes(screen))page.insertAdjacentHTML("beforeend",'<button class="tutor-help" data-go="tutor" aria-label="疑问：就当前内容询问化学助教" title="问助教">?</button>');
  const activeTab=["curve","mol","lab","tutor"].includes(screen)?screen:"home";
  nav.innerHTML = [["home","复习"],["mol","分子"],["tutor","助教"],["lab","实验"],["curve","记忆曲线"]].map(([id,title]) =>
    '<button data-go="'+id+'" '+(id===activeTab?'aria-current="page"':'')+'>'+studyIcon(id)+title+'</button>'
  ).join("");
  page.querySelectorAll('.teach-unit[open][data-check-cards]').forEach(el=>el.dataset.checkCards.split(',').forEach(id=>ChemChecks.cardExposure(id)));
  page.scrollTop=0;
  window.scrollTo(0,0);
}
function mast(k,title,stamp){return '<header class="mast"><div><div class="eyebrow">'+k+'</div><h1>'+title+'</h1></div><div class="stamp" aria-hidden="true"><small>'+stamp[0]+'</small>'+stamp[1]+'</div></header>'}
function studyIcon(key) {
  if(key==="tutor")return '<img class="tutor-tab-avatar" src="'+Tutor.avatar()+'" alt="">';
  return '<span aria-hidden="true" class="study-icon icon-'+key+'"></span>';
}
function studyShortcuts() {
  const items=[["topics","考点专题"],["mol","分子结构"],["lab","化学实验"],["curve","记忆曲线"]];
  return '<div class="shortcuts">'+items.map(([key,title])=>
    '<button data-go="'+key+'"><span class="shortcut-color">'+studyIcon(key)+'</span>'+title+'</button>'
  ).join("")+'</div>';
}
function home(){
  const due=dueQueue(),n=due.filter(c=>records[c.id]).length;
  const overdue = Object.values(records).filter(record=>record.due<=localDay()).length;
  const date=new Intl.DateTimeFormat("zh-CN",{month:"long",day:"numeric",weekday:"long"}).format(new Date());
  const hero='<section class="hero"><div class="daily-copy"><h2>今日复习</h2>'+
    '<strong>'+due.length+'<small>题</small></strong><p class="fine">'+n+' 题待巩固 · '+(due.length-n)+' 道新题'+
    (overdue>n?' · 另有 '+(overdue-n)+' 题到期':'')+'</p>'+
    '<button data-daily class="start">'+(due.length?'开始复习　→':'查看题库　↓')+'</button></div></section>';
  const groups=categories.map((name,i)=>
    '<button class="row" data-group="'+i+'"><span class="tagicon" aria-hidden="true">'+(categoryIcons[i]||'▤')+'</span>'+
    '<span class="label">'+esc(name)+'</span><span class="num">'+cards.filter(c=>c.group===name).length+' 题</span><span class="chev">›</span></button>'
  ).join("");
  show("home",mast(date,"化学复习",["06","C"])+
    '<button class="app-version" data-go="about" data-app-version aria-label="查看版本与关于">'+esc(AppInfo.label())+'　›</button>'+hero+ChemStudy.entry()+studyShortcuts()+ChemChecks.entry()+
    '<div class="sectionhead" id="topics"><h2>按题型练习</h2><span>共 '+cards.length+' 题</span></div>'+
    '<div class="group-list">'+groups+'</div>'+resources(galleryLink()+equationLink())+
    (persistError?'<p class="fine spacer">'+esc(persistError)+'</p>':''));
}
function library(i){const g=categories[i];origin=i;show("list",'<div class="top"><button class="back" data-go="home">‹　复习首页</button></div>'+mast('题库',g,[(categoryIcons[i]||'▤'),'·'])+cards.filter(c=>c.group===g).map(c=>'<button class="row listrow" data-card="'+c.id+'"><span class="label"><span class="fine">'+c.id+'</span>'+esc(c.name)+'</span>›</button>').join(""))}
function start(items,pos=0){
  queue=items;
  index=pos;
  revealedCards.clear();
  ratedCards = new Set();
  review(false);
}
function startCategory(card){
  origin=categories.indexOf(card.group);
  const items=cards.filter(item=>item.group===card.group);
  start(items,items.indexOf(card));
}
function moveCard(step){
  const next=index+step;
  if(next<0 || next>=queue.length)return;
  index=next;
  review(revealedCards.has(queue[index].id));
}
let swipeStart=null;
page.addEventListener("touchstart",event=>{
  swipeStart=null;
  if(!page.classList.contains("review-card") || event.touches.length!==1 ||
     event.target.closest("a, button, input, textarea, select, summary"))return;
  const touch=event.touches[0];
  swipeStart={x:touch.clientX,y:touch.clientY,id:touch.identifier};
},{passive:true});
page.addEventListener("touchmove",event=>{
  if(!swipeStart)return;
  const touch=event.touches[0];
  const dy=Math.abs(touch.clientY-swipeStart.y);
  if(event.touches.length!==1 || (dy>20 && dy>Math.abs(touch.clientX-swipeStart.x)))swipeStart=null;
},{passive:true});
page.addEventListener("touchcancel",()=>{swipeStart=null},{passive:true});
page.addEventListener("touchend",event=>{
  const start=swipeStart;
  swipeStart=null;
  const touch=event.changedTouches[0];
  if(!start || touch.identifier!==start.id || event.touches.length || slideDialog.open)return;
  const dx=touch.clientX-start.x, dy=touch.clientY-start.y;
  if(Math.abs(dx)>=55 && Math.abs(dx)>1.5*Math.abs(dy)){
    if(event.cancelable)event.preventDefault();
    moveCard(dx<0?1:-1);
  }
},{passive:false});
function review(revealed){
  const c=queue[index];if(!c)return home();
  if(revealed){revealedCards.add(c.id);ChemChecks.cardExposure(c.id);}
  const special=c.id==="02-12";
  const top='<div class="top"><button data-back class="back">‹　'+(origin==="home"?'今日复习':origin==="curve"?'记忆曲线':origin==="unit"?'本组考点':origin==="activity"?'返回互动练习':origin==='study'?'返回知识讲解':esc(c.group))+'</button>'+
    '<div class="card-pager" role="group" aria-label="切换题目">'+
    '<button data-step="-1" '+(index===0?'disabled':'')+'>‹ 上一题</button>'+
    '<span aria-live="polite">'+(index+1)+' / '+queue.length+'</span>'+
    '<button data-step="1" '+(index===queue.length-1?'disabled':'')+'>下一题 ›</button></div></div>'+
    '<div class="track"><i style="width:'+((index+1)/queue.length*100)+'%"></i></div>';
  const curveLink='<button class="curve-shortcut" data-card-curve="'+c.id+'">查看本题记忆曲线　›</button>';
  let body='';
  if(!revealed){
    body='<div class="eyebrow">'+esc(c.group)+'</div><h1 class="question">'+(special?'除铁保钴，<br>为什么要先氧化铁？':esc(c.name))+'</h1>';
    body+=special?'<div class="sheet"><h3>题设数据</h3><table><thead><tr><th>离子</th><th>沉淀条件</th><th>pH</th></tr></thead><tbody><tr><td>Fe²⁺</td><td>完全沉淀</td><td>8.4</td></tr><tr><td>Co²⁺</td><td>开始沉淀</td><td>7.4</td></tr><tr><td>Fe³⁺</td><td>完全沉淀</td><td>2.8</td></tr></tbody></table></div><p class="prompt">直接调到 pH 8.4，会损失哪种离子？</p>':'<div class="sheet bigpara">'+esc(c.q)+'</div>';
    body+=sourceLinks(c.id)+ChemStudy.cardLinks(c.id)+curveLink;
    body+='<div class="actions"><button data-reveal class="primary">查看答案</button></div>';
  }else{
    body='<div class="eyebrow">答案解析</div>'+(special?'<div class="paper"><h2>先氧化，再调 pH</h2><p class="formula">2.8 ≤ pH &lt; 7.4</p><div class="interval"></div><div class="endpoints"><span>2.8</span><span>7.4</span></div></div><div class="reason"><h3>先除铁</h3><p>Fe²⁺ 氧化为 Fe³⁺ 后，pH 达到 2.8 即可使 Fe³⁺ 沉淀完全。</p><hr><h3>再保钴</h3><p>pH 低于 7.4 时，Co²⁺ 留在溶液中。</p></div>':'<h1 class="question">'+esc(c.name)+'</h1><div class="paper bigpara">'+esc(c.a)+'</div>') +sourceLinks(c.id);
    const unit=unitsByCard.get(c.id);
    body+=ChemStudy.cardLinks(c.id)+cardTeachingNote(c)+activityLinks(c.id)+(unit?resources(pastPapers(unit.topic)):'');
    body+=ChemChecks.link(c.id)+curveLink+(ratedCards.has(c.id)
      ? '<div class="actions"><p class="fine">本轮已自评 · '+esc(labels[records[c.id]?.last]||"已记录")+'</p><button class="primary" data-continue-round>继续本轮</button></div>'
      : '<div class="actions"><h3>回想看答案前，你答出了多少？</h3><p class="fine">这是你的自评，用于安排卡片复习；独立检验另行记录。</p><div class="rate">'+buttons(labels,"rate")+'</div><p role="status" data-save-status></p></div>');
  }
  show(revealed?'answer':'question',top+body);
}
function continueRound() {
  if (ratedCards.size < queue.length) {
    do { index=(index+1)%queue.length } while(ratedCards.has(queue[index].id));
    return review(revealedCards.has(queue[index].id));
  }
  const weak = queue.filter(card=>records[card.id]?.last < 2);
  show("done",mast("本轮结束","复习完成",["✓","·"])+
    '<div class="paper"><h2>已自评 '+ratedCards.size+' 题</h2><p class="prompt">自评能答出 '+(queue.length-weak.length)+' 题 · 还需巩固 '+weak.length+' 题</p><p class="fine">本轮结果来自自评，不作为独立检验通过的记录。</p></div>'+
    '<div class="actions">'+(weak.length?'<button class="primary" data-retry-weak>再练这 '+weak.length+' 道薄弱题</button>':'')+
    '<button class="secondary" data-go="home">回到首页</button>'+(origin==="unit"?'<button class="secondary" data-back-to-unit>返回本组考点</button>':'')+'</div>');
}
async function rate(r){
  const card=queue[index], round=ratedCards, controls=page.querySelector(".rate");
  if (!controls || round.has(card.id) || pendingRatings.has(card.id)) return;
  pendingRatings.add(card.id);
  controls.querySelectorAll("button").forEach(button=>button.disabled=true);
  try {
    await saveRating(card.id,r);
    round.add(card.id);
    if (!controls.isConnected) {
      if (round===ratedCards && queue[index]?.id===card.id && section==="answer") review(true);
      return;
    }
    if (origin==="curve") return curveDetail(card.id);
    continueRound();
  } catch {
    if (controls.isConnected) {
      page.querySelector("[data-save-status]").textContent="自评未保存。请再点一次自评，保存后继续。";
      controls.querySelectorAll("button").forEach(button=>button.disabled=false);
    }
  } finally {
    pendingRatings.delete(card.id);
  }
}
const pendingRatings=new Set();
const sightNames=["仰视","平视","俯视"];
const predictions=["偏低","相等","偏高"];
function newLab(){return {units:1996,solute:0.01,sight:1,phase:"pour",prediction:null,withdrawn:false}}
function levelRelation(delta){return delta>0?'高于':delta<0?'低于':'对齐'}
function flask(){
  const offset=lab.sight-1, apparent=lab.units-2000+offset*2;
  const y=88-apparent*6,mark=88;
  return '<svg viewBox="0 0 320 210" role="img" aria-label="瓶颈放大的凹液面与定容刻线"><defs><clipPath id="fl"><path d="M125 18H179V132C179 151 222 166 224 197Q222 205 152 205Q82 205 80 197C82 166 125 151 125 132Z"/></clipPath></defs><g clip-path="url(#fl)"><path d="M70 '+(y-6)+'H125Q152 '+(y+6)+' 179 '+(y-6)+'H240V211H70Z" fill="#9accc4"/><path d="M125 '+(y-6)+'Q152 '+(y+6)+' 179 '+(y-6)+'" fill="none" stroke="#237879" stroke-width="2.3"/></g><path d="M125 18V132C125 151 82 166 80 197Q82 205 152 205Q222 205 224 197C222 166 179 151 179 132V18M121 18H183" stroke="#4d7365" stroke-width="2.5" fill="none"/><path d="M124 '+mark+'H181" stroke="#974a31" stroke-width="2.5"/><path d="M181 88H215" stroke="#9a7051" stroke-dasharray="3 4"/><text x="221" y="93" fill="#80523c" font-size="12">刻度线</text><path d="M30 '+(88-offset*32)+'L120 88" fill="none" stroke="#668d74" stroke-dasharray="4 4"/><circle cx="30" cy="'+(88-offset*32)+'" r="5" fill="#57745b"/><text x="17" y="147" fill="#3c5f4a" font-size="12">'+sightNames[lab.sight]+'视线</text></svg><div class="readout">当前所见 · 弯月面最低处'+(apparent===0?'与刻线重合':levelRelation(apparent)+'刻线')+'</div>';
}
function labPage(){
  const pouring=lab.phase==="pour",result=lab.phase==="result",v=lab.units/20,conc=lab.solute/(v/1000);
  const actual=Math.abs(conc-.1)<1e-10?1:(conc<.1?0:2);
  const explanation=lab.withdrawn?'越线后吸出均匀溶液，水和溶质同时减少。体积即使回到刻线，浓度仍偏低。':('定容时溶质的物质的量不变。实际体积'+(lab.units===2000?'恰为 100.00 mL，浓度等于目标值。':lab.units>2000?'大于 100.00 mL，所得浓度偏低。':'小于 100.00 mL，所得浓度偏高。'));
  let s=mast("实验操作","容量瓶定容",["NaCl","aq"])+'<p class="moduleintro">配制 100 mL、0.100 mol/L 的 NaCl 溶液。溶质已全部转入容量瓶，并已冷却至室温。</p><div class="instrument"><div class="spec"><span>瓶颈放大观察</span><span>100 mL</span></div>'+flask()+'</div>';
  if(pouring){
    s+='<div class="ctl"><label>观察视线</label><div class="seg">'+sightNames.map((x,i)=>'<button data-sight="'+i+'" aria-pressed="'+(i===lab.sight)+'">'+x+'</button>').join("")+'</div></div><div class="actionpair"><button data-drop '+(lab.units>=2010?'disabled':'')+'>滴加一滴水　＋</button>'+(lab.units>2000?'<button data-withdraw>混匀后吸至刻线</button>':'')+'</div><div class="actions"><button data-stop class="primary">停止定容，判断误差</button></div>';
  }else if(!result){
    s+='<div class="ctl"><h3>和目标浓度相比，所得浓度如何？</h3><div class="options">'+buttons(predictions,'prediction')+'</div></div><button class="secondary" data-resume>返回操作</button>';
  }else{
    const aligned=lab.units-2000+(lab.sight-1)*2===0;
    s+='<div class="feedback" role="status"><h3>'+(actual===lab.prediction?'判断正确':'再看实际体积')+' · '+predictions[actual]+'</h3><p>'+explanation+'</p><p class="fine">实际体积 '+v.toFixed(2)+' mL　·　浓度 '+conc.toFixed(5)+' mol/L</p><p class="fine">'+(lab.sight===1?'本次以平视观察。':('本次采用'+sightNames[lab.sight]+'，'+(aligned?'看到液面与刻线重合。':'停手时所见液面与刻线仍有距离。')+'应平视复核。'))+'</p></div><button class="secondary" data-restart>重新配制</button>';
  }
  s+=activityFooter('lab');
  s+='<details><summary>模拟条件</summary><p>只模拟定容末段，设每滴 0.05 mL，忽略体积收缩，吸出前假定已混匀。瓶颈、液面颜色与视差经放大，视线偏移用固定两滴的差值示意。</p></details>';
  show("lab",catalogBack("lab")+s);
}
const moleculeOrder=Object.keys(molecules);
function moleculePager(){
  const i=moleculeOrder.indexOf(modelKey);
  return '<div class="model-pager" role="group" aria-label="切换分子">'+
    '<button data-model-step="-1" '+(i===0?'disabled':'')+'>‹ 上一个</button><span>'+(i+1)+' / '+moleculeOrder.length+'</span>'+
    '<button data-model-step="1" '+(i===moleculeOrder.length-1?'disabled':'')+'>下一个 ›</button></div>';
}
function molPage(){
  const m=molecules[modelKey],chiral=modelKey==="lac";
  show("mol",catalogBack('mol')+mast(m.group,m.name,["3D","⌬"])+moleculePager()+
    '<div class="instrument"><div class="spec"><span>'+m.name+'</span><span>'+m.formula+'</span></div><canvas tabindex="0" aria-label="拖动或用方向键旋转分子模型"></canvas><div class="readout">拖动旋转 · '+(chiral?'点选模型作答':'观察键的空间方向')+'</div></div><div class="model-views"><button data-view="front">正视</button><button data-view="edge">侧视</button><button data-view="reset">复位</button></div><div class="ctl"><h2>'+(m.prompt||'这个分子的空间形状是？')+'</h2></div>'+
    (chiral?'<div class="options">'+buttons(['中间 C','CH₃ 的 C','COOH 的 C'],'carbon')+'</div>':'<div class="options">'+buttons(m.options,'shape')+'</div>')+
    '<div id="molfeedback" class="feedback" role="status"></div>'+activityFooter(modelKey)+'<details><summary>模型说明</summary><p>'+(chiral?'四面体中心连四个不同取代基。为便于点选，三个基团合并标注，仅展示一种立体构型。':'球棍模型展示理想化构型。球径和键长用于示意，CH₃ 等缩写代表整个基团。')+'</p></details>');
  viewer=mountMolecule(page.querySelector("canvas"),m,i=>{
    if(chiral)molFeedback(i===m.target,i===m.target?m.reason:('你选了 '+m.atoms[i][0]+'。找一个以四根单键连接四种不同基团的碳。'));
    else document.querySelector('#molfeedback').textContent='所选原子　'+m.atoms[i][0];
  });
}
function molFeedback(ok,message){document.querySelector('#molfeedback').innerHTML='<h3>'+(ok?'答对了':'再转一转模型')+'</h3><p>'+esc(message)+'</p>'}
function go(id){if(id==='study')return ChemStudy.enter();if(id==='maps')return ChemStudy.enter('maps');const [kind,key]=id.split('/');if(key && ((kind==='lab'&&Object.hasOwn(experiments,key))||(kind==='mol'&&Object.hasOwn(molecules,key))))return openActivity(key);if(id==='checks')return ChemChecks.list();if(id==='about')return AppInfo.open();if(id==='tutor')return Tutor.open();if(id==='topics')return topicsPage();if(/^topic-\d{2}$/.test(id))return topicPage(id.slice(6));if(id==="curve")return curveList(true);if(id==='lab'||id==='mol')return activityCatalog(id);home()}
document.addEventListener('toggle',e=>{if(e.target.open&&e.target.dataset.checkCards)e.target.dataset.checkCards.split(',').forEach(id=>ChemChecks.cardExposure(id));},true);
document.addEventListener('click',async e=>{
  const b=e.target.closest('button');if(!b||b.disabled)return;
  const d=b.dataset;
  if(ChemStudy.action(d))return;
  if(ChemChecks.action(d))return;
  if(d.go==='tutor')return Tutor.open();
  if(d.go){returnToReview=b.hasAttribute('data-related');return go(d.go)}
  if('topic' in d)return topicPage(d.topic);
  if('unit' in d){const [topic,n]=d.unit.split('/');return practiceUnit(topic,+n,d.startId)}
  if('back' in d && origin==='study')return ChemStudy.returnFromPractice();
  if('back' in d && origin==='activity')return openActivity(roundActivity);
  if('back' in d && origin==='unit')return backToUnit();
  if('backToUnit' in d)return backToUnit();
  if('point' in d){curveReturn=null;return curveDetail(d.point)}
  if('clearCurves' in d)return confirmCurveClear(d.clearCurves);
  if('cardCurve' in d){curveReturn={revealed:section==="answer"};return curveDetail(d.cardCurve)}
  if('curveFilter' in d){curveFilter=d.curveFilter;return curveList()}
  if('curveBack' in d){
    if(curveReturn){const prior=curveReturn;curveReturn=null;return review(prior.revealed)}
    return curveList();
  }
  if('curvePractice' in d){
    if(curveReturn){curveReturn=null;return review(false)}
    origin="curve";return start([byId.get(d.curvePractice)]);
  }
  if('returnReview' in d){returnToReview=false;return review(true)}
  if('group' in d)return library(+d.group);
  if('card' in d){returnToReview=false;return startCategory(byId.get(d.card))}
  if('step' in d)return moveCard(Number(d.step));
  if('daily' in d){origin="home";const q=dueQueue();if(q.length)return start(q);return document.querySelector('#topics').scrollIntoView()}
  if('back' in d && origin==="curve")return curveDetail(queue[index].id);
  if('back' in d)return typeof origin==='number'?library(origin):home();
  if('reveal' in d)return review(true);
  if('rate' in d)return rate(+d.rate);
  if('continueRound' in d)return continueRound();
  if('retryWeak' in d)return start(queue.filter(card=>records[card.id]?.last < 2));
  if('practiceActivity' in d){
    const key=d.practiceActivity;
    origin="activity";roundActivity=key;returnToReview=false;
    return start(interactiveSources[key].cardIds.map(id=>byId.get(id)));
  }
  if('activity' in d){returnToReview=b.hasAttribute('data-related');return openActivity(d.activity)}
  if('modelStep' in d){
    const next=moleculeOrder[moleculeOrder.indexOf(modelKey)+Number(d.modelStep)];
    if(next){openActivity(next);page.querySelector('[data-model-step="'+d.modelStep+'"]:not(:disabled)')?.focus({preventScroll:true})}
    return;
  }
  if('view' in d)return viewer.setView(d.view);
  if('observe' in d)return observeBench();
  if('titrate' in d)return adjustTitration(d.titrate);
  if('carbon' in d)return viewer.select([0,3,4][+d.carbon]);
  if('shape' in d){const m=molecules[modelKey];return molFeedback(b.textContent===m.correct,b.textContent===m.correct?m.reason:'留意各原子的位置，再换一个方向观察。')}
  if('sight' in d)lab.sight=+d.sight;
  else if('drop' in d)lab.units=Math.min(2010,lab.units+1);
  else if('withdraw' in d){lab.solute*=2000/lab.units;lab.units=2000;lab.withdrawn=true}
  else if('stop' in d)lab.phase='predict';
  else if('resume' in d)lab.phase='pour';
  else if('prediction' in d){lab.prediction=+d.prediction;lab.phase='result'}
  else if('restart' in d)lab=newLab();
  else return;
  labPage();
});
// Android's system Back follows the same controls as the on-screen navigation.
function handleReviewBack() {
  if (clearDialog.open) {
    clearCancel.click();
    return true;
  }
  if (slideDialog.open) {
    closeSlide();
    return true;
  }
  if(section==='study'){ChemStudy.back();return true;}
  if(section==="tutor" && Tutor.settingsBack())return true;
  if (!section || section === "home") return false;
  const parent = page.querySelector("[data-return-review], [data-curve-back], [data-back], .back[data-go], [data-back-to-unit]");
  if (parent) parent.click();
  else go("home");
  return true;
}
async function boot(){
  AppInfo.load();
  try{await initializeMemory()}catch{persistError="暂时无法读取完整的复习记录。"}
  const target=readSlideRoute();
  if(target){
    if(byId.has(target.point))startCategory(byId.get(target.point));
    else openActivity(target.point);
    openSlide(target);
  }else go(location.hash.slice(1));
}
boot();
