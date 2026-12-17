import {createStageFactory} from './stage.js'
import campusTiming from './assets/cues.json'

import {stories} from './unit5.js'
import {workshop} from './workshop.js'
const campusTerms={
  'school':['学校',7],'buildings':['建筑物',6],'playground':['操场',44],
  'teachers':['老师',13.5],'students':['学生',46.2],'teaching building':['教学楼',18.7],
  'Building 2':['二号楼',26],'three floors':['三层楼',21.1],'classrooms':['教室',22.8],
  'first floor':['一楼',29],'science':['科学',29.2],'computer labs':['计算机实验室',30],
  'Music rooms':['音乐教室',33],'art rooms':['美术教室',34],'dance hall':['舞蹈厅',35],
  'second floor':['二楼',35.5],'library':['图书馆',38.5],'third floor':['三楼',40.5],
  'morning exercises':['早操',46.2],'football':['足球',51.55],'run':['跑步',50.3],
  'dining hall':['食堂',57.7],'food':['食物',60.85]
}
export function createTour({$,icon,btn,note,paint,say,silence,stops:campusStops,words,lesson,reading,reader,load,save,enterLive,playLiveCue,syncShelf,getLiveState,getState,change,speed,translate}){
  const campusStory={...campusTiming,page:6,title:'Know your school',stops:campusStops,terms:campusTerms,audio:'assets/tour.mp3'}
  let makeStage,story,stops,terms,duration,cues,pattern,tab='read'
  const labs=workshop({$,icon,paint,say,silence,load,save,reader,focus,playCue,pause,note,onOpenPage:()=>{if(active)leave()}})
  const links=text=>text.replace(pattern,w=>'<span data-term="'+w+'">'+w+'</span>')
  const film=$('film'),canvas=$('popbook'),slider=$('seek')
  let stage,active=false,time=0,index=-1,running=false,mute=true,raf,last=0,angle=0,tilt=0,zoom=1,term='',drag,wasPlaying=false
  let stopAt=null
  const track=new Audio()
  track.id='narration';track.hidden=true;document.body.append(track)
  track.preload='auto'
  const fmt=t=>Math.floor(t/60)+':'+String(Math.floor(t)%60).padStart(2,'0')
  function draw(){
    if(active)stage.draw(time,term,angle,zoom,tilt)
  }
  function center(){angle=tilt=0;zoom=1;draw()}
  function controls(){
    if(!active)return
    const symbol=running?'pause':'play'
    for(const b of [$('play'),$('toggleFilm')].filter(Boolean)){
      b.innerHTML=icon(symbol)
      b.title=running?'暂停动画':'播放动画'
      b.setAttribute('aria-label',b.title)
    }
    $('sound').innerHTML=icon(mute?'volume-x':'volume-2')
    $('sound').title=mute?'开启朗读':'静音'
    $('sound').setAttribute('aria-label',$('sound').title)
    $('lesson').classList.toggle('playing',running)
    paint()
  }
  function sync(force=false){
    const i=Math.max(0,cues.findLastIndex(c=>time>=c.begin-.02))
    if(i!==index||force){
      index=i
      const {s,j}=cues[index]
      if(tab==='read'){
        if(story===campusStory)change(s,j)
        else{
          $('player').hidden=false
          reading(stops,s,j)
        }
      }
      const printed=cues[index].page??(stops[s].page-5)
      $('toPage').innerHTML=icon('BookOpen')+story.title+' <small>P. '+printed+'</small>'
      const [en,zh]=stops[s].lines[j]
      $('captions').innerHTML=links(en)+(getState().translated?`<small>${zh}</small>`:'')
      document.querySelectorAll('.sentence').forEach((row,k)=>{
        const t=row.lastElementChild.firstChild
        if(t?.nodeType===3 && !row.lastElementChild.querySelector('[data-term]')){
          const span=document.createElement('span')
          span.innerHTML=links(stops[s].lines[k][0]);t.replaceWith(span)
        }
      })
      controls()
    }
    slider.value=time
    $('time').textContent=fmt(time)
    draw()
  }
  function closeWord(){term='';$('focusWord').hidden=true;silence()}
  function pause(){
    running=false;track.pause();cancelAnimationFrame(raf);controls()
  }
  function tick(now){
    if(!running||!active)return
    const dt=Math.max(0,Math.min(.16,(now-last)/1000))
    last=now
    if(mute)time=Math.min(duration,time+dt*getState().rate)
    else time=track.ended?duration:track.currentTime
    if(stopAt!==null&&time>=stopAt){
      time=stopAt;stopAt=null;pause();sync();return
    }
    sync()
    if(time>=duration-.005){
      if(mute){time=0;sync(true)}
      else{pause();return}
    }
    raf=requestAnimationFrame(tick)
  }
  function start(audio=true){
    closeWord()
    if(time>=duration-.04){time=0;stopAt=null}
    cancelAnimationFrame(raf);track.pause()
    mute=!audio;running=true;last=performance.now()
    if(audio){
      track.playbackRate=getState().rate
      track.currentTime=time
      track.play().catch(e=>{if(e.name!=='AbortError'&&running){mute=true;controls();note('未能开启朗读，继续静音演示')}})
    }
    sync()
    controls()
    raf=requestAnimationFrame(tick)
  }
  function jump(t,play=true){
    pause();closeWord();stopAt=null;time=Math.min(duration,Math.max(0,t));center();sync(true)
    if(play)start()
  }
  function playCue(cue,keepPanel=false){
    if(!active){playLiveCue(cue,keepPanel);return}
    if(!keepPanel&&tab!=='read')chooseTab('read')
    jump(cue.begin,false);stopAt=cue.end;start()
  }
  function focus(word){
    const activeTerms=active?terms:stories[getLiveState().id]?.terms||terms
    const key=Object.keys(activeTerms).find(k=>k.toLowerCase()===word.toLowerCase())
    if(!key)return
    if(!active){
      const liveStory=stories[getLiveState().id]
      if(!liveStory)return
      const v=liveStory.vocabulary.find(x=>x.word===key)
      if(!v)return
      enterLive(liveStory.page,{stop:v.cue.s,line:v.cue.j})
      say(v.word,v.key)
      note(v.word+' · '+v.meaning)
      return
    }
    pause();closeWord();stopAt=null
    const [meaning,demo]=terms[key]
    term=key
    const here=stops[cues[index].s].lines[cues[index].j][0].toLowerCase().includes(key.toLowerCase())
    if(story!==campusStory){time=demo;angle=tilt=0;zoom=1;sync()}
    else if(!here||Math.abs(time-demo)>1||time<5||key==='food'&&time<59.8||key==='students'&&time>15.8||key==='football'&&time<49.4){time=demo;sync()}
    const wi=words.findIndex(w=>w[0]===key)
    const read=()=>say(key,story!==campusStory?'unit-'+story.page+'-'+Object.keys(terms).indexOf(key):wi>=0?'w'+wi:null)
    const panel=$('focusWord')
    panel.innerHTML=`<button aria-label="重听">${icon('volume-2')}<strong>${key}</strong></button> <span>${meaning}</span><button aria-label="关闭">${icon('x')}</button>`
    panel.hidden=false
    panel.firstElementChild.onclick=read
    panel.lastElementChild.onclick=()=>{closeWord();draw()}
    read();draw();paint()
  }
  function chooseTab(name,activity,printed){
    tab=name
    document.querySelectorAll('[data-tab]').forEach(o=>o.setAttribute('aria-pressed',o.dataset.tab===name))
    $('toLesson').setAttribute('aria-pressed',false)
    $('toFilm').setAttribute('aria-pressed',true)
    $('player').hidden=name!=='read'
    if(name==='read'){closeWord();sync(true);return}
    pause();closeWord();draw();labs.open(story,name,activity,printed);controls()
  }
  function configure(next){
    story=next
    ;({terms,duration,stops,cues}=story)
    syncShelf(story.page)
    pattern=new RegExp('\\b('+Object.keys(terms).sort((a,b)=>b.length-a.length).join('|')+')\\b','gi')
    slider.max=duration
    $('length').textContent=fmt(Math.round(duration))
    film.setAttribute('aria-label',story.title+' 立体课本')
    canvas.setAttribute('aria-label',story.title+' 可旋转的三维场景')
    track.src=story.audio
    index=-1;time=0;angle=tilt=0;zoom=1;tab='read';wasPlaying=false;stopAt=null
  }
  function select(page,auto=false,resume=false,printed=null){
    const next=stories[page]||campusStory
    const currentPage=story?.cues[index]?.page
    const live=getLiveState()
    const fromLive=!active&&$('reader').hidden&&live.id===next.page
    const oldTime=fromLive?(next.cues.find(c=>c.s===live.stop&&c.j===live.line)?.begin??0):
      resume&&next===story&&(!printed||printed===currentPage)?time:
        printed>page?next.cues.find(c=>c.page===printed)?.begin??0:0
    leave(false);silence();configure(next);enterLive(next.page,{tab:'read',skipRender:true});lesson()
    try{makeStage??=createStageFactory(canvas);stage=makeStage(page)}
    catch(error){console.error(error);note('无法开启 3D 图形，请用支持 WebGL 2 的浏览器打开');reader.openLocal(page);return}
    active=true;time=oldTime
    $('map').hidden=true;film.hidden=false
    chooseTab('read');start(!auto)
  }
  function leave(syncLive=true){
    if(!active)return
    pause();closeWord();active=false
    $('map').hidden=false;film.hidden=true
    $('toFilm').setAttribute('aria-pressed',false)
    $('toLesson').setAttribute('aria-pressed',true)
    if(!syncLive)return
    const {s,j}=cues[Math.max(0,index)]
    if(story===campusStory)change(s,j)
    else enterLive(story.page,{stop:s,line:j,tab})
  }
  function campus(){leave(false);configure(campusStory)}
  function readerActivityFor(printed){
    if(printed>=78&&printed<=79)return 'warm'
    if(printed===83)return 'grammar'
    if(printed>=85&&printed<=87)return 'listening'
    if(printed===84||(printed>=91&&printed<=93))return 'writing'
    if(printed===82||printed===90)return 'quiz'
    if(printed>=94&&printed<=95)return 'warm'
    if(printed===98||printed===106)return 'quiz'
    if(printed===99)return 'grammar'
    if(printed===100||printed===107||printed===108||printed===109)return 'writing'
    if(printed>=101&&printed<=103)return 'listening'
    return null
  }
  function openLive(page,printed=null){
    const next=stories[page]||campusStory
    leave(false);silence();configure(next)
    const activity=printed?readerActivityFor(printed):null
    const cueStop=printed&&next.cues?next.cues.find(c=>c.page===printed)?.s??0:0
    enterLive(next.page,{stop:cueStop,line:0,tab:activity?'quiz':'read',activity,printed,skipRender:true})
    lesson()
  }
  function openWorkshop(page,name,activity='quiz',printed){
    const next=stories[page]
    if(!next)return
    if(story!==next)configure(next)
    tab=name
    labs.open(next,name,activity,printed)
  }
  function fromPage(){
    const p=reader.current()
    if(!$('reader').hidden){
      if(p===6||p===7)return 6
      if(p>=78&&p<=93)return p<88?80:88
      if(p>=94&&p<=109)return p<104?96:104
    }
    return active?story.page:getLiveState().id
  }
  $('toFilm').onclick=()=>{
    if(!active)select(fromPage(),false,true,$('reader').hidden?null:reader.current())
    else if(tab!=='read'){chooseTab('read');start()}
    else jump(0)
  }
  $('toLesson').addEventListener('click',e=>{
    e.stopImmediatePropagation()
    const p=fromPage()
    if(active){
      leave()
      return
    }
    const printed=$('reader').hidden?null:reader.current()
    if(!$('reader').hidden){
      if(p===6){enterLive(6,{stop:printed===7?2:0,tab:'read',skipRender:true});configure(campusStory);lesson()}
      else openLive(p,printed)
    }else{
      const live=getLiveState()
      enterLive(live.id,{stop:live.stop,line:live.line,tab:live.tab,skipRender:true})
      lesson()
    }
  },true)
  function showPage(){reader.openLocal(cues[index].page??stops[cues[index].s].page-5)}
  $('toPage').onclick=showPage
  $('toReader').addEventListener('click',e=>{if(active){e.stopImmediatePropagation();showPage()}},true)
  for(const id of ['catalog','import'])$(id).addEventListener('click',()=>{pause();silence()},true)
  document.addEventListener('drop',()=>{pause();silence()},true)
  $('toggleFilm').onclick=()=>{if(running)pause();else{center();start(!mute)}}
  $('sound').onclick=()=>start(mute)
  $('replayAll').onclick=()=>jump(0)
  $('minus').onclick=()=>{zoom=Math.max(.6,zoom/1.2);draw()}
  $('plus').onclick=()=>{zoom=Math.min(2.5,zoom*1.2);draw()}
  $('center').onclick=center
  canvas.onpointerdown=e=>{
    drag={x:e.clientX,y:e.clientY,a:angle,b:tilt,moved:false}
    canvas.setPointerCapture(e.pointerId)
  }
  canvas.onpointermove=e=>{
    if(!drag)return
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y
    if(Math.abs(dx)+Math.abs(dy)<5&&!drag.moved)return
    if(!drag.moved){pause();drag.moved=true}
    angle=drag.a-dx*.009;tilt=drag.b+dy*.005;draw()
  }
  canvas.onpointercancel=()=>{drag=null}
  canvas.onpointerup=e=>{
    if(drag&&!drag.moved){
      const rect=canvas.getBoundingClientRect()
      const w=stage.hit((e.clientX-rect.left)*2/rect.width-1,1-(e.clientY-rect.top)*2/rect.height)
      if(w)focus(w)
      else if(running)pause()
      else{center();start(!mute)}
    }
    drag=null
  }
  slider.onpointerdown=()=>{wasPlaying=running;pause()}
  slider.oninput=()=>{if(running)wasPlaying=true;pause();closeWord();stopAt=null;time=+slider.value;center();sync()}
  slider.onchange=()=>{if(wasPlaying)start(!mute);wasPlaying=false}
  slider.onpointerup=()=>{if(wasPlaying&&!running)start(!mute);wasPlaying=false}
  $('lesson').addEventListener('click',e=>{
    const item=e.target.closest('[data-book]')
    if(item){
      e.stopPropagation()
      const bookId=+item.dataset.book
      if(active)select(bookId,mute)
      else{
        const next=stories[bookId]||campusStory
        configure(next)
        enterLive(bookId,{tab:bookId===6?'read':getLiveState().tab})
      }
      return
    }
    if(!active)return
    const word=e.target.closest('[data-term]')
    if(word){e.stopPropagation();focus(word.dataset.term);return}
    const b=e.target.closest('button')
    if(!b||film.contains(b))return
    const {act,line,tab}=b.dataset
    const {s}=cues[index]
    if(tab&&tab!=='read'&&story===campusStory){leave();return}
    if(b.closest('.workshop'))return
    e.stopPropagation()
    if(tab){chooseTab(tab);return}
    if(line!==undefined){playCue(cues.find(c=>c.s===s&&c.j===+line));return}
    switch(act){
      case 'prevPart':case 'nextPart':jump(cues.find(c=>c.s===s+(act==='prevPart'?-1:1)).begin);break
      case 'back':case 'next':jump(cues[index+(act==='back'?-1:1)].begin);break
      case 'play':if(running)pause();else{center();start()}break
      case 'translate':translate();sync(true);break
      case 'speed':track.playbackRate=speed();sync(true);break
    }
  },true)
  window.addEventListener('resize',draw)
  new ResizeObserver(draw).observe(canvas)
  document.addEventListener('keydown',e=>{
    if(active&&!$('drawer').open&&e.code==='Space'&&!/BUTTON|INPUT|TEXTAREA|SELECT/.test(e.target.tagName)){e.preventDefault();$('toggleFilm').click()}
  })
  select(80,true)
  return {select,leave,campus,openLive,openWorkshop}
}
