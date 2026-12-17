import {practice,progress,canonicalAnswer} from './exercises.js'
import {listeningPages,practiceText} from './speech.mjs'
import {stories} from './unit5.js'
const contents=[
 [1,'封面'],[5,'Scope and sequence'],[7,'Starter · Welcome to junior high!'],[8,'Get ready'],[11,'Know your school'],[14,'Introduce yourself'],[17,'Hold a party'],[19,'Unit 1 · A new start'],[35,'Unit 2 · More than fun'],[51,'Unit 3 · Family ties'],[67,'Unit 4 · Time to celebrate'],[83,'Unit 5 · Fantastic friends'],[85,'Pigeon surprise'],[87,'Henry’s change of views · 填空'],[88,'Grammar · 现在进行时'],[89,'Animal voice-over · 配音'],[90,'Animal Stars · 听说'],[93,'As dead as a dodo'],[95,'The sad story of dodos · 填空'],[96,'Writing · 灭绝动物'],[97,'Animal profile'],[98,'Reflection · 自评'],[99,'Unit 6 · The power of plants'],[115,'Appendices'],[135,'语法 · Starter'],[155,'单元词汇'],[165,'Vocabulary'],[174,'Pronunciation guide']
]
const contentsUnit6=[
 [101,'Within a plant'],[103,'Think and share · 填空'],[104,'Grammar · 一般将来时'],[105,'Planting Day · 计划'],[106,'Developing ideas · 听说'],[107,'Jason’s corn vlog · 听力'],[108,'Corn uses · 听力与会话'],[109,'What’s your cup of tea?'],[111,'Tea culture · 对比填空'],[112,'Writing · Tea and my family'],[113,'Presenting ideas · 植物海报'],[114,'Reflection · 自评']
]
contents.splice(contents.findIndex(([p])=>p===115),0,...contentsUnit6)
const builtPages=new Set([11,12,...Array.from({length:32},(_,i)=>83+i)])
const isBuiltPage=n=>builtPages.has(n)
const unitGapPages={5:[82,83,90],6:[98,99,102,103,106]}
const unitFor=pdfPage=>pdfPage>=83&&pdfPage<=98?5:pdfPage>=99&&pdfPage<=114?6:null
const storyFor=printed=>printed<78?6:printed<88?80:printed<94?88:printed<104?96:104
const gapTargetFor=printed=>printed<=98?98:printed<=99?99:printed<=102?102:printed<=103?103:106
const esc=t=>String(t).replace(/[&<>"']/g,v=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[v])
const lineText=l=>l.map(w=>w[0]).join(' ')
const local=window.BOOK
const wordRe=/[A-Za-z]+(?:['’\-][A-Za-z]+)*/g
export function initReader({$,icon,btn,note,paint,say,silence,load,save,lesson,showStop,location,words,onOpen,onStory,onLive,onClass}){
  let book=local,page=load('page',11),ratio=1,focus='',mode='word',seq=0,pdfReady,request=0,renderTasks=[],spread=load('spread',true)
  const drawer=$('drawer'),sheet=$('sheet'),field=$('paperfield'),tip=$('readtip')
  const places={1:'teaching building',3:'playground',4:'dining hall'}
  const blanks={11:[[1,63.3,66.4]],12:[[3,10.8,51.7],[4,70.6,48.2]]}
  const marked=new Set()
  const visiblePages=n=>spread&&n<book.pages.length?[n,n+1]:[n]
  function match(target,el){
    tip.hidden=false
    tip.innerHTML='<div class="pickwords">'+[1,4,3].map(id=>btn('choose',null,places[id],'data-choice="'+id+'"',places[id])).join('')+'</div>'+btn('hide','X','关闭')
    paint()
    tip.lastElementChild.onclick=()=>{tip.hidden=true}
    for(const option of tip.querySelectorAll('[data-choice]'))option.onclick=()=>{
      if(+option.dataset.choice!==target){
        option.classList.add('miss')
        option.setAttribute('aria-label',option.textContent+'，再试一次')
        say('',target+'-1')
        return
      }
      say(places[target],target+'-0')
      tip.hidden=true
      el.textContent=places[target]
      el.classList.add('matched')
      marked.add(target)
      footer()
      if(marked.size===3)note('三个地点都找到了！')
    }
  }
  function placeBlanks(pageEl,n){
    if(book!==local)return
    const printed=n-5
    practice[printed]?.forEach((row,i)=>{
      const [question,options,,reason,,[x,y,w]]=row
      const state=progress.group(printed)
      const el=document.createElement('button')
      el.className='blank unit-blank'
      el.dataset.gap=i
      el.style.cssText='left:'+x/6.6+'%;top:'+(y-19)/9.27+'%;width:'+w/6.6+'%'
      function mark(){
        const done=state.solved.has(i)
        const answer=state.correctChoices[i]??canonicalAnswer(row)
        el.style.fontSize=Math.min(2.25,w/6.6/(.54*options[answer].length))+'cqw'
        el.classList.toggle('matched',done)
        el.setAttribute('aria-label','第 '+(i+1)+' 空 '+(done?options[answer]:question))
        el.innerHTML=done?esc(options[answer]):icon('PencilLine')
      }
      mark()
      el.onclick=e=>{
        e.stopPropagation();silence();tip.hidden=false
        tip.innerHTML='<div class="gap-tip"><b>'+esc(question)+'</b><div class="pickwords">'+options.map((o,k)=>'<button data-option="'+k+'">'+esc(o)+'</button>').join('')+'</div><small role="status"></small></div>'+btn('dismiss','X','收起')
        tip.lastElementChild.onclick=()=>{tip.hidden=true;silence()}
        const recording=listeningPages[printed]
        if(recording){
          const replay=document.createElement('button')
          replay.innerHTML=icon('Volume2')+'自编听力 · '+esc(recording.title)
          replay.onclick=()=>say(practiceText[recording.key],recording.key)
          tip.querySelector('.gap-tip').prepend(replay)
        }
        tip.querySelectorAll('[data-option]').forEach((b,k)=>b.onclick=()=>{
          const right=progress.answer(printed,i,k)
          b.classList.add(right?'hit':'miss')
          tip.querySelector('small').textContent=right?'答对了！'+reason:'再试一次，注意上下文。'
          if(right){mark();footer();tip.querySelectorAll('[data-option]').forEach(o=>o.disabled=true)}
        })
        paint()
      }
      pageEl.append(el)
    })
    for(const [id,x,y] of blanks[n]||[]){
      const el=document.createElement('button')
      el.className='blank'+(marked.has(id)?' matched':'')
      el.dataset.place=id
      el.style.left=x+'%';el.style.top=y+'%'
      el.innerHTML=marked.has(id)?places[id]:icon('PencilLine')
      el.title='选择地点'
      el.setAttribute('aria-label',marked.has(id)?places[id]+'，重新填写':'选择地点')
      el.onclick=e=>{
        e.stopPropagation()
        el.innerHTML=icon('PencilLine');el.classList.remove('matched');marked.delete(id)
        footer()
        match(id,el)
      }
      pageEl.append(el)
    }
    paint()
  }
  const label=n=>book===local&&n>6&&n<177?'P. '+(n-5):'PDF '+n
  function selectMode(isReader){
    $('lesson').hidden=isReader;$('reader').hidden=!isReader
    $('toLesson').setAttribute('aria-pressed',!isReader)
    $('toReader').setAttribute('aria-pressed',isReader)
    document.querySelector('.edition').textContent=book===local?'外研版英语 · 七年级上册':book.name
  }
  function toClass(i){
    onClass();seq++;silence();lesson()
    if(i!=null)showStop(i,0,false)
  }
  $('toLesson').onclick=()=>toClass()
  $('toReader').onclick=()=>open(page)
  $('source').onclick=()=>{book=local;open(location())}
  function size(){
    if($('reader').hidden)return
    const r=book.pages[page-1]?.ratio||.71
    const slots=spread?2:1,gap=spread?12:0
    const pageW=Math.max(120,Math.floor(Math.min((field.clientWidth-24-gap)/slots,(field.clientHeight-32)*r)*ratio))
    sheet.style.width=(pageW*slots+gap*(slots-1))+'px'
    sheet.style.height=Math.round(pageW/r)+'px'
    sheet.style.aspectRatio='auto'
    sheet.classList.toggle('spread',spread)
  }
  window.addEventListener('resize',size)
  function footer(){
    const pages=visiblePages(page),endPage=pages.length>1?pages[pages.length-1]:null,stepSize=spread?2:1
    const unit=book===local?unitFor(page):null
    const isUnit=unit!==null
    const isSchool=book===local&&(page===11||page===12)
    const printed=page-5
    const pageGaps=book===local&&practice[printed]?practice[printed]:null
    const pageDone=pageGaps?progress.group(printed).solved.size:0
    const unitGaps=unit?unitGapPages[unit]:[]
    const unitTotal=unitGaps.reduce((sum,p)=>sum+practice[p].length,0)
    const unitDone=isUnit?unitGaps.reduce((sum,p)=>sum+progress.group(p).solved.size,0):0
    const gapTarget=unit===5?(printed===83?83:printed>=88?90:82):gapTargetFor(printed)
    const gapButton=pageGaps
      ?btn('nextGap','PencilLine','定位原页填空','class="live gap-pill"',`原页填空 ${pageDone}/${pageGaps.length}`)
      :isSchool
        ?btn('nextGap','PencilLine','定位校园填空','class="live gap-pill"',`原页填空 ${marked.size}/3`)
        :isUnit
          ?btn('gapPage','PencilLine',`前往 P. ${gapTarget} 原页填空`,'class="live gap-pill"',`P.${gapTarget} 填空 (${unitDone}/${unitTotal})`)
          :''
    const modeButtons=isSchool
      ?`${btn('live','Map','校园互动课堂','class="live"','互动课堂')}${btn('unit','Box','3D 动画','class="live"','3D 动画')}`
      :isUnit
        ?`${btn('live','Map',`Unit ${unit} 互动课堂`,'class="live"','互动课堂')}${btn('unit','Box',`Unit ${unit} 3D 动画`,'class="live"','3D 动画')}`
        :''
    $('readerbar').innerHTML=`<div>
      ${btn('prev','ChevronLeft','上一页',page<=1?'disabled':'')}
      <label title="PDF 页序"><input type="number" id="targetPage" min="1" max="${book.pages.length}" value="${page}" aria-label="PDF 页序">${endPage?'–'+endPage:''} / ${book.pages.length}</label>
      ${btn('next','ChevronRight','下一页',page+stepSize>book.pages.length?'disabled':'')}
      ${book===local?`<b>${label(page)}</b>`:''}</div>
      <div>${btn('spread',null,spread?'切换为单页':'切换为双页','aria-pressed="'+spread+'"',spread?'双页':'单页')}${btn('out','Minus','缩小',ratio<=.75?'disabled':'')}${btn('fit',null,'适应页面','',Math.round(ratio*100)+'%')}${btn('in','Plus','放大',ratio>=3?'disabled':'')}</div>
      <div>${btn('pick','Volume2','切换单词或整行点读','',mode==='word'?'单词':'整行')}
      ${gapButton}${modeButtons}</div>`
    $('targetPage').onchange=e=>open(Math.round(+e.target.value)||page)
    $('targetPage').onkeydown=e=>{if(e.key==='Enter')e.target.blur()}
    paint()
  }
  async function drawPdf(n,stamp,pageEl){
    const doc=book,src=await doc.pdf.getPage(n)
    if(seq!==stamp)return
    const view=src.getViewport({scale:1})
    const canvas=document.createElement('canvas')
    const scale=Math.min(2200/Math.max(view.width,view.height),4)
    const vp=src.getViewport({scale})
    canvas.width=Math.round(vp.width);canvas.height=Math.round(vp.height)
    const obj=doc.pages[n-1]
    obj.ratio=view.width/view.height
    pageEl.replaceChildren(canvas)
    const task=src.render({canvasContext:canvas.getContext('2d'),viewport:vp})
    renderTasks.push(task)
    try{await task.promise}catch(e){if(seq!==stamp)return;throw e}
    if(seq!==stamp)return
    const {items}=await src.getTextContent()
    const measure=canvas.getContext('2d')
    measure.font='100px sans-serif'
    obj.lines=items.filter(x=>x.str?.trim()&&x.width>0).map(x=>{
      const [left,baseline]=view.convertToViewportPoint(x.transform[4],x.transform[5])
      const total=measure.measureText(x.str).width
      return Array.from(x.str.matchAll(/\S+/gu),m=>{
        const start=measure.measureText(x.str.slice(0,m.index)).width/total
        const len=measure.measureText(m[0]).width/total
        return [m[0],(left+start*x.width)/view.width,(baseline-.88*x.height)/view.height,len*x.width/view.width,x.height*1.1/view.height]
      })
    })
    src.cleanup()
  }
  async function open(n,search=''){
    onOpen()
    const stamp=++seq
    renderTasks.forEach(task=>{try{task.cancel()}catch{}})
    renderTasks=[]
    silence();tip.hidden=true
    page=Math.max(1,Math.min(n,book.pages.length))
    focus=search.toLowerCase()
    if(book===local)save('page',page)
    selectMode(true)
    size();footer()
    sheet.replaceChildren()
    field.scrollTo(0,0)
    const pages=visiblePages(page),leaves=new Map()
    for(const p of pages){
      const leaf=document.createElement('div')
      leaf.className='reader-page';leaf.dataset.page=String(p)
      sheet.append(leaf);leaves.set(p,leaf)
    }
    if(spread&&pages.length===1){
      const empty=document.createElement('div')
      empty.className='reader-page is-blank';empty.setAttribute('aria-hidden','true')
      sheet.append(empty)
    }
    if(book===local){
      for(const p of pages){
        const img=new Image()
        img.src=`assets/pages/p-${String(p).padStart(3,'0')}.jpg`
        img.alt='外研版七年级上册 '+label(p)
        img.onerror=()=>note('未能读取书页，请检查本地教材文件')
        leaves.get(p).append(img)
      }
    }else{
      try{await Promise.all(pages.map(p=>drawPdf(p,stamp,leaves.get(p))))}
      catch(e){if(seq===stamp)note('这一页无法渲染');return}
      if(seq!==stamp)return
      size()
    }
    let tokenCount=0
    for(const p of pages){
      const leaf=leaves.get(p),all=book.pages[p-1].lines||[]
      const layer=document.createElement('div');layer.className='token-layer'
      layer.innerHTML=all.map((l,i)=>l.map(([s,x,y,w,h],j)=>{
        if(!/[A-Za-z]/.test(s)||h<=0||w<=0)return ''
        let hit=focus&&s.toLowerCase().includes(focus)
        return `<button class="token ${hit?'found':''}" data-page="${p}" data-ij="${i},${j}" aria-label="${esc(s)}" style="left:${100*x}%;top:${100*y}%;width:${100*w}%;height:${100*h}%"></button>`
      }).join('')).join('')
      tokenCount+=layer.querySelectorAll('.token').length
      leaf.append(layer)
      placeBlanks(leaf,p)
    }
    if(focus)sheet.querySelector('.found')?.scrollIntoView({block:'center'})
    if(!tokenCount&&book!==local)note('本页未提取到英文文字')
  }
  sheet.onclick=e=>{
    const t=e.target.closest('.token')
    tip.hidden=true
    sheet.querySelectorAll('.selected').forEach(el=>el.classList.remove('selected'))
    if(!t)return
    const [a,b]=t.dataset.ij.split(',').map(Number)
    const tokenPage=Number(t.dataset.page)||page
    const row=book.pages[tokenPage-1].lines[a]
    const word=(row[b][0].match(wordRe)||[]).join(' ')
    const term=book===local&&tokenPage>=83&&tokenPage<=114&&(tokenPage<=98?[80,88]:[96,104]).flatMap(id=>stories[id]?.vocabulary||[]).find(v=>v.word.toLowerCase()===word.toLowerCase())
    const wi=words.findIndex(w=>w[0].toLowerCase()===word.toLowerCase())
    const text=mode==='word'?word:lineText(row)
    if(mode==='word')t.classList.add('selected')
    else sheet.querySelectorAll(`.token[data-page="${tokenPage}"][data-ij^="${a},"]`).forEach(el=>el.classList.add('selected'))
    const pronounce=()=>say(text,mode==='word'?(term?.key||(wi>=0?'w'+wi:null)):null)
    pronounce()
    tip.hidden=false
    tip.innerHTML=`<button>${icon('Volume2')} <span>${esc(text)} ${mode==='word'?esc(term?.meaning||words[wi]?.[2]||''):''}</span></button>${btn('dismiss','X','收起')}`
    tip.firstElementChild.onclick=pronounce
    tip.lastElementChild.onclick=()=>{silence();tip.hidden=true}
    paint()
  }
  $('readerbar').onclick=e=>{
    switch(e.target.closest('button')?.dataset.act){
      case 'prev':open(Math.max(1,page-(spread?2:1)));break
      case 'next':open(Math.min(book.pages.length,page+(spread?2:1)));break
      case 'spread':spread=!spread;save('spread',spread);open(page);break
      case 'fit':ratio=1;size();footer();break
      case 'out':ratio=Math.max(.75,ratio-.25);size();footer();break
      case 'in':ratio=Math.min(3,ratio+.25);size();footer();break
      case 'unit':onStory(storyFor(page-5),page-5);break
      case 'live':
        if(page<=17)toClass(page===11?0:2)
        else{seq++;silence();onLive(storyFor(page-5),page-5)}
        break
      case 'nextGap':{
        const target=sheet.querySelector('.blank:not(.matched)')||sheet.querySelector('.blank')
        if(target){target.scrollIntoView({block:'center',inline:'center'});target.click()}
        break
      }
      case 'gapPage':{
        const printed=page-5
        const unit=unitFor(page)
        open((unit===5?(printed===83?83:printed>=88?90:82):gapTargetFor(printed))+5)
        break
      }
      case 'pick':mode=mode==='word'?'line':'word';tip.hidden=true;footer();break
    }
  }
  document.addEventListener('keydown',e=>{
    if(e.defaultPrevented||e.repeat||e.metaKey||e.ctrlKey||e.altKey)return
    if(drawer.open||document.querySelector('dialog[open]')||$('reader').hidden)return
    if(e.target&&(e.target.tagName==='INPUT'||e.target.tagName==='TEXTAREA'||e.target.tagName==='SELECT'||e.target.isContentEditable))return
    if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return
    e.preventDefault()
    const stepSize=spread?2:1
    const next=e.key==='ArrowLeft'?Math.max(1,page-stepSize):Math.min(book.pages.length,page+stepSize)
    if(next!==page)open(next)
  })
  function entries(){
    const q=$('search').value.trim().toLowerCase()
    const pages=book.pages
    let rows=[]
    if(!q)rows=book===local?contents:pages.map((_,i)=>[i+1,'第 '+(i+1)+' 页'])
    else if(/^\d+$/.test(q)){
      if(book===local&&+q>=2&&+q<=171)rows.push([+q+5,'课本第 '+q+' 页'])
      if(+q>0&&+q<=pages.length)rows.push([+q,'PDF 第 '+q+' 页'])
    }else{
      pages.forEach(({lines},i)=>{
        const l=lines?.find(l=>lineText(l).toLowerCase().includes(q))
        if(l)rows.push([i+1,lineText(l)])
      })
    }
    $('results').innerHTML=(book!==local?`<button id="homebook">${icon('ArrowLeft')}外研版英语 · 七年级上册</button>`:'')+
      (rows.map(([p,title])=>{
        const built=book===local&&isBuiltPage(p)
        return `<button data-p="${p}" data-made="${built?'1':'0'}" class="${book===local&&!built?'unmade':''}"${book===local&&!built?' title="未制作，点击只显示课本原页"':''}><span>${esc(title)}</span><small>${label(p)}${book===local&&!built?' · 未制作':''}</small></button>`
      }).join('')||'<p>没有找到对应的书页</p>')
    $('results').scrollTop=0;paint()
  }
  $('results').onclick=e=>{
    const b=e.target.closest('button')
    if(!b)return
    if(b.id==='homebook'){book=local;ratio=1;drawer.close();open(load('page',11));return}
    drawer.close()
    open(+b.dataset.p,$('search').value.trim())
  }
  $('catalog').onclick=()=>{
    if(!$('lesson').hidden)book=local
    $('search').value=''
    $('search').placeholder=book===local?'搜索课文、单词或页码':'输入页码，或搜索已读页'
    entries();drawer.showModal();$('search').focus()
  }
  $('search').oninput=entries
  $('close').onclick=()=>drawer.close()
  drawer.onclick=e=>{if(e.target===drawer&&e.clientX>drawer.getBoundingClientRect().right)drawer.close()}
  function engine(){
    if(!pdfReady)pdfReady=new Promise((ok,no)=>{
      let script=document.createElement('script')
      script.src='assets/pdf.js';script.onload=ok;script.onerror=no
      document.head.append(script)
    })
    return pdfReady
  }
  async function importFile(file){
    if(!file)return
    const id=++request
    try{
      if(!/\.pdf$/i.test(file.name))throw new Error()
      note('正在本机读取 PDF…')
      const bytes=new Uint8Array(await file.arrayBuffer())
      let hash=''
      if(crypto.subtle){
        const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))
        hash=Array.from(digest,n=>n.toString(16).padStart(2,'0')).join('')
      }
      if(id!==request)return
      if(hash===local.sha){
        book=local;page=85;ratio=1;onStory(80);note('已匹配外研版七年级上册 · Unit 5');return
      }
      await engine()
      const task=window.openPdf({data:bytes,isEvalSupported:false,useSystemFonts:true})
      task.onPassword=()=>{note('请导入无密码保护的 PDF');task.destroy()}
      const pdf=await task.promise
      if(id!==request){pdf.destroy();return}
      if(book.pdf)book.pdf.destroy()
      book={pdf,name:file.name,pages:Array.from({length:pdf.numPages},()=>({}))}
      ratio=1;await open(1);note('已导入 '+pdf.numPages+' 页')
    }catch{note('未能打开文件，请选择完整、无密码的 PDF')}
  }
  $('import').onclick=()=>$('file').click()
  $('file').onchange=e=>{importFile(e.target.files[0]);e.target.value=''}
  document.ondragover=e=>e.preventDefault()
  document.ondrop=e=>{e.preventDefault();drawer.close();importFile(e.dataTransfer.files[0])}
  return {openLocal(printed){book=local;ratio=1;open(printed+5)},current:()=>book===local?page-5:null}
}
