import data from './campus.json'
import {createTour} from './tour.js'
import {stories} from './unit5.js'
import {Box,VolumeX} from 'lucide'
import {createIcons,Map,BookOpen,List,FileUp,AudioLines,BookA,PencilLine,X,Search,ChevronLeft,ChevronRight,Volume2,Headphones,Goal,LibraryBig,School,Utensils,MapPin,Play,Pause,SkipBack,SkipForward,Languages,Check,RotateCcw,ArrowRight,Star,Plus,Minus,Scan,MousePointer2,ArrowLeft,LocateFixed,TextCursor,ChevronDown,Bird,Trees,Laptop,Droplets,Landmark,Palmtree,Ship,HeartHandshake,Leaf,Factory,Sun,Moon,CupSoda,Coffee} from 'lucide'
import {initReader} from './reader.js'

const icons={Map,BookOpen,List,FileUp,AudioLines,BookA,PencilLine,X,Search,ChevronLeft,ChevronRight,Volume2,Headphones,Goal,LibraryBig,School,Utensils,MapPin,Play,Pause,SkipBack,SkipForward,Languages,Check,RotateCcw,ArrowRight,Star,Plus,Minus,Scan,MousePointer2,ArrowLeft,LocateFixed,TextCursor,ChevronDown,Bird,Trees,Laptop,Droplets,Landmark,Palmtree,Ship,HeartHandshake,Leaf,Factory,Sun,Moon,CupSoda,Coffee}
const paint=()=>createIcons({icons:{...icons,Box,VolumeX},attrs:{'aria-hidden':'true'}})
const $=id=>document.getElementById(id)
const icon=name=>`<i data-lucide="${name.replace(/([a-z])([A-Z0-9])/g,'$1-$2').toLowerCase()}"></i>`
const esc=t=>String(t).replace(/[&<>"']/g,v=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[v])
function btn(action,name,title,extra='',label='') {
  return `<button data-act="${action}" title="${title}" aria-label="${title}" ${extra}>${name?icon(name):''}${label}</button>`
}
let timer
function note(s) {
  $('notice').hidden=false
  $('notice').textContent=s
  clearTimeout(timer)
  timer=setTimeout(()=>$('notice').hidden=true,3000)
}
const mem={}
if(window.claude)document.documentElement.classList.add('embedded')
function load(k,f){try{return JSON.parse(localStorage.getItem('xg7.'+k))??f}catch{return k in mem?JSON.parse(mem[k]):f}}
function save(k,v){const s=JSON.stringify(v);mem[k]=s;try{localStorage.setItem('xg7.'+k,s);return true}catch{return false}}
const {stops,words,quiz}=data
const campusMeta={
  id:6,page:6,unit:null,title:'Know your school',badge:'Starter',pagesLabel:'P. 6–7',headlineHtml:'Know your <span>school</span>',
  map:'assets/campus.webp',mapAlt:'课本第 6、7 页校园全景',
  gameLabel:'听音找地点',gameTitle:'Where am I?',gamePrompt:'听一听，老师或同学正在介绍图中的哪个地点？',
  pinStart:1,stops:data.stops,clueLines:[0,2,1,2,1],seenKey:'seen'
}
const lessonMeta=id=>{
  const st=stories[id]
  return st?{
    id,page:id,unit:st.unit,title:st.title,badge:st.badge,pagesLabel:st.pagesLabel,headlineHtml:st.headlineHtml,
    map:st.map,mapAlt:st.mapAlt,gameLabel:st.gameLabel,gameTitle:st.gameTitle,gamePrompt:st.gamePrompt,
    pinStart:0,stops:st.stops,cues:st.cues,audio:st.audio,terms:st.terms,vocabulary:st.vocabulary,
    clueLines:st.clueLines,seenKey:'seen.'+id
  }:campusMeta
}
const unitTitles={5:'Fantastic friends',6:'The power of plants'}
function syncShelf(id){
  const campus=id===6,unit=campus?null:stories[id]?.unit
  $('shelf').classList.toggle('campus',campus)
  $('shelfBadge').textContent=campus?'Starter':`Unit ${unit}`
  $('shelfTitle').textContent=campus?'Know your school':unitTitles[unit]||''
  $('unitSelect').value=campus?'starter':String(unit)
  const list=campus?[]:Object.values(stories).filter(s=>s.unit===unit)
  $('stories').hidden=!list.length
  $('stories').innerHTML=list.map(s=>`<button data-book="${s.page}" aria-pressed="${s.page===id}">${esc(s.title)}</button>`).join('')
}
let current=campusMeta,activeStops=current.stops
let seen=new Set(load(current.seenKey,[])), starred=new Set(load('stars',[]))
let tab='read',stop=0,line=0,translated=load('translate',true),rate=1,onlyStars=false
let game=null,question=0,answers=[],clip=null,autoplay=false,pendingWorkshop=null
const media=new Audio()
const wordClips=UNIT_AUDIO
media.hidden=true
document.body.append(media)
let ticket=0,segmentRaf=0
function silence(){
  ticket++
  cancelAnimationFrame(segmentRaf)
  media.pause()
  media.onended=null
  media.onloadedmetadata=null
  media.onerror=null
  window.speechSynthesis?.cancel()
  clip=null
  autoplay=false
  updatePlayer()
}
function say(text,key,finished){
  silence()
  const t=ticket
  const isSeg=key&&typeof key==='object'
  clip=isSeg?key.clip:key||'other'
  function end(){
    if(t!==ticket)return
    cancelAnimationFrame(segmentRaf)
    clip=null
    updatePlayer()
    finished?.()
  }
  function fallback(){
    if (t!==ticket) return
    cancelAnimationFrame(segmentRaf)
    if(!window.speechSynthesis) {note('浏览器没有可用的英文语音');silence();return}
    const voice=new SpeechSynthesisUtterance(text)
    voice.lang='en-GB'
    voice.rate=rate*.93
    voice.onend=end
    voice.onerror=()=>{if(t===ticket){silence();note('请检查设备英文语音设置')}}
    window.speechSynthesis.speak(voice)
  }
  if (isSeg){
    media.dataset.clip=key.clip
    const resolved=new URL(key.src,document.baseURI).href
    const playSegment=()=>{
      if(t!==ticket)return
      media.playbackRate=rate
      media.currentTime=key.begin
      media.play().catch(fallback)
      const watch=()=>{
        if(t!==ticket)return
        if(media.currentTime>=key.end-.02||media.ended){media.pause();end();return}
        segmentRaf=requestAnimationFrame(watch)
      }
      segmentRaf=requestAnimationFrame(watch)
    }
    if(media.src===resolved&&media.readyState>=1)playSegment()
    else{media.src=key.src;media.onloadedmetadata=playSegment;media.onerror=fallback}
  }else if (key){
    media.dataset.clip=key
    media.src=wordClips[key]||'assets/audio/'+key+'.mp3'
    media.playbackRate=rate
    media.onended=end
    media.play().catch(fallback)
  }else fallback()
  updatePlayer()
}
function lineKey(s,j){
  if(current.id===6)return s+'-'+j
  const cue=current.cues.find(c=>c.s===s&&c.j===j)
  return {src:current.audio,begin:cue.begin,end:cue.end,clip:current.id+'-'+s+'-'+j}
}
function currentClip(){return current.id===6?stop+'-'+line:current.id+'-'+stop+'-'+line}
function setLocation(i,j=0){
  stop=i;line=j
  if(i>=current.pinStart){seen.add(i);save(current.seenKey,[...seen])}
}
function speakLine(continuous=false){
  const key=lineKey(stop,line)
  say(activeStops[stop].lines[line][0],key,()=>{
    if(!continuous || !step(1)) {autoplay=false;return}
    speakLine(true)
  })
  autoplay=continuous
}
function step(dir){
  let j=line+dir,i=stop
  if(j<0){if(i===0)return false;j=activeStops[--i].lines.length-1}
  if(j===activeStops[i].lines.length){if(i===activeStops.length-1)return false;i++;j=0}
  setLocation(i,j);render();return true
}
function updatePlayer(){
  const b=$('play')
  if(!b||!$('film').hidden)return
  const active=clip===currentClip()
  b.innerHTML=icon(active?'Pause':'Play')
  b.title=active?'暂停':'连续朗读'
  b.setAttribute('aria-label',b.title)
  $('lesson').classList.toggle('playing',active)
  paint()
}
function showStop(i,j=0,play=true){
  silence();game=null;tab='read';setLocation(i,j);render()
  if(play)speakLine(true)
}
function syncMapChrome(){
  $('map').dataset.story=String(current.id)
  $('map').dataset.unit=current.unit||'starter'
  $('map').setAttribute('aria-label',current.mapAlt)
  $('campus').src=current.map
  $('campus').alt=current.mapAlt
  const hl=$('headline')
  hl.querySelector('strong').textContent=current.badge
  $('source').innerHTML=icon('BookOpen')+' '+current.pagesLabel
  hl.querySelector('h1').innerHTML=current.headlineHtml
  syncShelf(current.id)
}
function pins(){
  syncMapChrome()
  const mapStops=activeStops.slice(current.pinStart)
  $('pins').innerHTML=mapStops.map(({title,zh,point:[x,y],icon:name},idx)=>{
    let i=current.pinStart+idx
    return `<button class="pin p${idx+1} ${!game&&stop===i?'active':''} ${game?.choice===i?'picked':''}" data-pin="${i}" style="left:${x}%;top:${y}%" aria-label="${game?'地点 '+(idx+1):title+' '+zh}" aria-pressed="${stop===i&&!game}">
    <span class="flag"><b>${game?String.fromCharCode(65+idx):icon(name)}</b>${game?'':'<span>'+title+'</span>'}</span><span class="stem"></span><span class="dot"></span></button>`
  }).join('')
  $('visited').innerHTML=`<div>${icon('MapPin')} 已探索 <b>${seen.size} / ${mapStops.length}</b></div><div class="ticks">${mapStops.map((_,idx)=>`<i class="${idx+1<=seen.size?'done':''}"></i>`).join('')}</div>`
  $('game').innerHTML=game?icon('X')+'退出挑战':icon('Headphones')+current.gameLabel
  $('headline').hidden=!!game
  $('challenge').hidden=!game
  if(game)$('challenge').innerHTML=`<div>${current.gameLabel}　${game.at+1} / ${game.order.length}</div>${btn('replay','Volume2','再听一次','','再听一次')}`
}
function markTerms(text,terms){
  if(!terms)return text
  const re=new RegExp('\\b('+Object.keys(terms).sort((a,b)=>b.length-a.length).join('|')+')\\b','gi')
  return text.replace(re,w=>'<span data-term="'+w+'">'+w+'</span>')
}
function reading(parts=activeStops,stopIndex=stop,lineIndex=line,terms=current.terms){
  const stop=stopIndex,line=lineIndex,p=parts[stop],campus=parts===data.stops
  $('pane').innerHTML=`<div class="part">
    <div class="badge p${stop}">${!campus?String(stop+1).padStart(2,'0'):stop?`<img src="assets/face${stop}.jpg" alt="">`:icon('School')}</div>
    <div><h2>${p.title}</h2><small>${p.zh}</small></div>
    <div class="counter">${btn('prevPart','ChevronLeft','上一段',stop?'':'disabled')}<b>${stop+1}</b> / ${parts.length}${btn('nextPart','ChevronRight','下一段',stop===parts.length-1?'disabled':'')}</div></div>
    <div class="sentences">${p.lines.map(([en,cn],j)=>`<button data-line="${j}" class="sentence ${line===j?'current':''}" aria-pressed="${line===j}">
      <span class="speaker">${icon(line===j?'AudioLines':'Volume2')}</span>
      <span>${campus?en:markTerms(en,terms)}${translated?`<small>${cn}</small>`:''}</span></button>`).join('')}</div>`
  $('player').innerHTML=`<div id="track">${p.lines.map((_,j)=>`<i class="${line>=j?'green':''}"></i>`).join('')}</div>
   <div class="controls">
     ${btn('speed',null,'切换语速','class="speed"',rate+'×')}
     <div class="transport">${btn('back','SkipBack','上一句',stop===0&&!line?'disabled':'')}
     ${btn('play','Play','连续朗读','id="play"')}
     ${btn('next','SkipForward','下一句',stop===parts.length-1&&line===p.lines.length-1?'disabled':'')}</div>
     ${btn('translate','Languages',translated?'隐藏译文':'显示译文',`class="trans" aria-pressed="${translated}"`,'译文')}
   </div>`
  revealSentence()
  updatePlayer()
}
function revealSentence(){
  const pane=$('pane'),row=pane.querySelector('.sentence.current')
  if(!row||!pane.clientHeight)return
  const {offsetTop:y,offsetHeight:h}=row
  if(y+h<=pane.clientHeight)pane.scrollTop=0
  else pane.scrollTop=Math.max(0,y-Math.max(0,(pane.clientHeight-h)/2))
}
new ResizeObserver(revealSentence).observe($('pane'))
function vocab(){
  $('pane').innerHTML=`<div class="row wordhead"><b>校园词汇 · ${onlyStars?starred.size:words.length}</b>
    ${btn('filter','Star','切换收藏',`aria-pressed="${onlyStars}"`,onlyStars?'全部词汇':'我的收藏')}</div>
    ${words.map(([word,ipa,cn,s,j],i)=>onlyStars&&!starred.has(i)?'':`<div class="word">
    <div class="row"><strong>${word}</strong>${btn('word','Volume2','朗读 '+word,`data-i="${i}"`)}
    ${btn('star','Star','收藏 '+word,`class="star" data-i="${i}" aria-pressed="${starred.has(i)}"`)}</div>
    <small>${ipa}　${cn}</small><button data-evidence="${s},${j}">${stops[s].lines[j][0]} ${icon('ArrowRight')}</button></div>`).join('')}
    ${onlyStars&&!starred.size?'<p>还没有收藏的词语。</p>':''}`
}
function exercise(){
  if(question===quiz.length){
    let count=answers.filter((a,k)=>a===quiz[k][1]).length
    $('pane').innerHTML=`<div class="exercise"><h2>完成练习　${count} / 4</h2>
      ${quiz.map(([q,a],k)=>`<button class="review" data-q="${k}">${icon(answers[k]===a?'Check':'X')}${q}${icon('ChevronRight')}</button>`).join('')}
      ${btn('retry','RotateCcw','重新练习','class="primary"','重新练习')}</div>`
    return
  }
  let [q,a,s,j,reason]=quiz[question],answer=answers[question]
  let locked=answer!==undefined
  $('pane').innerHTML=`<div class="exercise"><div class="row"><b>判断正误 · ${question+1} / 4</b>${btn('hearQ','Volume2','朗读题目')}</div>
  <h2>${q}</h2><div class="choices">${[true,false].map(v=>btn('answer',v?'Check':'X',v?'正确':'错误',`data-value="${v}" class="${!locked?'':v===a?'yes':v===answer?'no':''}" ${locked?'disabled':''}`,v?'True':'False')).join('')}</div>
  ${locked?`<div class="feedback"><strong>${answer===a?'答对了！':'再对照一下课文'}</strong><p>${reason}</p>
   <button data-evidence="${s},${j}">${icon('Volume2')}${stops[s].lines[j][0]}</button></div>
   ${btn('nextQ','ArrowRight',question<3?'下一题':'查看结果','class="primary"',question<3?'下一题':'查看结果')}`:''}</div>`
}
function hearHint(){
  const s=game.order[game.at],j=current.clueLines[s]??0
  say(activeStops[s].lines[j][0],lineKey(s,j))
}
function gameScreen(){
  const {at,order,choice,score,done}=game
  const match=choice===order[at]
  const last=order.length-1
  $('pane').innerHTML=`<div class="exercise"><div class="badge">${icon('Headphones')}</div>
    <h2>${done?'挑战完成':current.gameTitle}</h2>
    ${done?`<p>首次猜对 ${score} / ${order.length} 个${current.id===6?'地点':'场景'}</p>${btn('again','RotateCcw','再来一次','class="primary"','再来一次')}`:
    `<p aria-live="polite">${match?'找到了！'+activeStops[choice].title+' · '+activeStops[choice].zh:choice!=null?'再听一遍，换个位置试试。':current.gamePrompt}</p>
    ${match?btn('round','ArrowRight',at===last?'查看结果':'下一站','class="primary"',at===last?'查看结果':'下一站'):btn('replay','Volume2','播放线索','class="primary"','播放线索')}`}
    </div>`
}
function render(){
  pins()
  $('pane').scrollTop=0
  $('player').hidden=tab!=='read'||!!game
  document.querySelectorAll('[data-tab]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.tab===tab&&!game))
  if(game)gameScreen()
  else if(tab==='read')reading()
  else if(current.id!==6){
    const opts=pendingWorkshop;pendingWorkshop=null
    tour?.openWorkshop(current.id,tab,opts?.activity,opts?.printed)
  }
  else if(tab==='words')vocab()
  else exercise()
  paint()
}
function startChallenge(){
  let order=activeStops.slice(current.pinStart).map((_,idx)=>current.pinStart+idx)
  for(let i=order.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[order[i],order[j]]=[order[j],order[i]]}
  game={at:0,score:0,order}
  render();hearHint()
}
$('game').onclick=()=>{if(game){silence();game=null;render()}else startChallenge()}
$('lesson').addEventListener('click',event=>{
  const termEl=event.target.closest('[data-term]')
  if(termEl&&current.id!==6&&$('film').hidden&&tab==='read'){
    const key=Object.keys(current.terms).find(k=>k.toLowerCase()===termEl.dataset.term.toLowerCase())
    if(key){
      const v=current.vocabulary.find(x=>x.word===key)
      if(v){say(v.word,v.key);note(v.word+' · '+v.meaning);return}
    }
  }
  const b=event.target.closest('button')
  if(!b||b.closest('.workshop'))return
  const d=b.dataset,i=Number(d.i)
  if(d.pin){
    const k=Number(d.pin)
    if(!game){showStop(k);return}
    if(game.done||game.choice===game.order[game.at])return
    if(k===game.order[game.at]){
      if(game.choice==null)game.score++
      seen.add(k);save(current.seenKey,[...seen])
      say(activeStops[k].lines[0][0],lineKey(k,0))
    }else hearHint()
    game.choice=k;render()
    return
  }
  if(d.tab){silence();game=null;tab=d.tab;render();return}
  if(d.line!==undefined){line=Number(d.line);render();speakLine();return}
  if(d.evidence){
    const [i,j]=d.evidence.split(',').map(Number)
    silence();setLocation(i,j);pins();paint();speakLine()
    return
  }
  if(d.q){question=Number(d.q);render();return}
  switch(d.act){
    case 'prevPart':showStop(stop-1,0,false);break
    case 'nextPart':showStop(stop+1,0,false);break
    case 'translate':translated=!translated;save('translate',translated);render();break
    case 'speed':rate=rate===1?.75:rate===.75?1.25:1;media.playbackRate=rate;b.textContent=rate+'×';break
    case 'play':
      if(clip){media.pause();ticket++;cancelAnimationFrame(segmentRaf);clip=null;updatePlayer()}
      else if(current.id===6&&media.paused&&!media.ended&&media.currentTime>0&&media.src.endsWith('/'+stop+'-'+line+'.mp3')){
        const t=++ticket
        clip=stop+'-'+line
        media.onended=()=>{if(ticket!==t)return;clip=null;updatePlayer();if(autoplay&&step(1))speakLine(true)}
        media.play().catch(()=>speakLine(autoplay));updatePlayer()
      }else speakLine(true)
      break
    case 'back':case 'next':if(step(d.act==='back'?-1:1))speakLine();break
    case 'word':say(words[i][0],'w'+i);break
    case 'star':{
      starred.has(i)?starred.delete(i):starred.add(i)
      save('stars',[...starred]);const y=$('pane').scrollTop;render();$('pane').scrollTop=y;break
    }
    case 'filter':onlyStars=!onlyStars;render();break
    case 'answer':silence();answers[question]=d.value==='true';setLocation(quiz[question][2],quiz[question][3]);render();break
    case 'hearQ':say(quiz[question][0]);break
    case 'nextQ':silence();question++;render();break
    case 'retry':question=0;answers=[];render();break
    case 'replay':hearHint();break
    case 'again':startChallenge();break
    case 'round':
      if(game.at===game.order.length-1)game.done=true
      else{game.at++;game.choice=null;hearHint()}
      render();break
  }
})
function lesson(){
  $('reader').hidden=true;$('lesson').hidden=false
  $('toLesson').setAttribute('aria-pressed',true);$('toReader').setAttribute('aria-pressed',false)
  document.querySelector('.edition').textContent='外研版英语 · 七年级上册'
  render()
}
function enterLive(page,opts={}){
  silence()
  current=lessonMeta(page)
  activeStops=current.stops
  seen=new Set(load(current.seenKey,[]))
  game=null
  if(opts.tab)tab=opts.tab
  else if(current.id===6&&tab!=='read')tab='read'
  pendingWorkshop=opts.activity?{activity:opts.activity,printed:opts.printed}:null
  setLocation(opts.stop??0,opts.line??0)
  if(!opts.skipRender)render()
}
function playLiveCue(cue,keepPanel=false){
  if(!keepPanel)tab='read'
  setLocation(cue.s,cue.j)
  render()
  say(cue.en,{src:current.audio,begin:cue.begin,end:cue.end,clip:current.id+'-'+cue.s+'-'+cue.j})
}
let tour
$('unitSelect').addEventListener('change',e=>{
  const value=e.target.value
  if(value==='starter'){tour?.select(6,true);return}
  const first=Object.values(stories).find(s=>String(s.unit)===value)
  if(first)tour?.select(first.page,true)
})
const reader=initReader({$,btn,icon,note,paint,say,silence,load,save,lesson,showStop,location:()=>activeStops[stop].page,words,
  onOpen:()=>tour?.leave(),onStory:(page,printed)=>tour.select(page,true,!!printed,printed),
  onLive:(page,printed)=>tour?.openLive(page,printed),onClass:()=>{enterLive(6,{tab:'read',skipRender:true});tour?.campus()}})
lesson()
tour=createTour({$,icon,btn,note,paint,say,silence,stops,words,lesson,reading,reader,load,save,
  enterLive,playLiveCue,syncShelf,getLiveState:()=>({id:current.id,stop,line,tab}),
  getState:()=>({stop,line,translated,rate,tab}),
  change:(s,j)=>{game=null;tab='read';stop=s;line=j;render()},
  speed:()=>{rate=rate===1?.75:rate===.75?1.25:1;return rate},
  translate:()=>{translated=!translated;save('translate',translated)}
})
