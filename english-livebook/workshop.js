import {practice,progress,canonicalAnswer,isCorrect} from './exercises.js'
import {listeningPages,practiceText} from './speech.mjs'

const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const configs={
  5:{
    activities:{warm:['热身','动物小测',79],quiz:['阅读','课文理解'],grammar:['语法','现在进行时',83],listening:['听说','Animal Stars',85],writing:['写作','动物档案',92]},
    gapPages:[[82,'鸽子填空'],[83,'语法填空'],[90,'渡渡鸟填空']],
    prompts:{
      84:['看画面，写配音词',['它是什么动物？','它正在做什么？','它有什么特别之处？'],['This is a…','Look! It is…','It can…']],
      91:['讲述一种已灭绝动物的故事',['它以前生活在哪里？','它有什么特点和习性？','它为什么灭绝了？','我们能从中学到什么？'],['It lived…','It was…','It died out because…','We need to…']],
      92:['制作动物档案',['介绍你选的动物','它生活在哪里？','它有什么特殊本领？','我们如何保护它？'],['This profile is about…','It lives…','It can…','We can help by…']]
    },
    storage:'unit5',defaultWriting:92,reflectionPage:93,
    reflection:['我能描述人与动物的关系','我能用现在进行时描述动物的动作','我能解释为什么要保护动物'],
    warmKey:'warm',listeningKey:'listening',grammarKey:83,
    listening:{
      title:'自编听力 · 救援犬 Bingjie',
      helper:'helper',helperLabel:'听搜救犬 Bingjie 的故事',helperText:practiceText.helper,
      phraseGroups:[['/ɜː/',['work','thirteen','learn','earthquake']],['/ə/',['over','after']]],
      dialogue:{title:'两人对话 · 导盲犬',page:87,prompt:'听提问，试着用英语回答，再听示范。',questionKey:'ask',replyKey:'reply',question:practiceText.ask,reply:practiceText.reply}
    }
  },
  6:{
    activities:{warm:['热身','植物小测',95],quiz:['阅读','课文理解'],grammar:['语法','一般将来时',99],listening:['听说','植物与玉米',101],writing:['写作','植物与茶',100]},
    gapPages:[[98,'植物填空'],[99,'语法填空'],[102,'玉米笔记'],[103,'玉米用途'],[106,'茶文化对比']],
    prompts:{
      100:['我的植树节计划',['植物对气候有什么影响？','植物对动物有什么影响？','植物对人类有什么影响？','我打算做些什么？'],['More plants will make the climate…','Animals need plants for…','Plants mean a lot to people because…','I am going to…']],
      107:['Tea and my family',['Who drinks tea in your family?','What kind of tea do they like?','Where do they drink tea?','Who do they drink tea with?','Do they have any stories of drinking tea?','How does tea make them feel?'],['My … drinks tea.','They like…','They usually drink tea…','They drink it with…','Once, …','It makes them feel…']],
      108:['制作植物海报',['海报标题','为什么植物在自然界中重要？','我们怎样利用植物？','植物对文化意味着什么？'],['The … of plants','Animals need them for food. For example, …','We make … from …','It means a lot to … / … is a key part of …']]
    },
    storage:'unit6',defaultWriting:100,reflectionPage:109,
    reflection:['我能用本单元词汇描述植物的作用','我能用一般将来时谈论植物带来的好处','我能说明植物对自然和人类的重要性'],
    warmKey:'u6warm',listeningKey:'u6listening',grammarKey:99,
    listening:{
      title:'自编听力 · Planting Day',
      helper:'unit-6-helper',helperLabel:'听同学们准备植树节的故事',helperText:practiceText['unit-6-helper'],
      phraseGroups:[
        ['/eɪ/',['unit-6-make','unit-6-cake','unit-6-great','unit-6-taste']],
        ['/aɪ/',['unit-6-buy','unit-6-try','unit-6-light','unit-6-high']],
        ['/ɔɪ/',['unit-6-enjoy','unit-6-oil','unit-6-coin','unit-6-joy']]
      ],
      dialogue:{title:'两人对话 · 请求许可',page:103,prompt:'听提问，试着用英语回答，再听示范。',questionKey:'unit-6-ask',replyKey:'unit-6-reply',question:practiceText['unit-6-ask'],reply:practiceText['unit-6-reply']},
      pages:listeningPages
    }
  }
}

export function workshop({$,icon,paint,say,silence,load,save,reader,focus,playCue,pause,note,onOpenPage}){
  let story,mode,writingPage=92,onlyStars=false,stars=new Set(),entryPage=null
  const pane=$('pane')
  const cfg=()=>configs[story.unit]
  const defaultWriting=()=>story.page===104?107:cfg().defaultWriting
  const option=(action,i,label,attrs='')=>'<button data-ws="'+action+'" data-i="'+i+'" '+attrs+'>'+label+'</button>'
  const audio=(name,label)=>option('listen',name,icon('Volume2')+label,'class="listen-button"')
  const gapDone=p=>progress.group(p).solved.size
  const gapTotal=p=>practice[p].length
  function activityId(){
    if(mode==='quiz')return story.page+2
    if(mode==='warm')return cfg().warmKey
    if(mode==='listening')return cfg().listening.pages?.[entryPage]?entryPage:cfg().listeningKey
    if(mode==='grammar')return cfg().grammarKey
    return mode
  }
  function vocab(){
    const list=story.vocabulary
    const count=list.filter(v=>stars.has(v.word)).length
    const head='<div class="wshead"><b>Unit '+story.unit+' 词汇 · '+list.length+'</b>'+option('filter',0,icon('Star')+(onlyStars?'全部词汇':'我的收藏 · '+count),'aria-pressed="'+onlyStars+'"')+'</div>'
    const rows=list.map(({word,meaning,cue},i)=>{
      const saved=stars.has(word)
      if(onlyStars&&!saved)return ''
      return '<article><div class="vocabrow">'+option('term',i,'<strong>'+esc(word)+'</strong>'+icon('Volume2'),'aria-label="朗读 '+esc(word)+'"')+
        option('star',i,icon('Star'),'class="star" aria-label="收藏 '+esc(word)+'" aria-pressed="'+saved+'"')+'</div><small>'+meaning+'</small>'+
        option('evidence',i,esc(cue.en)+icon('Play'),'class="word-evidence" title="播放原句动画"')+
        option('scene',i,icon('Box')+'看场景','class="light"')+' '+pageLink(cue.page)+'</article>'
    }).join('')
    return head+'<div class="wswords">'+(rows||'<p>点词语旁的星标，收藏想再练习的词。</p>')+'</div>'
  }
  function pageLink(page,label='P. '+page){return option('page',page,icon('BookOpen')+label,'class="light"')}
  function gapBar(currentPage){
    const pages=cfg().gapPages
    const totalDone=pages.reduce((sum,[p])=>sum+gapDone(p),0)
    const totalAll=pages.reduce((sum,[p])=>sum+gapTotal(p),0)
    const chips=pages.map(([p,name])=>option('page',p,icon('PencilLine')+'P. '+p+' '+name+' ('+gapDone(p)+'/'+gapTotal(p)+')','class="ws-gap-btn'+(p===currentPage?' is-current':'')+'"')).join('')
    return '<div class="ws-gaps"><div class="ws-gaps-head"><b>'+icon('PencilLine')+'课本原页选词填空</b><span>已完成 '+totalDone+' / '+totalAll+'</span></div><div class="ws-gap-list">'+chips+'</div></div>'
  }
  function listening(){
    const l=cfg().listening
    const phrase=names=>names.map(k=>option('listen',k,esc(practiceText[k]||k)+icon('Volume2'))).join(' ')
    return '<hr><h3>听辨元音</h3>'+l.phraseGroups.map(([ipa,names])=>'<p class="phrase">'+ipa+'　'+phrase(names)+'</p>').join('')+
      '<hr><div class="wshead"><b>'+l.dialogue.title+'</b>'+pageLink(l.dialogue.page)+'</div><p>'+l.dialogue.prompt+'</p>'+
      audio(l.dialogue.questionKey,'听提问')+audio(l.dialogue.replyKey,'听回答')+
      '<details><summary>查看对话</summary><p>'+esc(l.dialogue.question)+'</p><p>'+esc(l.dialogue.reply)+'</p></details>'
  }
  function questions(){
    const id=activityId(),rows=practice[id],state=progress.group(id),i=state.step
    if(i===rows.length){
      const score=rows.filter((r,j)=>isCorrect(r,state.answers[j])).length
      return '<div class="wsresult"><h2>首次答对 '+score+' / '+rows.length+'</h2>'+
        rows.map((row,j)=>{
          const key=state.correctChoices[j]??canonicalAnswer(row),right=isCorrect(row,state.answers[j])
          return option('review',j,icon(right?'Check':'X')+esc(row[0].replace('___',row[1][key])),'class="review"')
        }).join('')+
        option('retry',0,'重新练习','class="primary"')+'</div>'
    }
    const row=rows[i],answer=state.answers[i],done=answer!==undefined,[q,options,,why,cue]=row
    const key=canonicalAnswer(row),c=cfg()
    const track=c.listening.pages?.[id]
    const label=mode==='listening'?(track?'自编听力 · '+track.title:c.listening.title):mode==='quiz'?story.title:mode==='warm'?c.activities.warm[1]:c.activities.grammar[1]
    const heading='<div class="wsprogress">'+label+'<b>'+(i+1)+' / '+rows.length+'</b></div>'
    const choices=options.map((s,j)=>{
      const cls=done?(isCorrect(row,j)?'right':j===answer?'wrong':''):''
      return option('answer',j,esc(s),done?'disabled class="'+cls+'"':'')
    }).join('')
    const feedback=done?'<div class="wsfeedback" role="status"><strong>'+(isCorrect(row,answer)?'答对了！':'正确答案是 '+esc(options[key]))+'</strong><p>'+why+'</p>'+
      (cue!=null?option('clip',cue,icon('Volume2')+esc(story.cues[cue].en)):'')+'</div>'+
      option('next',0,i===rows.length-1?'查看结果':'下一题','class="primary"'):''
    const play=track?audio(track.key,'听'+track.title):audio(c.listening.helper,c.listening.helperLabel)
    return heading+(mode==='listening'?play:'')+'<div class="wsquestion"><h2>'+esc(q)+'</h2><div class="wschoices">'+choices+'</div>'+feedback+'</div>'+
      (mode==='listening'?'<details><summary>查看听力原文</summary><p>'+esc(track?practiceText[track.key]:c.listening.helperText)+'</p></details>'+listening():'')
  }
  function writing(){
    const c=cfg(),pages=Object.keys(c.prompts).map(Number)
    if(!pages.includes(writingPage))writingPage=defaultWriting()
    const [,labels,hints]=c.prompts[writingPage],values=load(c.storage+'.draft.'+writingPage,[])
    const marks=load(c.storage+'.reflect',[])
    return '<select id="assignment" aria-label="写作任务">'+Object.entries(c.prompts).map(([p,[name]])=>'<option value="'+p+'" '+(+p===writingPage?'selected':'')+'>'+esc(name)+'</option>').join('')+'</select>'+
      '<div class="wsform">'+labels.map((label,i)=>'<label>'+esc(label)+'<textarea data-field="'+i+'" lang="en" placeholder="'+esc(hints[i])+'">'+esc(values[i]||'')+'</textarea></label>').join('')+'</div>'+
      '<small id="saveDraft">草稿保存在当前浏览器</small><hr><div id="draft"></div>'+option('readDraft',0,icon('Volume2')+'朗读草稿','class="primary"')+
      '<hr><div class="wshead"><b>单元自评</b>'+pageLink(c.reflectionPage)+'</div>'+c.reflection.map((s,i)=>'<label><input type="checkbox" data-reflect="'+i+'" '+(marks[i]?'checked':'')+'> '+esc(s)+'</label>').join('')
  }
  function draft(){
    const lines=Array.from(pane.querySelectorAll('[data-field]'),o=>o.value)
    $('draft').textContent=lines.map(s=>s.trim()).filter(Boolean).join(' ')
    return lines
  }
  function render(keep=false){
    const scroll=pane.scrollTop,c=cfg()
    let html
    if(mode==='words')html=vocab()
    else{
      const [,title,printed]=c.activities[mode]
      const heading=mode==='writing'?(c.prompts[writingPage]||c.prompts[c.defaultWriting])[0]:title
      const page=mode==='writing'?writingPage:(entryPage||printed||story.page+2)
      const tracks=mode==='listening'&&c.listening.pages
      const trackPicker=tracks?'<div class="wsnav">'+[[printed,'植树节'],...Object.entries(tracks).map(([p,t])=>[+p,t.title])].map(([p,title])=>option('track',p,esc(title),'aria-pressed="'+(p===page)+'"')).join('')+'</div>':''
      const hasGapPage=page in practice&&Array.isArray(practice[page][0]?.[5])
      const pageAction=hasGapPage
        ?option('page',page,icon('PencilLine')+'去 P. '+page+' 原页填空 ('+gapDone(page)+'/'+gapTotal(page)+')','class="light gap-cta"')
        :pageLink(page)
      html='<div class="wsnav">'+Object.entries(c.activities).map(([id,[name]])=>option('mode',id,esc(name),'aria-pressed="'+(mode===id)+'"')).join('')+'</div>'+
        gapBar(hasGapPage?page:0)+trackPicker+
        '<div class="wshead"><b>'+esc(heading)+'</b>'+pageAction+'</div>'+(mode==='writing'?writing():questions())
    }
    pane.innerHTML='<section class="workshop">'+html+'</section>'
    if(mode==='writing')draft()
    paint();pane.scrollTop=keep?scroll:0
  }
  function open(next,name,activity='quiz',printed){
    const changed=next!==story
    story=next
    mode=name==='words'?name:(activity||'quiz')
    if(mode!=='words'&&!cfg().activities[mode])mode='quiz'
    onlyStars=false
    stars=new Set(load(cfg().storage+'.words',[]))
    if(changed||!(writingPage in cfg().prompts))writingPage=defaultWriting()
    if(mode==='writing'&&printed!=null&&printed in cfg().prompts)writingPage=+printed
    entryPage=printed??null
    render()
  }
  pane.addEventListener('input',e=>{
    if(e.target.hasAttribute('data-field')){
      const ok=save(cfg().storage+'.draft.'+writingPage,draft())
      $('saveDraft').textContent=ok?'草稿已保存到当前浏览器':'浏览器无法保存，请先复制草稿'
    }
  })
  pane.addEventListener('change',e=>{
    if(e.target.id==='assignment'){writingPage=+e.target.value;entryPage=null;silence();render()}
    if(e.target.hasAttribute('data-reflect'))save(cfg().storage+'.reflect',Array.from(pane.querySelectorAll('[data-reflect]'),o=>o.checked))
  })
  pane.addEventListener('click',e=>{
    const b=e.target.closest('[data-ws]')
    if(!b||b.disabled)return
    const key=b.dataset.i,i=Number(key),id=activityId(),state=progress.group(id)
    const v=story.vocabulary[i],c=cfg()
    pause();silence()
    switch(b.dataset.ws){
      case 'mode':mode=key;entryPage=null;render();break
      case 'track':entryPage=i;render();break
      case 'answer':
        if(state.answers[state.step]!==undefined)return
        progress.answer(id,state.step,i);render(true)
        pane.querySelector('.wsfeedback')?.scrollIntoView({block:'nearest'});break
      case 'next':state.step++;render();break
      case 'review':state.step=i;render();break
      case 'retry':progress.reset(id);render();break
      case 'listen':say(practiceText[key],key);break
      case 'term':say(v.word,v.key);break
      case 'star':
        if(stars.has(v.word))stars.delete(v.word);else stars.add(v.word)
        save(c.storage+'.words',[...stars]);render(true);break
      case 'filter':onlyStars=!onlyStars;render();break
      case 'scene':focus(v.word);break
      case 'evidence':playCue(v.cue,true);break
      case 'clip':playCue(story.cues[i],true);break
      case 'page':onOpenPage?.();reader.openLocal(i);break
      case 'readDraft':
        if($('draft').textContent)say($('draft').textContent)
        else note('先写一句英文，再听听效果。')
        break
    }
  })
  return {open}
}
