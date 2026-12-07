(function () {
  'use strict';
  const C=window.MathAppContent, P=window.MathProgress, LITE=Boolean(window.MATH_LITE), B=MathBook;
  const {chapters,lessons,questions,papers,version}=C;
  const page=document.getElementById('screen'), tabbar=document.getElementById('tabbar'), toast=document.getElementById('toast');
  const state=P.load(), esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const lessonBy=id=>lessons.find(l=>l.id===id)||lessons[0], questionBy=id=>questions.find(q=>q.id===id), chapterBy=id=>chapters.find(c=>c.id===id)||chapters[0];
  const qCode=q=>chapterBy(q.chapterId).no+'-'+String(lessonBy(q.lessonId).questionIds.indexOf(q.id)+1).padStart(2,'0');
  const summary=()=>P.summary(state), today=()=>P.day();
  let route='today', chapterId='sets', lessonId=state.lastLesson, qid=questions[0].id, attemptId=null, reportId=null, origin='practice';
  let filter={chapter:'all',difficulty:'all',query:'',source:'original'}, mistakeFilter='pending', range=7, planRange='today';
  let lastView='', installedInfo=null, tutorReturn=null, toastTimer, activeSince=null, confirmExam=false;
  let bookUnit=state.book.lastUnit||B.units[0]?.id||null, bookVolume=state.book.lastVolume||'main', bookPage=state.book.lastPage||7, bookQuery='';
  const scrolls=new Map();
  const learning=MathLearningUI.create({state,chapters,book:B,head,btn,section,stat,formula,esc,go,save,announce,openBook,openTutor});
  state.mock=state.mock||MathMock.fresh();
  const mock=MathMockUI.create({state,head,btn,section,esc,go,save,announce,openTutor,openMethod:learning.open,refresh:()=>{if(route==='mock')render({preserve:true});}});
  const visual=MathVisualUI.create({state,head,btn,formula,esc,save,go,announce,refresh:()=>{if(route==='visual')render({preserve:true});},openTutor,openMethod:learning.open,taskRunner:kind=>MathTutor.taskRunner(kind)});
  function snapshot(){return {route,chapterId,lessonId,qid,attemptId,reportId,origin,bookUnit,bookVolume,bookPage};}
  function restore(s){
    if(!s||!['today','map','chapter','lesson','practice','question','answer','review','analysis','plan','me','exam','report','book','library','learning','knowledge','resources','mock','visual'].includes(s.route))return;
    if(LITE&&['book','library','resources','chapter'].includes(s.route))s={...s,route:'today'};
    const unit=B.unit(s.bookUnit),reading=unit?B.reading(unit):null;
    bookUnit=unit?.id||null;bookVolume=B.volume(reading?.volumeId||s.bookVolume||state.book.lastVolume).id;
    bookPage=unit?.reading&&s.bookVolume!==bookVolume?reading.start:Number(s.bookPage)||state.book.lastPage||1;
    bookPage=Math.max(reading?.start||1,Math.min(reading?.end||B.volume(bookVolume).pageCount,bookPage));
    route=s.route;chapterId=BookUI.chapter(s.chapterId).id;lessonId=lessonBy(s.lessonId).id;
    qid=questionBy(s.qid)?s.qid:questions[0].id;attemptId=s.attemptId;reportId=s.reportId;origin=['practice','review','lesson'].includes(s.origin)?s.origin:'practice';
    if(route==='answer'&&!state.records.some(r=>r.id===attemptId))route='practice';
    if(route==='report'&&!state.examHistory.some(r=>r.id===reportId))route='exam';
  }
  restore(state.session);
  if(state.activeExam&&!state.activeExam.submittedAt)route='exam';
  if(mock.running())route='mock';
  function announce(message){toast.textContent=message;toast.classList.add('visible');clearTimeout(toastTimer);toastTimer=setTimeout(()=>toast.classList.remove('visible'),3000);}
  function save(){state.session=route==='tutor'?tutorReturn?.view||{route:'today'}:snapshot();try{P.save(state);}catch(_){announce('本机存储不可用，请先导出记录。当前操作仍保留在本次打开中。');}}
  function math(tex,display=true){try{return katex.renderToString(tex,{displayMode:display,throwOnError:false,trust:false,strict:'ignore',output:'html'});}catch(_){return esc(tex);}}
  function formula(tex,label='公式'){return `<div class="question-math" tabindex="0" role="region" aria-label="${esc(label)}，可横向滚动">${math(tex)}</div>`;}
  function icon(name){
    const paths={today:'<path d="M4 6h16v14H4zM8 3v6m8-6v6M4 10h16M8 14h3m-3 3h6"/>',map:'<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15m6-12v15"/>',practice:'<path d="M7 4h10v16H7zM10 8h4m-4 4h4m-4 4h4M4 7v13h3m10-13h3v13h-3"/>',review:'<path d="M6 3h13v18H6zM6 7H3m3 5H3m3 5H3M10 7h5m-5 5h5m-5 5h3"/>',me:'<circle cx="12" cy="8" r="3.2"/><path d="M5 21c0-8 14-8 14 0"/>',arrow:'<path d="M5 12h14m-6-6 6 6-6 6"/>',back:'<path d="m15 5-7 7 7 7"/>',check:'<path d="m5 12 4 4L19 6"/>',clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',analysis:'<path d="M4 20V10m8 10V4m8 16v-7M2 21h20"/>',export:'<path d="M12 15V3m-4 4 4-4 4 4M5 13v7h14v-7"/>',flag:'<path d="M5 22V3m0 1h14l-4 5 4 5H5"/>'};
    return `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${paths[name]||paths.practice}</svg>`;
  }
  function btn(action,label,cls='primary-button',data='',inner){return `<button type="button" class="${cls}" data-action="${action}" ${data}>${inner||esc(label)}</button>`;}
  function head(kicker,title,back='') {return `<header class="masthead">${back?btn(back,'返回上一页','back-button','aria-label="返回上一页"',icon('back')):'<img class="brand-icon" src="assets/icons/gaokao-math-1024.png" alt="">'}<div class="mast-copy"><p class="eyebrow">${esc(kicker)}</p><h1>${esc(title)}</h1></div>${route==='today'?btn('go-me','我的与设置','profile-shortcut','aria-label="我的与设置"',icon('me')):'<span class="mast-spacer"></span>'}</header>`;}
  function section(title,body,action=''){return `<section class="content-section"><div class="section-heading"><h2>${title}</h2>${action}</div>${body}</section>`;}
  function empty(title,copy,action='go-practice',label='去练一题'){return `<div class="empty-state"><span class="empty-figure">∅</span><h2>${title}</h2><p>${copy}</p>${btn(action,label)}</div>`;}
  function stat(items){return `<div class="stats-grid">${items.map(([n,l])=>`<div><strong>${n}</strong><span>${l}</span></div>`).join('')}</div>`;}
  function nav(){
    const focused=route==='exam'&&state.activeExam&&!state.activeExam.submittedAt||mock.running();
    document.documentElement.classList.toggle('exam-focus',Boolean(focused));
    let current=({visual:'map',learning:'map',knowledge:'map',resources:'map',chapter:'map',lesson:'map',book:'map',library:'map',question:origin==='review'?'review':origin==='lesson'?'map':'practice',answer:origin==='review'?'review':origin==='lesson'?'map':'practice',mock:'practice',exam:'practice',report:'practice',analysis:'today',plan:'today',me:'today'})[route]||route;
    tabbar.innerHTML=[['today','首页'],['map','知识'],['tutor','助教'],['practice','练习'],['review','错题']].map(([id,label])=>`<button type="button" data-route="${id}" aria-label="${label}" aria-current="${id===current?'page':'false'}">${id==='tutor'?'<img class="tutor-tab-avatar" src="'+MathTutor.avatar()+'" alt="" aria-hidden="true">':icon(id)}<span>${label}</span></button>`).join('');
  }
  function viewKey(){return route+':'+(route==='map'?state.learning.view.mode+':'+state.learning.atlas.mapId+':'+state.learning.atlas.screen+':'+(state.learning.atlas.screen==='example'?state.learning.atlas.exampleId:''):route==='knowledge'?state.learning.knowledge.id:route==='learning'?state.learning.view.nodeId+':'+state.learning.view.tab:route==='book'?bookVolume+':'+bookUnit+':'+bookPage:route==='library'?bookVolume:route==='lesson'?lessonId:route==='chapter'?chapterId:['question','answer'].includes(route)?qid:route==='report'?reportId:'');}
  function stopTimer(){if(activeSince!==null){const d=state.drafts[qid];if(d&&!state.records.some(r=>r.id===d.id))d.elapsedMs+=Math.max(0,Date.now()-activeSince);activeSince=null;}}
  function startTimer(){if(route==='question'&&!document.hidden)activeSince=Date.now();}
  function go(next,values={}){if(mock.running()&&next!=='mock'){announce('模拟卷正在计时，请先交卷。重开应用可继续作答。');return;}if(state.activeExam&&!state.activeExam.submittedAt&&next!=='exam'){announce('自测正在计时，请先交卷。答案会自动暂存，重开应用可继续。');return;}stopTimer();scrolls.set(viewKey(),window.scrollY);route=next;Object.assign(filter,values.filter||{});if(values.chapterId)chapterId=values.chapterId;if(values.lessonId)lessonId=values.lessonId;save();render();}
  function study(lid){lessonId=lessonBy(lid).id;state.lastLesson=lessonId;if(!state.lessonProgress[lessonId])state.lessonProgress[lessonId]={stage:'concept',steps:0};go('lesson');}
  function openBook(id,volumeId,n){
    if(LITE){announce('数学轻量版不含教材资料，课程、练习和助教仍可使用。');return;}
    if(state.activeExam&&!state.activeExam.submittedAt){announce('请先完成当前自测。');return;}
    const u=B.unit(id),r=u?B.reading(u):null;bookUnit=u?.id||null;bookVolume=B.volume(r?.volumeId||volumeId||'main').id;
    const first=r?.start||1,last=r?.end||B.volume(bookVolume).pageCount;
    const saved=!u?.reading||state.book.positionVolumes[u.id]===bookVolume?state.book.positions[u?.id]:null;
    const requested=u?.reading&&volumeId&&volumeId!==bookVolume?null:Number(n);
    bookPage=Math.max(first,Math.min(last,requested||saved||first));
    if(u)chapterId=u.chapterId;
    if(state.book.mode==='center'&&B.volume(bookVolume).columns!==3)state.book.mode='full';
    rememberBook();go('book');
  }
  function rememberBook(){Object.assign(state.book,{lastUnit:bookUnit,lastVolume:bookVolume,lastPage:bookPage});if(bookUnit){state.book.positions[bookUnit]=bookPage;state.book.positionVolumes[bookUnit]=bookVolume;}}
  function bookPageView(){const u=B.unit(bookUnit),v=B.volume(bookVolume);page.innerHTML=head(v.title,u?.title||'全册阅读','back-book')+BookUI.reader(state.book,bookUnit,bookPage,bookVolume);const image=page.querySelector('#book-page-image');if(image){image.addEventListener('load',()=>BookOffline.refresh());image.addEventListener('error',()=>{const error=page.querySelector('.book-load-error');if(error)error.hidden=false;});if(image.complete&&!image.naturalWidth)page.querySelector('.book-load-error').hidden=false;}BookText.mount(page,bookVolume,bookPage,bookUnit);BookOffline.refresh();}
  function libraryPage(){const v=B.volume(bookVolume);page.innerHTML=head('我的资料库 · 按目录阅读',v.title,'go-map')+BookUI.library(v.id,state.book);BookOffline.refresh();}
  function openQuestion(id,from='practice',fresh=false){
    const q=questionBy(id);if(!q)return;stopTimer();qid=id;origin=from;lessonId=q.lessonId;
    const previous=state.drafts[id];
    if(fresh||!previous||state.records.some(r=>r.id===previous.id))state.drafts[id]={id:P.uid(),questionId:id,selected:null,startedAt:Date.now(),elapsedMs:0,hintUsed:false};
    go('question');
  }
  function openAnswer(id,from=origin){const r=state.records.find(r=>r.id===id);if(!r)return;qid=r.questionId;lessonId=r.lessonId;attemptId=id;origin=from;go('answer');}
  function planTasks(){
    const {tasks,changed}=P.planTasks(state,{units:B.units,lessons,questions});
    if(changed)save();return tasks;
  }
  function taskDone(t){return t.kind==='book'?state.book.completed[t.id]?.day===today():t.kind==='lesson'?state.completed[t.id]?.day===today():state.records.some(r=>r.questionId===t.id&&r.day===today());}
  function tasksHTML(tasks,controls=false){return `<div class="task-list">${tasks.map(t=>{
    const done=taskDone(t),deferred=state.deferred[t.key]>today(),title=t.kind==='book'?B.unit(t.id).title:t.kind==='lesson'?lessonBy(t.id).title:questionBy(t.id).title;
    return `<article class="task-row ${done?'is-done':''}"><span class="task-check">${done?icon('check'):icon(t.kind==='lesson'?'map':'review')}</span><div><h3>${esc(title)}</h3><p>${done?'今日已完成':deferred?'已顺延至 '+state.deferred[t.key]:t.kind==='book'?'讲义原文 · 例题与训练':t.kind==='lesson'?'概念 · 例题 · 练习':'错题重练 · 先独立作答'}</p></div>${done?'':btn('run-task',deferred?'查看':'开始','small-button',`data-kind="${t.kind}" data-id="${t.id}"`)}${controls&&!done&&!deferred?btn('defer-task','明天再学','defer-button',`data-key="${t.key}"`):''}</article>`;
    }).join('')}</div>`;}
  function todayPage(){page.innerHTML=learning.home();}
  function mapPage(){page.innerHTML=learning.tree();}
  function learningPage(){page.innerHTML=learning.lesson();save();}
  function resourcesPage(){page.innerHTML=head('当前版本','数学复习','go-map')+(LITE?'<section class="content-section"><h2>教材资料未包含</h2><p class="muted">数学轻量版未安装整套教材原页和排版资源。你仍可以使用知识点目录、原创课程、练习、模拟卷和助教。</p></section>':BookUI.map(state.book,bookQuery));}
  function chapterPage(){const c=BookUI.chapter(chapterId);page.innerHTML=head(c.id==='integrated'?'融合创新专题':'第 '+c.no+' 章',c.title,'go-map')+BookUI.chapterView(c.id,state.book);}
  function stepsHTML(steps){return `<div class="worked-steps">${steps.map((s,i)=>`<article class="worked-step"><span class="step-index">0${i+1}</span><div><h3>${esc(s.title)}</h3><p>${esc(s.text)}</p>${s.tex?`<div class="step-math" tabindex="0">${math(s.tex)}</div>`:''}</div></article>`).join('')}</div>`;}
  function functionGraph(){return `<figure class="function-figure"><svg viewBox="0 0 280 180" role="img" aria-label="y=(x-2)²+1 的图像，顶点为(2,1)"><path d="M25 145H260M45 165V15" stroke="#9baec6" fill="none"/><path d="M45 45Q125 205 205 45" fill="none" stroke="#3e609c" stroke-width="3"/><path d="M125 20V145" stroke="#d4a99f" stroke-dasharray="4 4"/><circle cx="125" cy="125" r="4" fill="#a36a71"/><text x="134" y="126">(2, 1)</text><text x="220" y="138">x</text><text x="32" y="20">y</text><text x="155" y="35">y = (x − 2)² + 1</text></svg><figcaption>先找到对称轴，再判断区间的位置。</figcaption></figure>`;}
  function lessonPage(){const l=lessonBy(lessonId),s=state.lessonProgress[l.id]||{stage:'concept',steps:0};let body;
    if(s.stage==='worked')body=`<section class="lesson-card"><p class="eyebrow">例题 · 一步步推导</p><h2>${esc(l.worked.title)}</h2>${formula(l.worked.prompt,'例题条件')}${stepsHTML(l.worked.steps.slice(0,s.steps))}${s.steps<l.worked.steps.length?btn('reveal-step',s.steps?'继续下一步':'展开第一步','primary-button full-button'):btn('lesson-stage','自己试一道','primary-button full-button','data-stage="quiz"')}</section>`;
    else if(s.stage==='quiz')body=section('独立练习',`<p class="muted">选择答案后提交。先独立思考，需要时再向助教提问。</p>${l.questionIds.map(id=>questionCard(questionBy(id),'lesson')).join('')}`);
    else body=`<section class="lesson-card"><p class="eyebrow">概念 · 先想清楚</p><h2>${esc(l.title)}</h2><p class="standard-line">${esc(l.standard)}</p><div class="key-idea"><span class="idea-mark">核心想法</span><p>${esc(l.idea)}</p></div><div class="formula-list">${l.formulas.map(f=>`<div class="formula-row"><span>${esc(f.label)}</span><div class="math-inline">${math(f.tex,false)}</div></div>`).join('')}</div>${l.id==='functions-quadratic'?functionGraph():''}<aside class="pitfall"><strong>容易忽略</strong><p>${esc(l.pitfall)}</p></aside><p class="source-note">${esc(l.source)}</p>${btn('lesson-stage','看一道例题','primary-button full-button','data-stage="worked"')}</section>`;
    page.innerHTML=head(chapterBy(l.chapterId).title,l.title,'back-chapter')+`<div class="segment-tabs" aria-label="专题学习阶段">${[['concept','概念'],['worked','例题'],['quiz','练习']].map(([v,t])=>btn('lesson-stage',t,s.stage===v?'selected':'',`data-stage="${v}" aria-pressed="${s.stage===v}"`)).join('')}</div>`+body;
  }
  function questionCard(q,from='practice'){const tries=state.records.filter(r=>r.questionId===q.id),last=tries.at(-1);return `<article class="question-card"><div class="card-meta"><span>${qCode(q)} · ${q.difficulty}</span><span>${last?last.correct?'最近答对':'需要复盘':'未练习'}</span></div><h3>${esc(q.title)}</h3><p>${esc(q.ask)}</p><div class="preview-math">${math(q.prompt)}</div><div class="card-footer"><small>${esc(q.source)}</small>${btn('open-question',last?'再练一次':'开始答题','small-button',`data-id="${q.id}" data-origin="${from}"`)}</div></article>`;}
  function practicePage(){const list=questions.filter(q=>(filter.chapter==='all'||q.chapterId===filter.chapter)&&(filter.difficulty==='all'||q.difficulty===filter.difficulty)&&(filter.source==='original')&&(!filter.query||[q.title,q.ask,lessonBy(q.lessonId).title,chapterBy(q.chapterId).title].join(' ').includes(filter.query)));
    page.innerHTML=head('把理解变成自己的能力','练习')+section('先练方法，再换条件',`<p class="muted">${MathLearningContent.nodes.length} 个方法节点、${MathLearningContent.nodes.reduce((n,x)=>n+x.checks.length,0)} 道理解与迁移检验，按知识联系组织。</p>${btn('learn-methods','进入方法训练','primary-button full-button')}`)+section('高考模拟卷',btn('go-mock','让助教出卷 · 计时与方法复盘','primary-button full-button'))+(LITE?'':BookUI.shelf())+`<p class="fine-print section-note">${LITE?'轻量版保留原创课程、练习、模拟卷和助教。':'上方为课后检测、真题再练与参考答案原页；'}下方 30 道原创题可交互作答、自动判分。</p><div class="practice-toolbar">${btn('go-exam','套卷与自测','secondary-button','',`${icon('clock')} 套卷与自测`)}</div><form id="question-search" class="search-form"><label class="sr-only" for="search-query">搜索题目或知识点</label><input id="search-query" name="query" type="search" value="${esc(filter.query)}" placeholder="搜索题目或知识点"><button type="submit">搜索</button></form><div class="filter-grid"><label>章节<select id="filter-chapter"><option value="all">全部章节</option>${chapters.map(c=>`<option value="${c.id}" ${filter.chapter===c.id?'selected':''}>${c.no} ${esc(c.title)}</option>`).join('')}</select></label><label>训练目标<select id="filter-difficulty">${['all','基础','变式'].map(d=>`<option value="${d}" ${filter.difficulty===d?'selected':''}>${d==='all'?'全部':d}</option>`).join('')}</select></label><label>题目来源<select id="filter-source"><option value="original" ${filter.source==='original'?'selected':''}>原创练习</option><option value="official" ${filter.source==='official'?'selected':''}>广东高考真题</option></select></label></div><p class="result-count">${list.length} 道题 · 单项选择</p>`+(filter.source==='official'?empty('广东真题正在整理','逐题核对题干、答案和来源后上线。当前可先做原创基础练习。','show-original','查看原创练习'):list.length?`<div class="question-list">${list.map(q=>questionCard(q)).join('')}</div>`:empty('暂时没有匹配的题目','换一个关键词或取消筛选。','reset-filters','清除筛选'));
  }
  function optionsHTML(q,selected,action='select-option',result){return `<div class="option-list" role="group" aria-label="答案选项">${q.options.map((o,i)=>`<button type="button" class="option ${result?(o.correct?'option-answer':i===selected?'option-wrong':''):i===selected?'option-selected':''}" data-action="${action}" data-index="${i}" aria-pressed="${selected===i}" ${result?'disabled':''}><span class="option-key">${String.fromCharCode(65+i)}</span><span class="option-math">${math(o.label,false)}</span>${result&&o.correct?icon('check'):''}</button>`).join('')}</div>`;}
  function questionPage(){const q=questionBy(qid),d=state.drafts[qid];if(!d){openQuestion(qid,origin);return;}page.innerHTML=head(qCode(q)+' · '+q.difficulty,q.title,'back-origin')+`<div class="card-meta"><span>${esc(q.source)}</span><span id="practice-time">${timeLabel(d.elapsedMs)}</span></div><section class="lesson-card quiz-card"><p class="eyebrow">单项选择 · 可以修改后再提交</p><h2>${esc(q.ask)}</h2>${formula(q.prompt,'完整题干')}${optionsHTML(q,d.selected)}${btn('submit-answer','提交答案','primary-button full-button',d.selected===null?'disabled':'')}<p class="fine-print section-note">${d.hintUsed?'已查看助教，本次作答会标记为使用提示。':'选择选项不会立即判分。'}</p></section>`;}
  function answerPage(){const r=state.records.find(r=>r.id===attemptId),q=questionBy(qid);if(!r||!q){go('practice');return;}
    state.answerSeenAt[q.id]=Date.now();save();
    page.innerHTML=head(qCode(q)+' · 答后复盘','答题解析','back-origin')+`<section class="result-banner ${r.correct?'is-correct':'is-wrong'}"><span>${icon(r.correct?'check':'review')}</span><div><h2>${r.correct?'这道题答对了':'把这一步想清楚'}</h2><p>你的答案：${r.selected===null?'未作答':String.fromCharCode(65+r.selected)} · 正确答案：${String.fromCharCode(65+q.options.findIndex(o=>o.correct))}${r.hintUsed?' · 使用过提示':''}</p></div></section><section class="lesson-card"><h2>${esc(q.ask)}</h2>${formula(q.prompt,'题目条件')}<p class="explanation-copy">${esc(q.explanation)}</p>${stepsHTML(q.steps)}${!r.correct?`<div class="error-picker"><p>这次卡在哪里？标记后会保存到错题。</p><div>${q.errorTags.map(tag=>btn('set-error',tag,'error-tag '+(r.error===tag?'selected':''),`data-error="${tag}" aria-pressed="${r.error===tag}"`)).join('')}</div>`:''}<div class="answer-actions">${btn('ask-tutor','请助教讲讲','secondary-button')}${btn('study','回看知识点','secondary-button',`data-id="${q.lessonId}"`)}</div></section><div class="next-actions">${lessonBy(q.lessonId).questionIds.every(id=>state.records.some(r=>r.questionId===id))?btn('finish-unit','完成本单元'):''}${btn('next-question','下一道练习')}${btn('retry-question','重新做这题','secondary-button')}</div><p class="fine-print section-note">本次作答已保存在当前设备。${r.mode==='exam'?'本题来自计时自测，逐题用时未单独统计。':'有效作答用时 '+timeLabel(r.elapsedMs)+'。'}</p>`;
  }
  function reviewPage(){const all=Object.values(state.mistakes).filter(m=>questionBy(m.questionId)),due=all.filter(m=>m.due<=today());const list=all.filter(m=>mistakeFilter==='due'?m.due<=today():m.status===mistakeFilter).sort((a,b)=>a.due.localeCompare(b.due));
    page.innerHTML=head('每个错因，都可以再想一次','错题中心')+learning.mistakes()+stat([[all.length,'收录题目'],[due.length,'到期复习'],[all.filter(m=>m.status==='consolidated').length,'已巩固']])+`<div class="section-heading content-section"><p class="muted">两次间隔至少24小时的独立复测通过后标为已巩固</p>${btn('go-analysis','错因分析','text-button')}</div><div class="segment-tabs">${[['pending','待巩固'],['due','到期复习'],['consolidated','已巩固']].map(([v,t])=>btn('mistake-filter',t,mistakeFilter===v?'selected':'',`data-value="${v}" aria-pressed="${mistakeFilter===v}"`)).join('')}</div>`+(list.length?list.map(m=>{const q=questionBy(m.questionId);return `<article class="question-card"><div class="card-meta"><span>${qCode(q)} · ${esc(lessonBy(q.lessonId).title)}</span><span>${m.due<=today()?'已到复习时间':m.due+' 复习'}</span></div><h3>${esc(q.title)}</h3><p>${esc(q.ask)}</p><div class="preview-math">${math(q.prompt)}</div><div class="mistake-detail"><span>错因：${esc(m.error||'未标记')}</span><span>${m.legacy?'含旧版记录 · ':''}有效延迟复测 ${m.streak}/2 次</span></div><div class="card-footer">${btn('study','回看知识','text-button',`data-id="${q.lessonId}"`)}${btn('open-question','重练这题','small-button',`data-id="${q.id}" data-origin="review"`)}</div></article>`;}).join(''):empty('这里暂时没有题目',mistakeFilter==='pending'?'提交练习后，答错的题会自动收录。':'可以切换其他分类，或继续做一道练习。'));
  }
  function analysisPage(){const since=range===7?P.addDays(today(),-6):range===30?P.addDays(today(),-29):undefined,s=P.summary(state,{since});
    const bars=Array.from({length:7},(_,i)=>{const d=P.addDays(today(),i-6),rows=s.records.filter(r=>r.day===d);return {d,n:rows.length};}),max=Math.max(1,...bars.map(b=>b.n));
    const mistakes=s.records.filter(r=>!r.correct),errors={};mistakes.forEach(r=>{const tag=r.error||'未标记';errors[tag]=(errors[tag]||0)+1;});
    page.innerHTML=head('从真实作答中找到方向','学习分析','go-today')+`<div class="segment-tabs">${[[7,'最近7天'],[30,'最近30天'],[0,'全部记录']].map(([v,t])=>btn('analysis-range',t,range===v?'selected':'',`data-value="${v}" aria-pressed="${range===v}"`)).join('')}</div>`+stat([[s.total,'作答次数'],[s.accuracy===null?'—':s.accuracy+'%','答题正确率'],[s.independentAccuracy===null?'—':s.independentAccuracy+'%','独立作答正确率']])+(s.total?section('最近七天的练习量',`<div class="bar-chart" role="img" aria-label="${bars.map(b=>b.d+':'+b.n+'次').join('；')}">${bars.map(b=>`<div><span>${b.n}</span><i style="height:${b.n/max*84}px"></i><small>${b.d.slice(5)}</small></div>`).join('')}</div>`):empty('先做一题，再看变化','目前没有逐题记录，正确率和趋势暂不计算。'))+section('各章练习表现',`<div class="module-list">${chapters.map(c=>{const rs=s.records.filter(r=>r.chapterId===c.id),right=rs.filter(r=>r.correct).length,pct=rs.length?Math.round(right/rs.length*100):0;return `<button type="button" class="module-row" data-action="train-chapter" data-id="${c.id}"><span>${esc(c.title)}</span><strong>${rs.length?pct+'%':'—'}</strong><div class="module-track"><i style="width:${pct}%"></i></div><small>${rs.length?`${right}/${rs.length} 次答对`:'暂无样本'}</small></button>`;}).join('')}</div><p class="fine-print section-note">这是当前题目的练习表现，不等同于整章掌握度或高考估分。</p>`)+section('错因分布',Object.keys(errors).length?`<div class="error-summary">${Object.entries(errors).sort((a,b)=>b[1]-a[1]).map(([k,n])=>`<div><span>${esc(k)}</span><strong>${n} 次</strong></div>`).join('')}</div>`:'<p class="muted">当前范围内没有错题记录。</p>')+`<p class="fine-print section-note">独立作答 ${s.independent} 次；查看过助教的作答另行标记。有效练习用时 ${timeLabel(s.elapsedMs)}（不含自测，${s.timed} 次）。${state.legacy.attempts?'旧版汇总 '+state.legacy.attempts+' 次作答保留在导出文件中，不混入新趋势。':''}</p>`;
  }
  function planPage(){const tasks=planTasks();page.innerHTML=head('先复习，再学一点新内容','我的复习计划','go-today')+`<div class="plan-summary"><p class="eyebrow">每天约 ${state.settings.dailyMinutes} 分钟</p><h2>${tasks.filter(taskDone).length} / ${tasks.length} 项已完成</h2><p>任务按到期错题和未学单元安排，实际用时因题而异。</p></div><div class="segment-tabs">${[['today','今日'],['week','未来一周']].map(([v,t])=>btn('plan-range',t,planRange===v?'selected':'',`data-value="${v}" aria-pressed="${planRange===v}"`)).join('')}</div>`+(planRange==='today'?tasksHTML(tasks,true):`<div class="week-plan">${Array.from({length:7},(_,i)=>{const date=P.addDays(today(),i),ms=Object.values(state.mistakes).filter(m=>m.due===date&&questionBy(m.questionId));const deferred=Object.entries(state.deferred).filter(([_,d])=>d===date);return `<div><strong>${date.slice(5)} ${i===0?'今天':''}</strong><p>${i===0?tasks.length+' 项今日任务':ms.length||deferred.length?ms.length+' 道到期复习 · '+deferred.length+' 项顺延任务':'届时根据学习记录安排'}</p></div>`;}).join('')}</div>`)+btn('go-me','调整每天学习时长','secondary-button');}
  function examPage(){const e=state.activeExam,p=papers[0];
    if(!e||e.submittedAt){page.innerHTML=head('独立作答，再回看过程','基础自测','go-practice')+btn('go-mock','打开高考模拟整卷','primary-button full-button')+`<section class="practice-banner"><p class="eyebrow">先做一场基础自测</p><h2>${p.title}</h2><p>${p.description}</p><div class="paper-facts"><span>${p.questionIds.length} 道单选</span><span>${p.minutes} 分钟</span><span>每题 ${p.pointsPerQuestion} 分</span></div>${btn('start-exam','开始计时自测','primary-button full-button')}<p class="fine-print">开始后持续计时，切到后台也不会暂停。到时自动交卷，交卷后可查看解析与提问。</p></section>${section('需要完整训练？',btn('go-mock','助教出卷与方法复盘','secondary-button full-button'))}${section('历史自测',state.examHistory.length?state.examHistory.slice().reverse().map(h=>btn('open-report',p.title,'history-row',`data-id="${h.id}"`,`<span>${P.day(h.finishedAt)} · ${p.title}</span><strong>${h.score}/${h.maxScore}</strong>${icon('arrow')}`)).join(''):'<p class="muted">交卷后，成绩与逐题解析会保存在这里。</p>')}`;return;}
    const paper=papers.find(p=>p.id===e.paperId);if(!paper){page.innerHTML=empty('这份自测暂不可用','原作答仍保留，请更新内容后再查看。','go-practice','返回练习');return;}
    e.index=Math.min(e.index,paper.questionIds.length-1);const q=questionBy(paper.questionIds[e.index]),n=Object.keys(e.answers).length;
    page.innerHTML=`<header class="exam-header">${'<span class="exam-saved">答案自动暂存</span>'}<strong id="exam-countdown" role="timer">${clock(P.examRemaining(e))}</strong>${btn('toggle-exam-confirm','交卷','small-button')}</header><p class="exam-mode">${esc(paper.title)} · 原创自测</p><section class="lesson-card"><div class="card-meta"><span>第 ${e.index+1} / ${paper.questionIds.length} 题</span>${btn('flag-question',e.flags.includes(q.id)?'已标记':'标记这题','text-button','',icon('flag')+(e.flags.includes(q.id)?'已标记':'标记'))}</div><h2>${esc(q.ask)}</h2>${formula(q.prompt,'自测题目')}${optionsHTML(q,e.answers[q.id]??null,'exam-option')}</section><div class="exam-pagination">${btn('exam-prev','上一题','secondary-button',e.index===0?'disabled':'')}${btn('exam-next','下一题','primary-button',e.index===paper.questionIds.length-1?'disabled':'')}</div>${section('答题卡',`<div class="answer-sheet">${paper.questionIds.map((id,i)=>btn('exam-index',String(i+1),(e.answers[id]!==undefined?'answered ':'')+(e.index===i?'current ':'')+(e.flags.includes(id)?'flagged':''),`data-index="${i}" aria-label="第${i+1}题，${e.answers[id]!==undefined?'已答':'未答'}${e.flags.includes(id)?'，已标记':''}"`)).join('')}</div><p class="fine-print section-note">已答 ${n} 题 · 未答 ${paper.questionIds.length-n} 题 · 圆点表示已标记</p>`)}${confirmExam?`<section class="confirm-panel" role="region" aria-label="确认交卷"><h2>确认交卷？</h2><p>${paper.questionIds.length-n?'还有 '+(paper.questionIds.length-n)+' 题未作答，未答计零分。':'所有题目都已填写。'}交卷后不能修改本次答案。</p><div>${btn('finish-exam','确认交卷')}${btn('toggle-exam-confirm','继续答题','secondary-button')}</div></section>`:''}`;
  }
  function finishExam(auto=false){const e=state.activeExam;if(!e||e.submittedAt)return;const p=papers.find(p=>p.id===e.paperId);if(!p)return;const result=P.finishExam(state,p,questions);reportId=result.id;confirmExam=false;go('report');if(auto)announce('自测时间已到，答案已自动保存并交卷。');}
  function reportPage(){const h=state.examHistory.find(h=>h.id===reportId),p=papers.find(p=>p.id===h?.paperId);if(!h||!p){go('exam');return;}page.innerHTML=head('自测结果 · '+P.day(h.finishedAt),p.title,'go-exam')+`<section class="score-card"><p>基础自测得分</p><strong>${h.score}<small> / ${h.maxScore}</small></strong><p>${h.correct}/${h.total} 题答对 · 用时 ${timeLabel(h.durationMs)}</p><span>原创基础自测，不换算高考估分</span></section>`+section('逐题复盘',h.attemptIds.map(id=>{const r=state.records.find(r=>r.id===id),q=questionBy(r?.questionId);return q?btn('view-attempt',q.title,'history-row',`data-id="${r.id}"`,`<span>${qCode(q)} · ${esc(q.title)}</span><strong class="${r.correct?'text-green':'text-red'}">${r.correct?'答对':r.selected===null?'未答':'答错'}</strong>${icon('arrow')}`):'';}).join(''))+btn('go-review','去错题中心巩固','primary-button full-button');}
  function profilePage(){page.innerHTML=head('广东 · 本机学习数据','我的与设置','go-today')+`<section class="profile-card"><div class="profile-mark"><img src="assets/icons/gaokao-math-1024.png" alt="高考数学"></div><div><p class="eyebrow">高考数学</p><h2>按自己的节奏</h2><p class="muted">学习记录保存在当前设备</p></div></section><form id="learning-settings" class="settings-form"><label>每日学习时长<select name="dailyMinutes">${[10,20,30,45,60].map(v=>`<option value="${v}" ${state.settings.dailyMinutes===v?'selected':''}>${v} 分钟</option>`).join('')}</select></label><label>目标分数（可选）<input name="targetScore" type="number" inputmode="numeric" min="1" max="150" step="1" placeholder="按自己的目标填写" value="${state.settings.targetScore??''}"></label><p class="fine-print">目标仅用于个人计划，不代表当前估分。保存后更新方法学习的建议任务数量。</p><button type="submit" class="primary-button">保存偏好</button></form><div class="settings-list"><div class="setting-row"><span><strong>考试地区</strong><small>广东 · 2027 届</small></span></div><div class="setting-row"><span><strong>当前内容</strong><small>${MathKnowledge.nodes.length} 个知识点 · ${MathLearningContent.nodes.length} 个方法 · ${MathLearningContent.nodes.reduce((count,n)=>count+n.checks.length,0)} 道理解与迁移题 · ${LITE?'轻量版不含整套教材':'80 讲参考教材'} </small></span><span class="setting-value">${LITE?'课程与练习':'教材与练习'}</span></div><div class="setting-row"><span><strong>应用版本</strong><small>${TutorTransport.native?'高考数学 · '+esc(installedInfo?.platform||'手机'):'高考数学 · 网页'}</small></span><span class="setting-value">${installedInfo?esc(installedInfo.version+' ('+installedInfo.build+')'):version}</span></div></div><div class="settings-actions">${btn('model-settings','助教模型设置','secondary-button')}${btn('export-progress','导出学习记录','secondary-button','',icon('export')+' 导出学习记录')}</div><p class="fine-print section-note">导出包含学习与作答记录，不包含模型密钥。旧版累计数据也会保留。</p>`;}
  function tutorContext(){if(route==='map'&&state.learning.view.mode==='atlas')return learning.atlasContext();if(route==='visual')return visual.context();if(route==='mock')return mock.context();
    if(route==='knowledge')return learning.knowledgeContext();
    if(route==='learning')return learning.context();
    if(route==='book'&&!LITE){
      const u=B.unit(bookUnit),v=B.volume(bookVolume);
      const d=BookText.current(bookVolume,bookPage),hasImage=!d||d.figures?.length>0;
      return {title:v.title+' · '+(u?.title||'教材阅读')+' · '+BookUI.pageLabel(bookPage,bookVolume),text:[B.title,'资料册：'+v.title,'当前讲次：'+(u?u.label+' '+u.title:'全册阅读'),'页码：'+BookUI.pageLabel(bookPage,bookVolume),u?.reading?'这是创新版同知识点补充讲义，不可套用新高考版题目答案。':'','学生笔记：'+(state.book.notes[bookUnit]||'无'),d?'当前页完整题干与公式：\n'+d.markdown:'已附当前扫描原页图片。',d?.uncertain?.length?'本页待核对：'+d.uncertain.join('；'):'','按本页实际题干和图形回答。若同页有多题，请结合学生问题定位，不清楚则询问题号。'+(u?.answerMissing?'原答案缺页，需独立解答。':'')].filter(Boolean).join('\n'),...(hasImage?{image:{src:B.pageAsset(bookPage,bookVolume),label:v.title+' · '+BookUI.pageLabel(bookPage,bookVolume)}}:{})};
    }
    if(['question','answer'].includes(route)){
      const q=questionBy(qid),r=route==='answer'?state.records.find(r=>r.id===attemptId):null,d=state.drafts[qid],lines=[`课程：${lessonBy(q.lessonId).title}`,`题号：${qCode(q)}；题目 ID：${q.id}`,`来源：${q.source}`,`题干：\\[${q.prompt}\\]`,q.ask];
      q.options.forEach((o,i)=>lines.push(String.fromCharCode(65+i)+`：\\(${o.label}\\)`));
      const selected=r?r.selected:d?.selected;lines.push('学生选择：'+(selected===null||selected===undefined?'未选择':String.fromCharCode(65+selected)),r?'状态：已提交':'状态：尚未提交，请优先引导思考，不直接给答案。');
      if(r){lines.push('正确选项：'+String.fromCharCode(65+q.options.findIndex(o=>o.correct)),'解析：'+q.explanation,'标记错因：'+(r.error||'未标记'));q.steps.forEach((s,i)=>lines.push(`步骤 ${i+1}：${s.title}；${s.text}；\\(${s.tex}\\)`));}
      return {title:qCode(q)+' · '+q.title+' · '+(r?'解析':'练习'),text:lines.join('\n')};
    }
    if(route==='lesson'){
      const l=lessonBy(lessonId),s=state.lessonProgress[l.id]||{stage:'concept',steps:0};let lines=[`课程：${l.title}`,`当前阶段：${{concept:'概念',worked:'例题',quiz:'练习列表'}[s.stage]}`,l.standard,l.idea,'易错点：'+l.pitfall];
      if(s.stage==='worked'){lines.push(`例题题干：\\[${l.worked.prompt}\\]`);l.worked.steps.slice(0,s.steps).forEach((t,i)=>lines.push(`已展示步骤 ${i+1}：${t.title}；${t.text}；\\(${t.tex}\\)`));}else l.formulas.forEach(f=>lines.push(`${f.label}：\\(${f.tex}\\)`));
      return {title:l.title+' · '+{concept:'概念',worked:'例题',quiz:'练习'}[s.stage],text:lines.join('\n')};
    }
    if(route==='chapter'&&!LITE)return {title:BookUI.chapter(chapterId).title,text:BookUI.chapter(chapterId).unitIds.map(id=>{const u=B.unit(id);return u.label+' '+u.title;}).join('、')};
    if(route==='chapter')return {title:'数学知识',text:'数学轻量版不含教材资料，当前可使用知识点目录、原创课程、练习、模拟卷和助教。'};
    if(route==='review')return {title:'错题中心',text:Object.values(state.mistakes).filter(m=>questionBy(m.questionId)).map(m=>`${qCode(questionBy(m.questionId))}：${questionBy(m.questionId).title}；错因：${m.error||'未标记'}`).join('\n')||'当前暂无错题。'};
    return {title:({today:'首页',practice:'练习',map:'知识地图',analysis:'学习分析',plan:'复习计划',me:'我的与设置',exam:'基础自测',report:'自测结果'})[route]||'数学学习',text:`广东高考数学学习。${LITE?'当前为轻量版，未包含整套教材离线资料。':'当前已排版'+BookTextIndex.count+'页，含主教材80讲、课后检测与真题再练'}，另有30道原创互动题。暂无自动判分的高考真题整卷。缺失原答案以独立解答补充。本机新记录：${state.records.length}次作答，${state.records.filter(r=>r.correct).length}次答对。`};
  }
  let openingTutor=false;
  async function openTutor(settings=false){
    if(route==='tutor'||openingTutor)return;if(mock.running()){announce('模拟卷交卷后再请助教讲解。');return;}
    if(route==='book'&&!LITE){
      openingTutor=true;const expected=viewKey();
      try{await BookText.load(bookVolume,bookPage);}catch(_){announce('打印体暂未加载，已改为附上当前原页。');}finally{openingTutor=false;}
      if(viewKey()!==expected)return;
    }
    stopTimer();tutorReturn={view:snapshot(),scroll:window.scrollY};
    if(route==='map'&&state.learning.view.mode==='atlas')learning.atlasExposure();
    if(route==='knowledge')learning.knowledgeExposure();
    if(route==='learning')learning.exposure();
    if(route==='visual')visual.exposure();
    if(route==='question'&&state.drafts[qid])state.drafts[qid].hintUsed=true;
    MathTutor.open(tutorContext(),route);go('tutor');
    if(settings)MathTutor.showSettings();
  }
  async function exportProgress(){stopTimer();save();const json=JSON.stringify({app:'gaokao-math',version,exportedAt:new Date().toISOString(),progress:state},null,2);
    if(TutorTransport.native){try{const r=await TutorTransport.shareProgress(json);if(r.shared)announce('学习记录已导出。');}catch(e){announce(e.message);}return;}
    const url=URL.createObjectURL(new Blob([json],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='高考数学-学习记录-'+today()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);announce('已生成学习记录文件。');startTimer();
  }
  function timeLabel(ms){const secs=Math.round(ms/1000);return secs<60?secs+' 秒':Math.floor(secs/60)+' 分 '+secs%60+' 秒';}
  function clock(s){return String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0');}
  function fitMath(){page.querySelectorAll('.question-math,.step-math,.preview-math').forEach(el=>{const k=el.querySelector('.katex-display');if(!k)return;k.style.fontSize='';const available=el.clientWidth-parseFloat(getComputedStyle(el).paddingLeft)-parseFloat(getComputedStyle(el).paddingRight),width=k.querySelector('.katex')?.getBoundingClientRect().width;if(width>available&&width<=available*1.3)k.style.fontSize=available/width+'em';});}
  function render({preserve=false,scroll}={}){
    learning.unmount();visual.unmount();if(route!=='visual')visual.cancel();
    stopTimer();nav();page.dataset.route=route;page.dataset.view=viewKey();
    const views={knowledge:()=>{page.innerHTML=learning.knowledgePage();},visual:()=>{page.innerHTML=visual.page();visual.mount();},mock:()=>{page.innerHTML=mock.page();},learning:learningPage,resources:resourcesPage,book:bookPageView,library:libraryPage,today:todayPage,map:mapPage,chapter:chapterPage,lesson:lessonPage,practice:practicePage,question:questionPage,answer:answerPage,review:reviewPage,analysis:analysisPage,plan:()=>{page.innerHTML=learning.plan();},exam:examPage,report:reportPage,me:profilePage};
    if(route==='tutor'){page.innerHTML=MathTutor.view();MathTutor.mount(page,()=>{if(route==='tutor')render({preserve:true});},()=>{if(tutorReturn){restore(tutorReturn.view);render({scroll:tutorReturn.scroll});save();}else go('today');});}
    else (views[route]||todayPage)();
    if(scroll!==undefined)window.scrollTo({top:scroll,behavior:'instant'});else if(!preserve&&lastView!==viewKey())window.scrollTo({top:0,behavior:'instant'});
    if(route==='map'&&state.learning.view.mode==='atlas')learning.mount();
    if(route==='knowledge'&&lastView!==viewKey())learning.knowledgeMount();
    lastView=viewKey();requestAnimationFrame(fitMath);startTimer();
  }
  tabbar.addEventListener('click',e=>{const t=e.target.closest('[data-route]');if(!t)return;if(t.dataset.route==='tutor')openTutor();else go(t.dataset.route);});
  page.addEventListener('click',e=>{
    const t=e.target.closest('[data-action]');if(!t||t.disabled)return;const a=t.dataset.action;
    if(visual.action(t))return;
    if(mock.action(t))return;
    if(learning.action(t))return;
    if(a.startsWith('go-')){const target={visual:'visual',today:'today',map:'map',review:'review',analysis:'analysis',plan:'plan',me:'me',mock:'mock',exam:'exam',practice:'practice'}[a.slice(3)];if(target){confirmExam=false;go(target);return;}}
    if(a==='chapter'){chapterId=t.dataset.id;go('chapter');}
    else if(a==='open-book')openBook(t.dataset.id,t.dataset.volume,Number(t.dataset.page));
    else if(a==='continue-book')openBook(state.book.lastUnit||(state.book.lastVolume==='main'&&state.book.lastPage===7?B.units[0].id:null),state.book.lastVolume,state.book.lastPage);
    else if(a==='book-library'){bookVolume=B.volume(t.dataset.volume).id;go('library');}
    else if(a==='back-book'){if(bookUnit){chapterId=B.unit(bookUnit).chapterId;go('chapter');}else go('library');}
    else if(a==='book-view'){state.book.view=t.dataset.view==='scan'?'scan':'typeset';save();render({preserve:true});}
    else if(a==='book-mode'){state.book.mode=t.dataset.mode;save();render({preserve:true});}
    else if(a==='book-prev'||a==='book-next'){const u=B.unit(bookUnit),r=u?B.reading(u):null;bookPage=Math.max(r?.start||1,Math.min(r?.end||B.volume(bookVolume).pageCount,bookPage+(a==='book-prev'?-1:1)));rememberBook();save();render({scroll:0});}
    else if(a==='book-bookmark'){const key=bookVolume+':'+bookPage;state.book.bookmarks=state.book.bookmarks.includes(key)?state.book.bookmarks.filter(k=>k!==key):[...state.book.bookmarks,key];save();render({preserve:true});}
    else if(a==='book-complete'){P.setBookRead(state,bookUnit,!state.book.completed[bookUnit]);save();render({preserve:true});}
    else if(a==='book-reload')render({preserve:true});
    else if(a==='book-download')BookOffline.download(t.dataset.volume,announce);
    else if(a==='book-cancel-download')BookOffline.cancel();
    else if(a==='study')study(t.dataset.id);
    else if(a==='continue-lesson')study(state.lastLesson);
    else if(a==='back-chapter'){chapterId=lessonBy(lessonId).chapterId;go('chapter');}
    else if(a==='lesson-stage'){const l=lessonBy(lessonId);state.lessonProgress[l.id]={...(state.lessonProgress[l.id]||{steps:0}),stage:t.dataset.stage};save();render({scroll:0});}
    else if(a==='reveal-step'){state.lessonProgress[lessonId].steps++;save();render({preserve:true});}
    else if(a==='open-question')openQuestion(t.dataset.id,t.dataset.origin);
    else if(a==='back-origin'){go(origin==='lesson'?'lesson':origin==='review'?'review':'practice');}
    else if(a==='select-option'){state.drafts[qid].selected=Number(t.dataset.index);stopTimer();save();render({preserve:true});}
    else if(a==='submit-answer'){
      const q=questionBy(qid),d=state.drafts[qid];if(!d||d.selected===null)return;stopTimer();const r=P.submit(state,q,d);delete state.deferred['question:'+q.id];attemptId=r.id;go('answer');
    }
    else if(a==='finish-unit'){state.completed[lessonId]={day:today(),mastered:false};delete state.deferred['lesson:'+lessonId];save();go('plan');announce('本单元练习已完成，可按计划回顾。');}
    else if(a==='retry-question')openQuestion(qid,origin,true);
    else if(a==='next-question'){const l=lessonBy(questionBy(qid).lessonId),i=l.questionIds.indexOf(qid);openQuestion(l.questionIds[(i+1)%l.questionIds.length],origin,true);}
    else if(a==='set-error'){P.setError(state,attemptId,t.dataset.error);save();render({preserve:true});}
    else if(a==='ask-tutor')openTutor();
    else if(a==='model-settings')openTutor(true);
    else if(a==='reset-filters'){filter={chapter:'all',difficulty:'all',query:'',source:'original'};render();}
    else if(a==='show-original'){filter.source='original';render();}
    else if(a==='train-chapter'){filter.chapter=t.dataset.id;filter.query='';filter.source='original';filter.difficulty='all';go('practice');}
    else if(a==='mistake-filter'){mistakeFilter=t.dataset.value;render({preserve:true});}
    else if(a==='analysis-range'){range=Number(t.dataset.value);render({preserve:true});}
    else if(a==='plan-range'){planRange=t.dataset.value;render({preserve:true});}
    else if(a==='run-task'){if(t.dataset.kind==='book')openBook(t.dataset.id);else if(t.dataset.kind==='lesson')study(t.dataset.id);else openQuestion(t.dataset.id,'review',true);}
    else if(a==='defer-task'){state.deferred[t.dataset.key]=P.addDays(today(),1);save();render({preserve:true});}
    else if(a==='start-exam'){P.startExam(state,papers[0]);confirmExam=false;save();render({scroll:0});}
    else if(a==='exam-option'){if(P.examRemaining(state.activeExam)<=0){finishExam(true);return;}state.activeExam.answers[papers[0].questionIds[state.activeExam.index]]=Number(t.dataset.index);save();render({preserve:true});}
    else if(a==='exam-prev'||a==='exam-next'){state.activeExam.index+=a==='exam-prev'?-1:1;save();render({scroll:0});}
    else if(a==='exam-index'){state.activeExam.index=Number(t.dataset.index);save();render({scroll:0});}
    else if(a==='flag-question'){const ex=state.activeExam,id=papers[0].questionIds[ex.index];ex.flags=ex.flags.includes(id)?ex.flags.filter(f=>f!==id):[...ex.flags,id];save();render({preserve:true});}
    else if(a==='toggle-exam-confirm'){confirmExam=!confirmExam;render({preserve:true});if(confirmExam)page.querySelector('.confirm-panel').scrollIntoView({block:'center',behavior:'smooth'});}
    else if(a==='finish-exam')finishExam();
    else if(a==='open-report'){reportId=t.dataset.id;go('report');}
    else if(a==='view-attempt')openAnswer(t.dataset.id,'practice');
    else if(a==='export-progress')exportProgress();
  });
  page.addEventListener('input',e=>{visual.input(e.target);mock.input(e.target);learning.input(e.target);if(e.target.id==='book-note'&&bookUnit){state.book.notes[bookUnit]=e.target.value.slice(0,4000);save();}});
  page.addEventListener('change',e=>{learning.change(e.target);const key={'filter-chapter':'chapter','filter-difficulty':'difficulty','filter-source':'source'}[e.target.id];if(key){filter[key]=e.target.value;render({preserve:true});}});
  page.addEventListener('submit',e=>{
    if(e.target.id==='mock-self-grade'){e.preventDefault();mock.form(e.target);return;}
    if(e.target.id==='learning-search'){e.preventDefault();learning.search();return;}
    if(e.target.id==='book-search'){e.preventDefault();bookQuery=String(new FormData(e.target).get('query')||'').trim();render({preserve:true});}
    if(e.target.id==='book-jump'){e.preventDefault();const n=Number(new FormData(e.target).get('page'));if(Number.isInteger(n)&&n>=1&&n<=B.volume(bookVolume).pageCount)openBook(null,bookVolume,n);}
    if(e.target.id==='book-notes'){e.preventDefault();state.book.notes[bookUnit]=String(new FormData(e.target).get('note')||'').slice(0,4000);save();announce('笔记已保存。');}
    if(e.target.id==='question-search'){e.preventDefault();filter.query=new FormData(e.target).get('query').trim();render({preserve:true});}
    if(e.target.id==='learning-settings'){e.preventDefault();const f=new FormData(e.target),target=f.get('targetScore');state.settings={dailyMinutes:Number(f.get('dailyMinutes')),targetScore:target?Number(target):null};save();announce('偏好已保存，方法学习计划已按新的时长调整。');}});
  page.addEventListener('toggle',e=>{if(e.target.id==='learning-explanation'&&e.target.open)learning.exposure();},true);
  document.addEventListener('visibilitychange',()=>{stopTimer();save();if(!document.hidden){checkExam();startTimer();}});
  window.addEventListener('pagehide',()=>{stopTimer();save();visual.cancel();visual.unmount();});
  window.addEventListener('pageshow',e=>{if(e.persisted)render({preserve:true});});
  window.addEventListener('resize',()=>requestAnimationFrame(fitMath));
  function checkExam(){mock.tick();if(state.activeExam&&!state.activeExam.submittedAt&&P.examRemaining(state.activeExam)===0)finishExam(true);}
  setInterval(()=>{checkExam();if(route==='exam'&&state.activeExam&&!state.activeExam.submittedAt){const node=document.getElementById('exam-countdown');if(node)node.textContent=clock(P.examRemaining(state.activeExam));}if(route==='question'){const node=document.getElementById('practice-time'),d=state.drafts[qid];if(node&&d)node.textContent=timeLabel(d.elapsedMs+(activeSince===null?0:Date.now()-activeSince));}},1000);
  setInterval(()=>{if(activeSince!==null){stopTimer();save();startTimer();}},5000);
  render();checkExam();if(state.loadWarning)announce(state.loadWarning);
  if(TutorTransport.native)TutorTransport.appInfo().then(info=>{installedInfo=info;if(route==='me')render({preserve:true});}).catch(()=>{});
  window.handleReviewBack=()=>{
    if(route==='knowledge'){learning.knowledgeBack();return true;}
    if(route==='map'&&state.learning.view.mode==='atlas'&&learning.atlasBack())return true;
    const back=page.querySelector('[data-tutor="chat"], [data-tutor="back"], .back-button');
    if(back){back.click();return true;}
    if(route==='tutor'&&tutorReturn){restore(tutorReturn.view);render({scroll:tutorReturn.scroll});save();return true;}
    if(route!=='today'){go('today');return true;}
    return false;
  };
  if(!TutorTransport.native&&'serviceWorker' in navigator&&['https:','http:'].includes(location.protocol))navigator.serviceWorker.register('sw.js').catch(()=>{});
})();
