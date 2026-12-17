import HanziWriter from 'hanzi-writer';
import {openGames} from './games.js';
import {List,Box,LocateFixed,VolumeX,Gamepad2} from 'lucide';
import {catalog,entry,pageName,section} from './catalog.js';
import {openScene} from './world.js';
import {points,layer} from './points.js';
import {readingPractice} from './reading.js';
import timeline from './timeline.json';
import { BookOpen, BookOpenText, Volume2, Pause, Play, Eye, EyeOff, PenLine, ChevronRight, ChevronLeft, RotateCcw, ZoomIn, ZoomOut, Check, AudioLines, PencilLine, X, Leaf, Sprout, Grid2x2, ArrowRight, Lightbulb, Undo2, Eraser, Headphones } from 'lucide';
import { books, clips, examples, fusion, signs, roots, voices, pairs, poem, story, storyTitle, prompts, extra } from './course.js';

const strokes=HANZI_DATA;
const $=s=>document.querySelector(s);
const all=s=>[...document.querySelectorAll(s)];
function icon([tag,attrs,paths]){
  const attr=a=>Object.entries(a).map(([k,v])=>k+'="'+v+'"').join(' ');
  return '<svg aria-hidden="true" '+attr(attrs)+'>'+paths.map(([el,a])=>'<'+el+' '+attr(a)+'/>').join('')+'</svg>';
}
const btn=(action,t,ic=null,cls='',more='')=>`<button data-do="${action}" class="${cls}" ${more}>${ic?icon(ic):''}${t}</button>`;
const tool=(a,label,ic,more='')=>btn(a,'',ic,'tool',`aria-label="${label}" title="${label}" ${more}`);
const art=(id,alt='',cls='')=>`<img draggable="false" src="assets/art/${id}.jpg" alt="${alt}" class="${cls}">`;
const audio=$('#voice');
const practice=readingPractice({btn,tool,demonstrate(){
  waiting=false;syncPlay();
  playClip(lines()[line].text,waitForReader);
}});
const gardenNames=['找朋友','读准字音','分偏旁','街头识字','看图说话','笔顺','古朗月行','亲子共读'];
const gardenPages=[80,80,81,81,81,82,82,83];
const modeNames=['读课文','认一认','写一写','3D 动画','语文游戏'];
let unit=0,mode=3,garden=0,showPY=true,masked=false,line=-1,selected=0,step=0,done=false,choice=-1;
let film=null,hit=null,closeGames=null;
let currentPage=73,zoom=1,source=false,writer=null,noticeTimer,playing=false,paused=false;
let queue=[],bagOrder=[],group=[],strokesDrawn=[],follow=false,waiting=false,rate=1;
const storeKey='xigua.chinese.g1.u6.v1';
const progressData={sessions:{},times:{},drafts:{},missed:[],practiced:[],garden:0};
let saveFailed=false;
const book=()=>books[unit];
const isGarden=()=>unit===4;
const inStory=()=>isGarden() && garden===7;
const lines=()=>inStory()?story:book().lines;
const title=()=>inStory()?storyTitle:isGarden()?poem:book().title;
const charAt=(word,i)=>({text:word.text[i],py:[word.py[i]]});
const gridChars=()=>isGarden() && mode===0 ? [charAt(books[0].write,0),charAt(books[1].write,1),...extra] : [...book().write.text].map((_,i)=>charAt(book().write,i));
const sessionKey=()=>[unit,mode,isGarden()&&(mode===0||mode===3)?garden:0].join('/');
const paperKey=()=>mode===0&&garden===4?'picture':gridChars()[selected].text;
function save(){
  if(!source){
    progressData.sessions[sessionKey()]={line,selected,step,choice,done,masked,bagOrder,group};
    if(isGarden()&&mode===0)progressData.garden=garden;
  }
  progressData.place={unit,mode,garden,source,currentPage,showPY,rate};
  try{localStorage.setItem(storeKey,JSON.stringify(progressData));}
  catch{if(!saveFailed)toast('存储空间不可用，本次进度仅在当前页保留');saveFailed=true;}
}
function restore(){
  const s=progressData.sessions[sessionKey()]||{};
  line=s.line??-1;selected=s.selected??0;step=s.step??0;choice=s.choice??-1;
  done=!!s.done;masked=!!s.masked;bagOrder=s.bagOrder??shuffle([0,1,2,3,4,5]);
  group=s.group||[];
  if(isGarden()&&mode===0&&garden===2)group=group.map(w=>roots.find(r=>r.text===w.text));
}
function enter(u,m,g=0,selectIndex){
  if(!source&&unit===u&&mode===m&&garden===g&&selectIndex===undefined)return;
  stop();save();
  source=false;unit=u;mode=m;garden=g;
  restore();
  if(selectIndex!==undefined)selected=selectIndex;
  render();
}
function openLesson(p,m,index){
  const u=books.findLastIndex(b=>b.page<=p);
  const g=p===83?7:p===82?6:p===81?2:0;
  enter(u,m,g,index);
}
function leaveReader(){
  if(currentPage>=73&&currentPage<=83&&currentPage!==page()){
    const p=currentPage;
    if(p>=80)openLesson(p,p>=82&&mode===3?3:0);
    else openLesson(p,mode);
  }else enter(unit,mode,garden);
}
function pinyin({text,py},hideFrom=Infinity) {
  let j=0;
  return `<span class="han">${[...text].map((c,i)=>/[一-龥]/.test(c)?
    `<span class="glyph ${i>=hideFrom?'blank':''}"><small>${py[j++]}</small>${c}</span>`:
    `<span class="punct">${c}</span>`).join('')}</span>`;
}
function toast(s){
  clearTimeout(noticeTimer);
  $('#notice').textContent=s;
  $('#notice').hidden=false;
  noticeTimer=setTimeout(()=>$('#notice').hidden=true,1800);
}
function stop(){
  practice.reset();
  audio.onended=audio.onerror=null;
  audio.pause();
  queue=[];
  playing=paused=waiting=follow=false;
  syncPlay();
}
function syncPlay(){
  const b=$('[data-do="play"]');
  if(b)b.innerHTML=icon(playing&&!paused&&!waiting?Pause:Play)+(waiting?(queue.length?'下一句':'读完了'):playing?(paused?'继续读':'暂停'):'听全文');
  const echo=$('[data-do="follow"]');
  if(echo){
    echo.setAttribute('aria-pressed',String(follow));
    echo.innerHTML=icon(AudioLines)+(follow?'退出跟读':'跟读');
  }
  all('.verse').forEach((b,j)=>b.classList.toggle('current',j===line));
  if(echo)practice.sync(follow,waiting,line,lines().length);
}
function waitForReader(){
  waiting=true;syncPlay();
}
function playClip(s,after){
  audio.src=clips.get(s);audio.playbackRate=rate;
  audio.onended=after||null;
  audio.onerror=()=>{stop();toast('这一段没有播放成功');};
  audio.play().catch(e=>{if(e.name!=='AbortError'){stop();toast('请再点一次播放');}});
}
function speak(text){stop();playClip(text);}
function advance(){
  if(!queue.length){stop();return;}
  line=queue.shift();
  syncPlay();
  const el=$('[data-do="line:'+line+'"]');
  if(follow&&single.matches)window.scrollTo(0,0);
  else if(el && $('#verses').scrollHeight>$('#verses').clientHeight)el.scrollIntoView({block:'nearest'});
  updateScene();
  playClip(lines()[line].text,()=>{
    if(!follow)return advance();
    waitForReader();
  });
  save();
  context();
}
function read(start,whole=false,echo=false){
  stop();
  playing=true;follow=echo;
  queue=whole?lines().map((_,i)=>i).slice(start):[start];
  advance();
}
function context(){
  let label=source?(currentPage<2||currentPage>110?pageName(currentPage):'课本 '+spread().join('–')+' 页'):book().title.text;
  let info=modeNames[mode];
  if(source){
    info=spread().map(p=>p>=80&&p<=83?gardenNames.filter((_,i)=>gardenPages[i]===p).join('、'):p>110?pageName(p):entry(p)?.[1]||pageName(p)).join('，');
    info=[hit?'点读 '+hit.text:'',section(currentPage),currentPage>=2&&currentPage<=110?'当前课文 '+entry(currentPage)[1]:'',info].filter(Boolean).join(' · ');
  } else if(mode===4){
    const park=$('#park');label=park?.dataset.lesson||label;info=park?.dataset.topic||info;
    all('.lessons button').forEach((b,i)=>b.classList.toggle('active',i===activeLesson()));
  }
  else if(mode===3&&isGarden())info+=' · '+title().text;
  else if(mode===3)info=modeNames[mode];
  else if(mode===1)info+=' '+book().read.text[selected]+'，'+examples[unit][selected];
  else if(mode===2||isGarden()&&garden===5)info+=' '+gridChars()[selected].text+' 的笔顺';
  else if(isGarden())info=gardenNames[garden];
  const text=source?'':(mode===0||mode===3)&&(!isGarden()||garden>=6)?lines().map(l=>l.text).join(''):'';
  $('#stage').dataset.title=label+(source?'':' · '+info);
  $('#stage').dataset.context=[source?'':'第六单元 · 识字',!source&&mode===4?label:'',info,text,!source&&line>=0?'当前句 '+lines()[line]?.text:''].filter(Boolean).join('\n');
  document.dispatchEvent(new CustomEvent('china-context'));
}
function reset(){
  stop();delete progressData.sessions[sessionKey()];restore();
}
function shuffle(a){
  const list=[...a];
  for(let j=list.length-1;j>0;j--){const i=Math.floor(Math.random()*(j+1));[list[i],list[j]]=[list[j],list[i]];}
  return list;
}
function header(){
  document.body.classList.toggle('no-py',!showPY);
  $('#top').innerHTML=`<div class="brand">${icon(BookOpenText)}<div>一年级语文 <small>上册</small><span>${source?'统编版 · 全册':'第六单元 · 识字'}</span></div></div>
   <div class="lessons">${source?btn('toc',currentPage<2||currentPage>110?pageName(currentPage):entry(currentPage)[1],List):books.map((b,i)=>btn('lesson:'+i,(i<4?'<em>'+(i+5)+'</em>':'')+b.title.text,null,i===unit?'active':'')).join('')}</div>
   <div class="booktools">${btn('toc','目录',List,'source','id="catalog"')}${btn('source',source?'回课堂':'课本原页',source?X:BookOpen,'source')}</div>`;
  $('#modes').hidden=source;
  $('#modes').innerHTML=`<div class="row">${[3,0,1,2,4].map(i=>btn('mode:'+i,isGarden()&&i===0?'逛园地':modeNames[i],[Headphones,Grid2x2,PenLine,Box,Gamepad2][i],i===mode?'on':'')).join('')}</div>
   <div class="row extras" ${mode===4?'hidden':''}>${btn('py','拼音',null,'toggle',`aria-pressed="${showPY}"`)}
   <span class="pagehint">第 ${page()} 页</span></div>`;
}
function activeLesson(){return Number($('#park')?.dataset.unit??unit);}
function page(){
  if(!source&&mode===4&&$('#park')?.dataset.page)return Number($('#park').dataset.page);
  if(isGarden())return mode===1||mode===2?80:gardenPages[garden];
  return book().page+Number(unit>0&&(mode===1||mode===2||unit===3));
}
function render(){
  closeGames?.();closeGames=null;
  film?.dispose();film=null;
  writer?.cancelQuiz();writer=null;
  header();
  const stage=$('#stage');
  stage.className=source?'source-view':'u'+unit;
  stage.innerHTML=source?reader():mode===4?'<div id="park"></div>':mode===3?filmView():mode===1?recognize():mode===2?writeView():isGarden()?gardenView():classroom();
  if(!source&&mode===4)closeGames=openGames($('#park'),{unit,strokes,speak,stop,icon,shuffle,progress:progressData,save,context});
  if(!source&&mode===3)film=playback();
  if(!source&&inStory()&&mode===0){
    for(const p of all('.story .verse .punct')){
      const glyph=p.textContent==='“'?p.nextElementSibling:p.previousElementSibling;
      if(!glyph)continue;
      const pair=document.createElement('span');
      pair.className='compound';
      glyph.replaceWith(pair);
      if(p.textContent==='“')pair.append(p,glyph);
      else pair.append(glyph,p);
    }
  }
  if(!source&&$('#board'))setupBoard();
  if(!source&&$('#paper'))setupPaper();
  syncPlay();context();updateScene();save();
}
function filmView(){
  return `<section id="film" aria-label="${title().text} 3D 动画">
    <div id="world">
      <div id="filmhead"><div>${isGarden()?[6,7].map((j,k)=>btn('filmbook:'+j,[poem,storyTitle][k].text,null,j===garden?'on':'')).join(''):btn('source',title().text,BookOpen)}</div>
      <div>${tool('camera:-0.15','缩小',ZoomOut)}${tool('camera:0','恢复镜头',LocateFixed)}${tool('camera:0.15','放大',ZoomIn)}</div></div>
      <div id="explore">${btn('explore',['找一找','合一合','收书包','看升旗','赏月','翻开泥土'][inStory()?5:unit],inStory()?Sprout:AudioLines)}<output aria-live="polite"></output></div>
    </div>
    <div class="captionbar">${tool('filmSeek:-1','上一句',ChevronLeft)}<div id="captions"></div>${tool('filmSeek:1','下一句',ChevronRight)}</div>
    <div class="transport">${tool('filmPlay','播放动画',Play)}${tool('filmMute','静音',Volume2)}<time id="elapsed"></time>
      <input id="seek" type="range" min="0" step=".01" value="0" aria-label="动画进度"><time id="duration"></time>
      ${tool('filmSeek:0','从头播放',RotateCcw)}
    </div></section>`;
}
function playback(){
  const k=inStory()?5:unit,offsets=timeline[k],end=offsets.at(-1);
  const seek=$('#seek'),play=$('[data-do="filmPlay"]'),sound=$('[data-do="filmMute"]');
  const stamp=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
  const setLabel=(b,text,i)=>{b.title=text;b.setAttribute('aria-label',text);b.innerHTML=icon(i);};
  seek.max=end;
  $('#duration').textContent=stamp(end);
  let scene,frame,closed=false,last=-1,prev=-1;
  const voice=new Audio(),output=$('#explore output');
  const clearPick=()=>{voice.pause();output.textContent='';};
  function pick(word){
    audio.pause();
    const item=word.startsWith('merge')?fusion[Number(word.slice(5))]:null;
    if(item){const t=fusion.indexOf(item)*2+1.55;audio.currentTime=t;draw(t);}
    if(word===prompts[2]){audio.currentTime=62;draw(62);}
    output.textContent=item?item.parts+' → '+item.result.text:word;
    voice.src=clips.get(item?item.hint:word);
    voice.muted=audio.muted;
    voice.play().catch(e=>{if(!closed&&e.name!=='AbortError')toast('请再点一次');});
    remember();save();
  }
  try{scene=openScene($('#world'),k,pick);}catch(e){
    console.error(e);
    $('#world').insertAdjacentHTML('beforeend','<p>当前设备未开启 WebGL 2</p>'+btn('mode:0','读课文',Headphones));
  }
  audio.src='assets/film/'+k+'.mp3';audio.load();audio.playbackRate=1;
  const resume=Math.min(end,progressData.times[k]||0);
  if(resume)audio.currentTime=resume;
  const iconState=()=>setLabel(play,audio.paused?'播放动画':'暂停动画',audio.paused?Play:Pause);
  const remember=()=>{progressData.times[k]=Math.min(end,audio.currentTime);};
  audio.onpause=()=>{iconState();remember();save();};
  audio.onplay=iconState;
  const start=()=>{clearPick();scene?.unpack();return audio.play().catch(e=>{if(!closed&&e.name!=='AbortError')toast('请再点一次播放');});};
  const draw=t=>{
    const i=Math.max(0,Math.min(offsets.length-2,offsets.findLastIndex(v=>v<=t)));
    const f=Math.min(1,(t-offsets[i])/(offsets[i+1]-offsets[i]));
    if(prev!==i){
      line=prev=i;
      $('#captions').innerHTML=pinyin(lines()[i]);
      $('[data-do="filmSeek:-1"]').disabled=i===0;
      $('[data-do="filmSeek:1"]').disabled=i===offsets.length-2;
      context();
    }
    if(last!==t){seek.value=t;$('#elapsed').textContent=stamp(t);last=t;}
    scene?.draw(t,i,f);
  };
  let lastFrame=0;
  function tick(now){
    if(closed)return;
    if(now-lastFrame>32&&audio.readyState>=1){draw(audio.currentTime);lastFrame=now;}
    frame=requestAnimationFrame(tick);
  }
  seek.oninput=()=>{clearPick();scene?.unpack();audio.currentTime=+seek.value;draw(+seek.value);remember();save();};
  draw(resume);frame=requestAnimationFrame(tick);
  return {
    remember,
    control(act,n){
      if(act==='silence')voice.pause();
      if(act==='explore'){
        audio.pause();clearPick();scene?.unpack();scene?.adjust(0);
        if(k===5){pick(prompts[2]);return;}
        const t=[6,.55,6.2,5.8,5][k];
        audio.currentTime=t;draw(t);
        output.textContent=['小鸟对什么？','日和月合成什么字？','哪些文具可以装进去？','国旗在哪里？','月亮像什么？'][k];
        if(k===3)start();
        remember();
      }
      if(act==='camera')scene?.adjust(n);
      if(act==='filmPlay'){if(audio.paused)start();else audio.pause();}
      if(act==='filmMute'){audio.muted=!audio.muted;voice.muted=audio.muted;setLabel(sound,audio.muted?'开启声音':'静音',audio.muted?VolumeX:Volume2);}
      if(act==='filmSeek'){const t=n?offsets[prev+n]:0;audio.currentTime=t;draw(t);start();}
    },
    dispose(){
      clearPick();remember();closed=true;cancelAnimationFrame(frame);audio.onpause=audio.onplay=null;
      audio.pause();audio.muted=false;scene?.close();
    }
  };
}
function maskStart(text){
  if(!masked)return Infinity;
  if(unit===0)return text.indexOf('对')+1;
  if(text.includes('，')&&!text.endsWith('，'))return text.indexOf('，')+1;
  if(text.endsWith('，'))return Math.floor((text.length-1)/2);
  return Math.ceil(text.length/2);
}
function classroom(){
  return `<div class="spread ${inStory()?'story':''}">
    <section class="scene" id="scene">${scene()}</section>
    <section class="reading">
     <div class="read-head"><h1>${btn('title',pinyin(title()))}</h1>
     ${isGarden()?'<span class="by">'+(inStory()?'嵇鸿':'（节选） 〔唐〕李白')+'</span>':'<span class="seal">识字</span>'}</div>
     <div id="verses" class="verses count${lines().length}">${lines().map((l,i)=>{
        const hide=inStory()?Infinity:maskStart(l.text);
        return `<button class="verse" data-do="line:${i}" aria-label="${hide===Infinity?l.text:'第'+(i+1)+'句'}">${icon(Volume2)}${pinyin(l,hide)}</button>`;
      }).join('')}</div>
     <div id="practiceVoice" hidden></div>
     <div class="controls">${btn('play','听全文',Play,'primary')}
     ${inStory()?'':btn('mask',masked?'看全文':'背一背',masked?Eye:EyeOff)}
     ${btn('follow','跟读',AudioLines)}
     <select id="speed" aria-label="朗读速度">${[.75,1,1.25].map(v=>`<option value="${v}" ${rate===v?'selected':''}>${v}×</option>`).join('')}</select>
     ${tool('restart','从头听',RotateCcw)}</div>
    </section>
   </div>`;
}
function scene(){
  if(isGarden())return inStory()?`<div class="nut ${done?'found':''}">${art('nut','小松鼠和花生')}<i></i></div><h2>${done?prompts[2]:'小松鼠为什么找不到花生？'}</h2>${btn('dig',done?'再猜一次':'翻开泥土',Sprout,'primary')}`:`${art('moon','明月与竹林','full-art')}<div class="poem-note">小时候，诗人把月亮想成了什么？</div>`;
  if(unit===0)return rhyme();
  if(unit===1)return combine();
  if(unit===2)return bag();
  return `<div class="flagScene ${line>=1?'raised':''}">${art('children','同学们向国旗敬礼')}<img class="flag" alt="五星红旗" src="assets/art/flag.png"></div><div class="flagWords">${wordButtons(book().words)}</div>`;
}
function updateScene(){
  if(source||mode||isGarden())return;
  if(unit===3)$('#scene .flagScene')?.classList.toggle('raised',line>=1);
  if(unit===0&&line>=0)$('#scene').dataset.weather=['rain','petals','mist','petals'][line];
}
function wordButtons(words){
  return words.map(w=>btn('say:'+w.text,pinyin(w),null,'word')).join('');
}
function progress(label,n){
  return `<div class="progress"><strong>${label}</strong> <span>${step+1} / ${n}</span>${tool('reset','重新练习',RotateCcw)}</div>`;
}
function next(n,label='下一题'){
  return btn(step+1===n?'reset':'next',step+1===n?'再来一次':label,step+1===n?RotateCcw:ArrowRight,'primary');
}
function rhyme(){
  const key=step*2;
  const cue=pairs[key],answer=pairs[key+1];
  if(!group.length)group=shuffle([answer,pairs[(key+3)%12],pairs[(key+7)%12]]);
  return `<div class="landscape">${art('mountains','青山、绿柳与桃花')}<div class="weather">${Array.from({length:22},(_,i)=>`<i style="left:${i*47%99}%;animation-delay:-${i*.37}s"></i>`).join('')}</div></div>
    ${progress('对一对',6)}
    <div class="couplet">${btn('say:'+cue.text,pinyin(cue))}<span>对</span>${done?btn('say:'+answer.text,pinyin(answer),null,'solution'):'<b>？</b>'}</div>
    <div class="answers">${done?next(6):group.map(w=>btn('answer:'+w.text,pinyin(w),null,'tile')).join('')}</div>`;
}
const riddles=[
  '白天和夜里，谁给我们光亮？','上面是耕地，下面要出劲。','铅笔的哪一头能写字？','扫地时，什么会扬起来？',
  '一个人在前面，另一个跟着走。','大家聚在一起，人真多！','两棵树，肩并肩。','三棵树，一棵在上，两棵在下。',
  '伤心时，什么会从眼里流下来？','春天，田里钻出了小绿芽。','画框一边高一边低，怎么了？'
];
function combine(){
  let f=fusion[step];
  if(!group.length) group=shuffle([f.parts[0],f.parts.at(-1),...'日月田力小大土人木氵目艹不正'].filter((c,i,a)=>a.indexOf(c)===i).slice(0,4));
  return `${art('plant','孩子们一起种树','full-art')}${progress('合一合',fusion.length)}
   <div class="merge">${done?pinyin(f.result):[...f.parts].map((c,j)=>`${j?' + ':''}<b class="${j<=choice?'filled':''}">${j<=choice?c:'？'}</b>`).join('')}</div>
   <div class="hint">${done?f.hint:riddles[step]}</div>
   <div class="parts">${done?next(fusion.length):group.map(c=>btn('part:'+c,c,null,'tile')).join('')}</div>
   <div class="jump">${btn('forest','木、林、森',Leaf)}${btn('guess','猜字',Lightbulb)}${done?'':btn('clue','提示',Eye)}</div>`;
}
function bag(){
  return `${progress('听一听，收书包',6)}
    <div class="bag-art">${art('bag','书包')}${done?'<strong>'+book().words[bagOrder[step]].text+' 收好了</strong>':btn('listen','听一听',Volume2,'primary')}</div>
    <div class="items">${book().words.map((w,i)=>btn('pack:'+i,pinyin(w),bagOrder.slice(0,step+Number(done)).includes(i)?Check:null,'tile',bagOrder.slice(0,step+Number(done)).includes(i)?'disabled':'')).join('')}</div>
    ${done?next(6,'接着听'):btn('tip','提示',Lightbulb)}
    ${step===5&&done?'<p>你的书包里还有哪些学习用品？</p>':''}`;
}

const dictation=$('#dictation');
let testWords=[],testIndex=0,hadMiss=false,reviewing=false;
const lookup=c=>books.find(b=>b.read.text.includes(c)).read;
function practiceButtons(){
  const missed=progressData.missed.length;
  return btn('quiz','听音选字',Headphones,'primary')+btn('review','复习 '+missed,RotateCcw,'source',missed?'':'disabled');
}
function question(){
  const c=testWords[testIndex],word=lookup(c);
  const choices=shuffle([c,...shuffle([...word.text].filter(q=>q!==c)).slice(0,2)]);
  hadMiss=false;
  dictation.innerHTML=`<div class="row"><h2>${reviewing?'复习错字':'听音选字'}</h2><span>${testIndex+1} / ${testWords.length}</span>${tool('exitQuiz','关闭练习',X)}</div>
    ${btn('say:'+c,'再听一次',Volume2,'listenAgain')}
    <div class="row">${choices.map(q=>btn('pick:'+q,q,null,'tile')).join('')}</div>
    <div id="verdict" role="status"></div>`;
  speak(c);
}
function answerChar(b,v){
  const c=testWords[testIndex],out=$('#verdict');
  if(c!==v){
    hadMiss=true;
    if(!progressData.missed.includes(c))progressData.missed.push(c);
    b.classList.add('miss');out.textContent='再听一遍，找一找';speak(c);
  }else{
    if(!progressData.practiced.includes(c))progressData.practiced.push(c);
    if(!hadMiss)progressData.missed=progressData.missed.filter(w=>w!==c);
    b.classList.add('chosen');
    for(const option of all('#dictation .tile'))option.disabled=true;
    const word=lookup(c),i=word.text.indexOf(c);
    const ex=examples[books.findIndex(a=>a.read===word)][i];
    speak(ex);
    out.innerHTML=pinyin(charAt(word,i))+' '+ex+btn('quizNext',testIndex+1===testWords.length?'完成':'下一题',Check,'primary');
  }
  $('#practice').innerHTML=practiceButtons();
  $('#known').textContent=progressData.practiced.length;
}
dictation.addEventListener('close',()=>{
  if(!dictation.open){stop();dictation.replaceChildren();}
});
function recognize(){
  const word=book().read;
  const c=charAt(word,selected);
  const ex=examples[unit][selected];
  return `<div class="study"><div class="focus">
    <div class="big-char">${btn('say:'+c.text,pinyin(c))}</div>
    ${btn('say:'+ex,ex,Volume2,'example')}
    <div class="row">${tool('prevChar','上一个字',ChevronLeft)}${selected+1} / ${word.text.length}${tool('nextChar','下一个字',ChevronRight)}</div>
    </div><div class="bank"><h2>我会认　<small>本单元已练 <span id="known">${progressData.practiced.length}</span> / 51 字</small></h2>
    <div id="practice" class="row">${practiceButtons()}</div>
    <div class="char-list">${[...word.text].map((_,j)=>btn('char:'+j,pinyin(charAt(word,j)),null,'tile '+(j===selected?'chosen':''))).join('')}</div>
    ${book().words.length?'<h2>读一读</h2><div class="word-list">'+wordButtons(book().words)+'</div>':''}
    ${unit===2?'<div class="tidy">'+[0,1].map(i=>btn('say:'+prompts[i],art(i?'tidy':'desk')+prompts[i])).join('')+'</div>':''}
    </div></div>`;
}
function writeView(){
  const chars=gridChars(),c=chars[selected].text;
  return `<div class="workshop"><div class="char-list">${chars.map((w,i)=>btn('write:'+i,pinyin(w),null,'tile '+(selected===i?'chosen':''))).join('')}</div>
    <div class="copybook"><section><h2>${mode===0?(selected<2?'从上到下':'从左到右'):'看笔顺'} <small>共 ${strokes[c].strokes.length} 笔</small></h2>
    <div id="board" class="grid"></div>
    <div class="row">${btn('demo','看一遍',Play,'primary')}${btn('trace','跟着写',PenLine)}</div>
    <span id="traceStatus" role="status"></span></section>
    <section><h2>自己写</h2><div class="grid"><canvas id="paper" width="720" height="720" aria-label="田字格草稿纸"></canvas></div>
    <div class="row">${tool('undo','撤销一笔',Undo2)}${tool('clear','擦干净',Eraser)}</div></section></div>
    ${mode!==0?art('grid-'+c,'教材范字 '+c,'specimen'):''}</div>`;
}
function setupBoard(){
  const c=gridChars()[selected].text;
  writer=HanziWriter.create('board',c,{width:320,height:320,padding:22,
    charDataLoader:ch=>strokes[ch],showOutline:true,strokeColor:'#20433b',outlineColor:'#e6ebe5',
    strokeAnimationSpeed:.85,delayBetweenStrokes:360,highlightColor:'#de6531',drawingColor:'#0b8965'});
  const svg=$('#board svg');
  svg.setAttribute('viewBox','0 0 320 320');
  svg.setAttribute('preserveAspectRatio','xMidYMid meet');
}
function demo(trace){
  const info=$('#traceStatus');
  writer.cancelQuiz();
  if(!trace){
    info.textContent='看清每一笔从哪里开始';
    writer.animateCharacter({onComplete:()=>{info.textContent='';}});
    return;
  }
  info.textContent='写第 1 笔';
  writer.quiz({showHintAfterMisses:1,highlightOnComplete:true,
    onMistake:()=>info.textContent='看一看提示，再试试',
    onCorrectStroke:s=>info.textContent='写第 '+(s.strokeNum+2)+' 笔',
    onComplete:()=>info.textContent='写完啦！'});
}
function redraw(){
  const canvas=$('#paper'),ctx=canvas.getContext('2d');
  ctx.clearRect(0,0,720,720);
  ctx.lineWidth=20;ctx.strokeStyle='#233d36';ctx.lineJoin=ctx.lineCap='round';
  for(const path of strokesDrawn){
    if(path.length===1){
      ctx.beginPath();ctx.arc(...path[0],ctx.lineWidth/2,0,Math.PI*2);
      ctx.fillStyle=ctx.strokeStyle;ctx.fill();continue;
    }
    ctx.beginPath();ctx.moveTo(...path[0]);
    for(const p of path)ctx.lineTo(...p);
    ctx.stroke();
  }
}
function setupPaper(){
  const canvas=$('#paper');
  strokesDrawn=progressData.drafts[paperKey()]??=[];
  const xy=e=>{const r=canvas.getBoundingClientRect();return [Math.round((e.clientX-r.left)*720/r.width),Math.round((e.clientY-r.top)*720/r.height)];};
  canvas.onlostpointercapture=save;
  canvas.onpointerdown=e=>{
    if(!e.isPrimary)return;
    canvas.setPointerCapture(e.pointerId);strokesDrawn.push([xy(e)]);redraw();
  };
  canvas.onpointermove=e=>{
    if(e.isPrimary&&canvas.hasPointerCapture(e.pointerId)&&strokesDrawn.length){
      strokesDrawn.at(-1).push(xy(e));redraw();
    }
  };
  redraw();
}
function gardenView(){
  const tabs=gardenNames.map((name,i)=>btn('garden:'+i,name,null,i===garden?'on':'')).join('');
  return `<div id="garden">${tabs}</div>${garden>=6?classroom():garden===5?writeView():'<div class="gardenAct">'+activity()+'</div>'}`;
}
function activity(){
  const jobs=book().words;
  if(garden===0){
    if(!group.length)group=shuffle(jobs.filter((_,j)=>j%2));
    return `${progress('谁在这里工作？',4)}<div class="match">${btn('say:'+jobs[step*2].text,pinyin(jobs[step*2]))}${icon(ArrowRight)}${done?pinyin(jobs[step*2+1]):'？'}</div><div class="row">${done?next(4):group.map(w=>btn('job:'+w.text,pinyin(w),null,'tile')).join('')}</div>`;
  }
  if(garden===1){
    return `<h2>读一读，听听哪里不一样</h2><div class="sounds">${[0,2,4,6].map(i=>`<div>${wordButtons(voices.slice(i,i+2))}</div>`).join('')}</div>`;
  }
  if(garden===2){
    if(!group.length)group=shuffle(roots);
    return `${progress('送汉字回家',8)}<div class="sort">${wordButtons([group[step]])}</div>
    <div class="row">${done?next(8):btn('root:0','木字旁',null,'tile')+btn('root:1','草字头',null,'tile')}</div>
    <div class="baskets">${['木字旁','草字头'].map((s,i)=>`<p>${s}　${group.slice(0,step+Number(done)).filter(w=>Math.floor(roots.indexOf(w)/4)===i).map(w=>w.text).join(' ')}</p>`).join('')}</div>`;
  }
  if(garden===3)return `<h2>你在街上认识了哪些字？</h2><div class="signs">${signs.map((w,i)=>btn('say:'+w.text,art('sign'+i,w.text)+pinyin(w))).join('')}</div>`;
  return `<div class="describe"><div>${art('meadow','两个小朋友在山下奔跑')}${btn('say:'+prompts[7],'听一听',Volume2)}</div>
     <section><h2>看图写词语，再说一两句话</h2>
     <div class="row">${[3,6,5].map(i=>btn('say:'+prompts[i],prompts[i],null,'word')).join('')}</div>
     <div class="grid"><canvas id="paper" width="720" height="720" aria-label="看图写字"></canvas></div>
     <div class="row">${tool('undo','撤销一笔',Undo2)}${tool('clear','擦干净',Eraser)}</div></section></div>`;
}
function spread(){
  if(currentPage<2||currentPage>109||single.matches)return [currentPage];
  const p=currentPage-currentPage%2;
  return [p,p+1];
}
const single=matchMedia('(max-width: 760px)');
single.addEventListener('change',()=>{if(source)render();});
function pointActions(){
  if(!points[currentPage])return '';
  const p=currentPage;
  if(hit?.kind==='write'||hit?.kind==='rule')return btn('toWrite','看笔顺',PenLine);
  if(hit?.kind==='char')return btn('toChar','认一认',Grid2x2);
  if(p===80||p===81)return btn('open:'+p+',0','逛园地',Sprout);
  return btn('toFilm','3D 动画',Box);
}
function tapPage(p,n){
  currentPage=p;hit=points[p][n];
  $('#goto').value=p;
  header();context();
  $('#pointAction').innerHTML=pointActions();
  for(const b of all('.hotspot')){
    const [pageNum,j]=b.dataset.do.slice(6).split(',').map(Number);
    b.classList.toggle('current',pageNum===p&&points[p][j].text===hit.text);
  }
  speak(hit.text);
}
function reader(){
  const pp=spread();
  return `<div class="readerbar">${tool('back','上一页',ChevronLeft,pp[0]===-4?'disabled':'')}
   <select id="goto" aria-label="课本页码">${Array.from({length:118},(_,i)=>`<option value="${i-4}" ${i-4===currentPage?'selected':''}>${pageName(i-4)}</option>`).join('')}</select>
   ${tool('forward','下一页',ChevronRight,pp.at(-1)===113?'disabled':'')}
   ${tool('less','缩小',ZoomOut,zoom<=1?'disabled':'')}${Math.round(zoom*100)}%${tool('more','放大',ZoomIn,zoom>=2.5?'disabled':'')}
   <span id="pointAction">${pointActions()}</span></div>
   <div class="pages"><div class="sheet" style="--zoom:${zoom};--num:${pp.length}">${pp.map(p=>`<div class="leaf"><img src="assets/pages/page-${String(p+5).padStart(3,'0')}.jpg" alt="${pageName(p)}">${layer(p,btn)}</div>`).join('')}</div></div>`;
}
function goPage(n){
  stop();save();source=true;hit=null;
  currentPage=Math.max(-4,Math.min(113,n));
  render();
}
document.addEventListener('change',e=>{if(e.target.id==='goto')goPage(+e.target.value);if(e.target.id==='speed'){rate=+e.target.value;audio.playbackRate=rate;save();}});
document.addEventListener('keydown',e=>{
  if($('#toc').open||!source||e.target.tagName==='SELECT')return;
  if(e.key==='ArrowRight')goPage(spread().at(-1)+1);
  if(e.key==='ArrowLeft')goPage(spread()[0]-1);
  if(e.key==='Escape')leaveReader();
});

function refreshScene(){
  $('#scene').innerHTML=scene();
  updateScene();
}
function retry(b){
  b.classList.add('miss');
  setTimeout(()=>b.classList.remove('miss'),500);
  toast('再试一试');
}
function jump(n){
  step=n;done=false;choice=-1;group=[];
  if(isGarden())render();else refreshScene();
}
function packVoice(){speak(book().words[bagOrder[step]].text);}
document.addEventListener('click',event=>{
  const b=event.target.closest('[data-do]');
  if(!b)return;
  const [act,v]=b.dataset.do.split(':'),i=Number(v);
  switch(act){
    case 'beginTake':case 'endTake':case 'listenTake':case 'sampleVoice':case 'deleteTake':case 'cancelTake':
      if(follow&&waiting)practice.action(act);break;
    case 'toc':{
      practice.interrupt();
      film?.control('silence');
      if(!audio.paused){audio.pause();paused=playing;syncPlay();}
      const p=source?currentPage:page();
      $('#tocbar').innerHTML='<h2>全册目录</h2><input type="search" id="query" aria-label="课名或页码" placeholder="课名或页码">'+tool('close','关闭目录',X);
      const search=()=>{$('#toclist').innerHTML=catalog($('#query').value,p,btn);$('#toclist').scrollTop=0;};
      $('#query').oninput=search;search();
      $('#toc').showModal();
      $('.tocrow.here')?.scrollIntoView({block:'center'});
      break;
    }
    case 'close':$('#toc').close();break;
    case 'page':$('#toc').close();zoom=1;goPage(i);break;
    case 'open':{
      const [p,m]=v.split(',').map(Number);
      $('#toc').close();openLesson(p,m);break;
    }
    case 'lesson':
      if(unit!==i)enter(i,mode,i!==4?0:mode===3?6:progressData.garden);
      else if(mode===4&&activeLesson()!==i)render();
      break;
    case 'mode':
      if(mode!==i)enter(activeLesson(),i,activeLesson()===4?(i===3&&garden<6?6:garden):0);
      break;
    case 'filmbook':enter(4,3,i);break;
    case 'explore':case 'filmPlay':case 'filmMute':case 'filmSeek':case 'camera':film?.control(act,i);break;
    case 'garden':enter(4,0,i);break;
    case 'py':showPY=!showPY;header();break;
    case 'title':speak(title().text);break;
    case 'line':
      if(masked)b.querySelectorAll('.blank').forEach(c=>c.classList.remove('blank'));
      read(i,follow,follow);break;
    case 'say':speak(v);break;
    case 'mask':stop();masked=!masked;line=-1;render();break;
    case 'follow':
      if(follow)stop();else read(line<0?0:line,true,true);
      break;
    case 'play':
      if(waiting){waiting=false;advance();}
      else if(playing){if(paused)audio.play().catch(()=>stop());else audio.pause();paused=!paused;syncPlay();}
      else read(0,true);
      break;
    case 'restart':read(0,true,follow);break;
    case 'answer':
      if(v!==pairs[step*2+1].text){retry(b);speak(v);break;}
      done=true;read([0,0,1,1,2,3][step]);refreshScene();break;
    case 'next':jump(step+1);if(unit===2)packVoice();break;
    case 'reset':reset();render();break;
    case 'part':{
      const f=fusion[step];
      if(v!==f.parts[choice+1]){retry(b);break;}
      choice++;
      if(choice+1===f.parts.length){done=true;speak(f.result.text);}
      refreshScene();break;
    }
    case 'forest':jump(6);break;
    case 'guess':jump(8);break;
    case 'clue':toast('下一块是“'+fusion[step].parts[choice+1]+'”');break;
    case 'listen':packVoice();break;
    case 'tip':toast(book().words[bagOrder[step]].text);break;
    case 'pack':
      if(done)break;
      if(i!==bagOrder[step]){retry(b);packVoice();break;}
      done=true;packVoice();refreshScene();break;
    case 'dig':done=!done;if(done)speak(prompts[2]);refreshScene();break;
    case 'quiz':case 'review':
      reviewing=act==='review';
      testWords=shuffle(reviewing?progressData.missed:book().read.text);
      testIndex=0;question();dictation.showModal();break;
    case 'pick':answerChar(b,v);break;
    case 'exitQuiz':dictation.close();break;
    case 'quizNext':
      if(++testIndex===testWords.length)dictation.close();else question();
      break;
    case 'char':case 'prevChar':case 'nextChar':{
      const n=book().read.text.length;
      selected=act==='char'?i:(selected+(act==='nextChar'?1:-1)+n)%n;
      render();speak(book().read.text[selected]);break;
    }
    case 'write':
      if(i!==selected){selected=i;render();}
      speak(gridChars()[i].text);break;
    case 'trace':case 'demo':demo(act==='trace');break;
    case 'clear':strokesDrawn.length=0;redraw();break;
    case 'undo':strokesDrawn.pop();redraw();break;
    case 'job':
      speak(v);
      if(book().words[step*2+1].text!==v){retry(b);break;}
      done=true;render();break;
    case 'root':
      if(Math.floor(roots.indexOf(group[step])/4)!==i){retry(b);break;}
      done=true;speak(group[step].text);render();break;
    case 'point':tapPage(...v.split(',').map(Number));break;
    case 'toWrite':
      if(hit.kind==='rule')enter(4,0,5,hit.index);
      else openLesson(currentPage,2,hit.index);
      demo(false);break;
    case 'toChar':openLesson(currentPage,1,hit.index);break;
    case 'toFilm':{
      const k=currentPage===83?5:books.findLastIndex(b=>b.page<=currentPage);
      if(hit?.kind==='line')progressData.times[k]=timeline[k][hit.index];
      openLesson(currentPage,3);break;
    }
    case 'source':
      if(source)leaveReader();
      else if($('#park')?.dataset.page)$('#park [data-park=page]').click();
      else{zoom=1;goPage(page());}
      break;
    case 'forward':goPage(spread().at(-1)+1);break;
    case 'back':goPage(spread()[0]-1);break;
    case 'more':case 'less':
      zoom+=act==='more'?.25:-.25;render();break;
  }
  save();
});
window.addEventListener('pagehide',()=>{film?.remember();save();stop();});
try{
  const data=JSON.parse(localStorage.getItem(storeKey));
  if(data?.place&&books[data.place.unit]&&modeNames[data.place.mode]&&gardenNames[data.place.garden]){
    Object.assign(progressData,data);
    ({unit,mode,garden,source,currentPage,showPY,rate}=data.place);
  }
}catch{}
if(location.hash==='#games'){mode=4;source=false;}
restore();render();
