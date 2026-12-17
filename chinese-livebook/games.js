import {ArrowLeft, Volume2, SlidersHorizontal, RotateCcw, ArrowRight, BookOpen, Check, X, Play} from 'lucide';
import {letters,writing,trains,tones,names,ranges,catalogFor,sourceRegions} from './game-bank.js';
import {art,cover,toy,snack,treats,prize} from './game-art.js';

const games=[
  ['听音抓娃娃','听读音，选汉字','#a3e3cc'],['拼读抓娃娃','读准拼音，自己下爪','#ffc1aa'],
  ['词语小卖部','听一听，找词卡','#ffe391'],['拼读蛋糕坊','读课文，装饰蛋糕','#ffc6d8'],
  ['声调飞车','双人听音竞速','#a6d9fc'],['笔顺接力赛','双人比一比笔顺','#f9d096'],
  ['白鹅回家','听声调，送白鹅','#9de1e8'],['拼音小火车','拼好三拼音节再发车','#cccbff']
];
const tag=(action,label,cls='',attrs='')=>`<button type="button" class="${cls}" data-park="${action}" ${attrs}>${label}</button>`;
const one=(a,fn)=>a.map(fn).join('');
const teams=['青瓜队','桃子队'];
const choose=(value,label,selected)=>`<option value="${value}" ${value===selected?'selected':''}>${label}</option>`;
const disabled=b=>b?'disabled':'';
const ids=['hear','grab','shop','cake','rally','pen','pond','rail'];
const pickups=['小熊','兔子','豆苗','小猫','小鸟','桃子'];
const motion=()=>matchMedia('(prefers-reduced-motion:reduce)').matches;
const keyNames=[['a','s','d'],['j','k','l']];
function strokeTile(paths,count,ghost=[]){
  return `<svg class="stroke-tile" viewBox="0 0 1024 1024" aria-hidden="true"><path d="M0 512H1024M512 0V1024" fill="none" stroke="#ffc2ae" stroke-width="14" stroke-dasharray="30 20"/><g transform="translate(0 900) scale(1 -1)">${one(ghost,p=>`<path d="${p}" fill="#e1e9e4"/>`)}${one(paths,(p,i)=>`<path d="${p}" fill="${i>=count?'#dae3dc':i===count-1?'#da483c':'#203c37'}"/>`)}</g></svg>`;
}
const locationOf=q=>names[q.unit]+' · 第 '+q.page+' 页';
function annotated(q){
  const syllables=q.py.split(' ');
  return `<span class="park-text" aria-label="${q.text} ${q.py}">${one([...q.text],(c,i)=>`<span><small>${syllables[i]}</small>${c}</span>`)}</span>`;
}
export function openGames(root,{unit,strokes,speak,stop,icon,shuffle,progress,save,context}){
  const $=s=>root.querySelector(s);
  const record=progress.lessonGames??={};
  let id=-1,source='lesson',limit=5,deck=[],pool=[],index=0,choices=[],rewards=[],redo=new Set();
  let timer,locked=false,selected=0,phase='',marks,score,roundMiss,parts,stroked,feedback;
  const game=()=>games[id][0];
  const current=()=>deck[index];
  const race=()=>id===4||id===5;
  const oral=()=>id>=1&&id<=3;
  const hear=()=>id===0||id===2||id===4||id===6;
  const sources=(n=id)=>[['lesson','本课 · '+names[unit]],['all','第六单元 · 全部课文'],...names.map((name,i)=>[String(i),name+' · 第 '+ranges[i]+' 页']),
    ...(n===0&&progress.missed.length?[['review','复习错字']]:[])];
  function cancel(){clearTimeout(timer);stop();locked=false;}
  function update(){
    const q=id<0?null:current();
    const lesson=q?.unit??(phase==='result'&&deck.every(w=>w.unit===deck[0].unit)?deck[0].unit:unit);
    root.dataset.lesson=names[lesson];
    root.dataset.unit=lesson;
    root.dataset.topic=id<0?'语文游戏':game()+' · '+(q?'第 '+q.page+' 页 · '+q.kind:'本局成绩');
    if(q)root.dataset.page=q.page;else delete root.dataset.page;
    context();
  }
  function showPage(q){
    stop();
    const dialog=document.createElement('dialog');dialog.className='park-dialog park-page';
    dialog.setAttribute('aria-label','课本原页');
    const marks=one(sourceRegions(q),({x,y,w,h})=>
      `<mark style="left:${100*x/521.575}%;top:${100*y/737.008}%;width:${100*w/521.575}%;height:${100*h/737.008}%"></mark>`);
    dialog.innerHTML=`<div class="park-space"><b>${locationOf(q)}</b>${tag('back',icon(X)+'返回游戏')}</div>
      <div class="park-sheet"><img src="assets/pages/page-${String(q.page+5).padStart(3,'0')}.jpg" alt="${locationOf(q)}">${marks}</div>`;
    root.append(dialog);dialog.showModal();
    dialog.querySelector('button').onclick=()=>dialog.close();
    dialog.onclose=()=>dialog.remove();
  }
  function lobby(){
    cancel();id=-1;phase='home';
    root.innerHTML=`<div class="park-home"><div class="park-banner"><div>${art.wheel}<div><h1>西瓜游乐园</h1><p>${names[unit]} · 第 ${ranges[unit]} 页</p></div></div>${tag('settings',icon(SlidersHorizontal)+'老师选题','park-config')}</div>
      <div class="park-menu">${one(games,([name,tip,color],i)=>tag('play:'+i,`<span class="park-cover" style="--tint:${color}">${cover(i,bank('lesson',i)[0])}${record[unit]?.[ids[i]]?'<b>'+icon(Check)+'已完成</b>':''}</span><span class="park-label"><strong>${name}</strong><span>${tip}</span></span>`,'park-card'))}</div></div>`;
    update();
  }
  function bank(s,n=id){return catalogFor(n,s,unit,progress.missed);}
  function configure(){
    stop();
    const dialog=document.createElement('dialog');dialog.className='park-dialog';dialog.setAttribute('aria-label','老师选题');root.append(dialog);
    let draft=id<0?0:id;
    function draw(){
      const options=sources(draft), initial=id===draft&&options.some(([s])=>s===source)?source:options[0][0];
      dialog.innerHTML=`<div class="park-space"><h2>老师选题</h2>${tag('close',icon(X),'','aria-label="关闭选题"')}</div>
      <label>游戏<select id="park-game">${one(games,([name],i)=>choose(i,name,draft))}</select></label>
      <label>题库<select id="park-book">${one(options,([v,t])=>choose(v,t,initial))}</select></label>
      <div class="park-space"><b>勾选要练的题</b>${tag('toggle','全选 / 清空')}</div><div class="park-pool"></div>
      <div class="park-space"><label>每局<select id="park-limit">${one([3,5,8,0],n=>choose(n,n?n+' 题':'全部',limit))}</select></label>${tag('apply',icon(Play)+'开局','park-main')}</div>`;
      function optionsList(){
        const scope=$('#park-book').value,subset=bank(scope,draft);
        const keep=id===draft&&scope===source&&pool.some(q=>subset.includes(q));
        $('.park-pool').innerHTML=one(subset,(q,i)=>`<label><input type="checkbox" ${!keep||pool.includes(q)?'checked':''} value="${i}"><span>${q.text} <small>${q.py}</small><em>${locationOf(q)}</em></span></label>`);
        count();
      }
      $('#park-game').onchange=e=>{draft=+e.target.value;draw();};
      $('#park-book').onchange=optionsList;
      optionsList();
    }
    draw();dialog.showModal();
    function close(){dialog.close();dialog.remove();}
    function count(){const n=dialog.querySelectorAll('input:checked').length;const b=dialog.querySelector('[data-park=apply]');b.disabled=n===0;b.innerHTML=icon(Play)+'开局 · '+Math.min(n,+$('#park-limit').value||n)+' 题';}
    dialog.oncancel=e=>{e.preventDefault();close();};
    dialog.oninput=count;dialog.onchange=count;count();
    dialog.onclick=e=>{
      const action=e.target.closest('[data-park]')?.dataset.park;
      if(action==='close')close();
      if(action==='toggle'){
        const checked=!dialog.querySelector('input:checked');
        dialog.querySelectorAll('input').forEach(c=>c.checked=checked);count();
      }
      if(action==='apply'){
        const scope=$('#park-book').value,all=bank(scope,draft),picked=[...dialog.querySelectorAll('input:checked')].map(c=>all[+c.value]);
        limit=+$('#park-limit').value;close();start(draft,scope,picked);
      }
      e.stopPropagation();
    };
  }
  function start(n,scope,questions){
    cancel();id=n;source=scope??'lesson';pool=questions||bank(source);
    if(!pool.length)return lobby();
    deck=shuffle(pool).slice(0,limit||pool.length);index=0;rewards=[];redo=new Set();score=[0,0];
    prepare();
  }
  function alt(q,values,k=3){return shuffle([q,...shuffle([...new Set(values)].filter(v=>v!==q)).slice(0,k-1)]);}
  function prepare(){
    const q=current();locked=false;selected=0;marks=[false,false];roundMiss=[false,false];stroked=[0,0];parts=[];feedback=['',''];
    phase=id===2?'shopping':'answer';
    if(id===0){
      const other=letters.filter(a=>a.unit===q.unit&&a.py!==q.py);
      choices=alt(q.text,other.map(a=>a.text),4);
    }else if(id===2){
      choices=bank(String(q.unit)).filter(w=>w.page===q.page);
    }else if(id===4){
      const set=alt(q.py,tones(q.py));choices=[set,shuffle(set)];
    }
    else if(id===6)choices=shuffle(tones(q.py));
    else if(id===7)choices=q.parts.map((p,i)=>alt(p,i===2?tones(p):trains.filter(a=>a.unit===q.unit).map(a=>a.parts[i])));
    else if(id===5){
      const paths=strokes[q.text].strokes;
      const sameLesson=writing.filter(w=>w.unit===q.unit&&w!==q).flatMap(w=>strokes[w.text].strokes);
      choices=paths.map(p=>alt(p,paths.length>=3?paths:[...paths,...sameLesson]));
    }
    draw();update();if(hear())speak(q.text);
  }
  function bar(){return `<div class="park-bar">${tag('home',icon(ArrowLeft)+'游戏厅')}<h2>${game()}</h2><span>${index+1} / ${deck.length}</span>${tag('settings',icon(SlidersHorizontal)+'选题','',disabled(locked))}</div>`;}
  function listen(){return tag('sound',icon(Volume2)+(id===2&&phase==='shopping'?'再听一次':oral()?'听示范':hear()?'再听一次':'听读音'),'park-audio');}
  function collected(){return `<div class="park-prizes"><span>${['抓到','抓到','已买','装饰','','','已送回','已发车'][id]} ${rewards.length}</span>${one(rewards.slice(-8),r=>`<i>${r}</i>`)}</div>`;}
  function draw(){
    const q=current();
    root.innerHTML=`<div class="park-live ${ids[id]}" style="--tint:${games[id][2]}">${bar()}
      <div class="park-origin"><span>${locationOf(q)} · ${q.kind}</span>${tag('page',icon(BookOpen)+'查看课本')}</div>
      <section class="park-board">${[claw,claw,bakery,bakery,duel,duel,pond,rail][id](q)}</section>
      <div class="park-bottom">${race()?'<b>先答对得 2 分，随后答对得 1 分</b>':collected()}<output role="status"></output></div></div>`;
  }
  function promptBox(q,tip){return `<div class="park-prompt"><strong>${tip}</strong>${listen()}</div>`;}
  function judge(q){return `<div class="park-judge">${id===1?'<span>'+q.py+'</span>':annotated(q)}${listen()}<small>请老师或家长听读后判断</small><div>${tag('again','再读一次')}${tag('accept','读对了'+icon(Check),'park-main')}</div></div>`;}
  function claw(q){
    const manual=id===1;
    return `${manual&&phase==='answer'?judge(q):promptBox(q,manual?'选一个喜欢的娃娃，再按下爪':'听一听，哪个字读这个音？')}
    <div class="park-machine" style="--slot:${selected}"><div class="park-hook">${art.claw}</div>
    ${one([0,1,2,3],i=>tag('pick:'+i,toy((i+index)%6)+`<span>${manual?pickups[(i+index)%6]:choices[i]}</span>`,'park-doll '+(selected===i&&manual?'aimed':''),disabled(locked||manual&&phase!=='aim')))}</div>
    ${manual&&phase==='aim'?`<div class="park-tools">${tag('left',icon(ArrowLeft),'','aria-label="向左移动"')}${tag('drop','下爪','park-main')}${tag('right',icon(ArrowRight),'','aria-label="向右移动"')}</div>`:''}`;
  }
  function cake(){return `<div class="park-cake">${art.cake}${one(rewards.slice(-8),(r,i)=>`<i style="left:${[47,29,65,19,74,38,57,48][i]}%;top:${[12,29,29,64,64,63,63,42][i]}%">${r}</i>`)}</div>`;}
  function bakery(q){
    if(id===2){
      const picking=phase==='shopping';
      const tip=['听一听，找出这组对子','听一听，找出这个词','听一听，找出这件文具','听一听，找出这个词','听一听，找出这个词'][q.unit];
      return `<div class="park-bakery">${picking?promptBox(q,tip):`<div class="park-basket">${prize(q)}</div>${judge(q)}`}</div>
        <div class="park-shelf stock-${choices.length}">${one(choices,(w,i)=>tag('card:'+i,(w.unit===2?prize(w):'')+'<b>'+w.text+'</b>',(!picking&&q===w)?'selected':'',disabled(!picking)))}</div>`;
    }
    const decorating=phase==='decorate';
    return `<div class="park-bakery">${cake()}${decorating?`<div>${annotated(q)}<h3>读对啦！选一个装饰放上去</h3></div>`:judge(q)}</div>
      <div class="park-shelf">${one(treats,(t,i)=>tag('food:'+i,snack(i),'',disabled(!decorating)+' aria-label="装饰'+t+'"'))}</div>`;
  }

  function duel(q){
    const pen=id===5;
    return `${promptBox(q,pen?'按笔顺写「'+q.text+'」，找出下一笔':'听一听，选出正确的声调')}
    <div class="park-routes">${one(teams,(name,i)=>`<div><b>${name}　${score[i]}</b><div class="park-lane"><i style="left:${100*score[i]/(deck.length*2)}%">${art.car[i]}</i></div></div>`)}</div>
    <div class="park-panels">${one(teams,(_,i)=>panel(q,i))}</div>`;
  }
  function panel(q,i){
    const pen=id===5,paths=pen?strokes[q.text].strokes:[],name=teams[i];
    return `<div class="park-team" data-team="${i}"><strong>${name}　${marks[i]?feedback[i]:pen?'第 '+(stroked[i]+1)+' 笔':'选拼音'}</strong>
      <div class="park-controls">${pen?strokeTile(paths,stroked[i]):''}${!marks[i]?one(pen?choices[stroked[i]]:choices[i],(v,j)=>tag('team:'+i+':'+j,(pen?strokeTile([v],1,paths):v)+'<kbd>'+keyNames[i][j].toUpperCase()+'</kbd>','',`aria-label="${name} ${pen?'笔画 '+(j+1):v}"`)):`<b>完成 ${icon(Check)}</b>`}</div></div>`;
  }
  function pond(q){
    return `${promptBox(q,'听读音，送小白鹅回家')}<div class="park-water">${one(choices,(v,i)=>tag('pick:'+i,art.goose+'<span>'+v+'</span>','park-goose'))}<div class="park-nest">鹅窝</div></div>`;
  }
  function rail(q){
    const n=parts.length;
    return `${promptBox(q,'把「'+q.text+'」的拼音车厢连起来')}<strong class="park-syllable">${q.py}</strong>
      <div class="park-track"><div class="park-train">${art.train}${one(q.parts,(_,i)=>`<span class="${i<n?'hit':''}">${parts[i]||'?'}</span>`)}</div></div>
      <div class="park-tools">${n===3?tag('depart','发车'+icon(ArrowRight),'park-main'):`<b>${['声母','介母','韵母'][n]}</b>${one(choices[n],(v,i)=>tag('pick:'+i,v,'park-part'))}`}</div>`;
  }
  function outcome(){
    cancel();phase='result';
    for(const u of new Set(deck.map(q=>q.unit))){
      const completed=record[u]??={};completed[ids[id]]=(completed[ids[id]]||0)+1;
    }
    save();update();
    const message=race()?(score[0]===score[1]?'两队平局':teams[Number(score[1]>score[0])]+'获胜'):'闯关成功';
    root.innerHTML=`<div class="park-end"><div>${id===3?cake():art.star}</div><h2>${message}</h2>
    <p>${race()?teams[0]+' '+score[0]+' 分　'+teams[1]+' '+score[1]+' 分':game()+' · 完成 '+deck.length+' 题，首次通过 '+(deck.length-redo.size)+' 题'}</p>
    <div class="park-summary">${one(deck,(q,i)=>tag('word:'+i,`<small>${q.py}</small>${q.text}<em>${locationOf(q)}</em>`,redo.has(q)?'retry-word':''))}</div>
    <div class="park-tools">${tag('home','游戏厅')}${tag('restart',icon(RotateCcw)+'再来一局','park-main')}${redo.size?tag('retry','再练 '+redo.size+' 题'):''}</div></div>`;
  }
  function miss(b,team=0){
    const q=current();redo.add(q);roundMiss[team]=true;
    if(id===0&&!progress.missed.includes(q.text)){progress.missed.push(q.text);save();}
    root.querySelectorAll('.park-error').forEach(el=>el.classList.remove('park-error'));
    void b.offsetWidth;b.classList.add('park-error');
    if(hear()&&!race())speak(q.text);
    $('output').textContent=(race()?teams[team]+'，':'')+(id===5?'看清位置，再选一笔':phase==='shopping'?'听一听，再找一找':oral()?'听一听，再读一次':'再试一次！');
  }
  function success(reward='',delay=0){
    const q=current();locked=true;
    if(id===0){
      if(!progress.practiced.includes(q.text))progress.practiced.push(q.text);
      if(!roundMiss[0])progress.missed=progress.missed.filter(c=>c!==q.text);
      save();
    }
    const word=q.text;speak(id===0?q.example:word);
    root.querySelectorAll('.park-error').forEach(el=>el.classList.remove('park-error'));
    $('.park-board').classList.add('park-correct');
    $('.park-bar [data-park=settings]').disabled=true;
    $('.park-board').querySelectorAll('button').forEach(b=>b.disabled=true);
    function settle(){
      locked=false;phase='won';if(reward)rewards.push(reward);
      $('.park-bar [data-park=settings]').disabled=false;
      const message=word+'　'+q.py+(id===0?tag('example',q.example+' · 第 '+q.examplePage+' 页'):'');
      if(id===3){$('.park-cake').outerHTML=cake();$('.park-bakery h3').textContent='装饰好啦！';}
      if(id===2)$('.park-bakery').innerHTML=`<div class="park-basket">${prize(q)}${annotated(q)}</div>`;
      $('.park-bottom').innerHTML=(race()?'':collected())+`<output role="status">${message}</output>`+tag('next',(index+1===deck.length?'看成绩':'下一题')+icon(ArrowRight),'park-main');
      $('[data-park=next]').focus({preventScroll:true});
    }
    if(delay&&!motion())timer=setTimeout(settle,delay);else settle();
  }
  function grab(i){
    const box=$('.park-machine');box.style.setProperty('--slot',i);
    box.classList.add('catching');box.querySelectorAll('button')[i].classList.add('caught');
    success(toy((i+index)%6),1050);
  }
  function compete(b,t,i){
    if(marks[t])return;
    const q=current();
    if(id===5){
      const k=stroked[t],paths=strokes[q.text].strokes;
      if(choices[k][i]!==paths[k])return miss(b,t);
      if(++stroked[t]<paths.length){
        b.closest('.park-team').outerHTML=panel(q,t);$('output').textContent='';return;
      }
    }else if(choices[t][i]!==q.py)return miss(b,t);
    const gain=marks[1-t]?1:2;
    marks[t]=true;score[t]+=gain;feedback[t]='答对了！+'+gain+' 分';
    b.closest('.park-team').outerHTML=panel(q,t);
    $('output').textContent='';
    const lane=root.querySelectorAll('.park-routes>div')[t];
    lane.querySelector('b').textContent=teams[t]+'　'+score[t];
    lane.querySelector('i').style.left=100*score[t]/(deck.length*2)+'%';
    if(marks.every(Boolean))success();
  }
  function act(e){
    const b=e.target.closest('[data-park]');if(!b||b.disabled||b.closest('dialog'))return;
    const [action,v,w]=b.dataset.park.split(':'),i=Number(v),q=current();
    if(action==='home')return lobby();
    if(locked)return;
    if(action==='settings')return configure();
    if(action==='play')return start(i);
    if(action==='page')return showPage(q);
    if(action==='example')return showPage({unit:q.unit,page:q.examplePage,text:q.example});
    if(action==='sound')return speak(q.text);
    if(action==='word')return speak(deck[i].text);
    if(action==='restart')return start(id,source,pool);
    if(action==='retry')return start(id,source,[...redo]);
    if(action==='next'){stop();return ++index===deck.length?outcome():prepare();}
    if(phase==='won')return;
    switch(action){
      case 'team':return compete(b,i,+w);
      case 'again':if(id!==2)speak(q.text);return miss(b);
      case 'accept':
        if(id===2)return success(prize(q));
        phase=id===1?'aim':'decorate';draw();return;
      case 'food':return success(snack(i));
      case 'card':
        if(choices[i]!==q)return miss(b);
        phase='answer';draw();return;
      case 'drop':return grab(selected);
      case 'left':case 'right':selected=(selected+(action==='left'?3:1))%4;break;
      case 'depart':$('.park-train').classList.add('departing');return success(art.train,950);
      case 'pick':
        if(id===0)return choices[i]===q.text?grab(i):miss(b);
        if(id===1)selected=i;
        if(id===6){
          if(choices[i]!==q.py)return miss(b);
          const start=b.getBoundingClientRect(),end=$('.park-nest').getBoundingClientRect();
          b.style.setProperty('--dx',end.x+end.width/2-start.x-start.width/2+'px');
          b.style.setProperty('--dy',end.y+end.height/2-start.y-start.height/2+'px');
          b.classList.add('flying');return success(art.goose,810);
        }
        if(id===7){
          const k=parts.length;if(choices[k][i]!==q.parts[k])return miss(b);
          parts.push(q.parts[k]);draw();return;
        }
        break;
    }
    $('.park-machine').style.setProperty('--slot',selected);
    root.querySelectorAll('.park-doll').forEach((el,i)=>el.classList.toggle('aimed',i===selected));
  }
  function keys(e){
    if(e.repeat||e.ctrlKey||e.altKey||e.metaKey||document.querySelector('dialog[open]')||phase==='home'||phase==='result'||locked)return;
    const key=e.key.toLowerCase();let target='';
    if(phase==='won'&&key==='enter')target='next';
    else if(id===1&&phase==='aim')target=({arrowleft:'left',arrowright:'right',' ':'drop'})[key];
    else if(race())keyNames.forEach((row,i)=>{if(row.includes(key))target='team:'+i+':'+row.indexOf(key);});
    else if([0,6,7].includes(id)&&'1234'.includes(key))target='pick:'+(Number(key)-1);
    const el=target&&$('[data-park="'+target+'"]');if(el){e.preventDefault();el.click();}
  }
  root.addEventListener('click',act);document.addEventListener('keydown',keys);lobby();
  return ()=>{cancel();root.removeEventListener('click',act);document.removeEventListener('keydown',keys);};
}
