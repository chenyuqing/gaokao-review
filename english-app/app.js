(() => {
'use strict';
const C=EnglishContent,P=EnglishProgress,s=P.load(C),screen=document.querySelector('#screen'),nav=document.querySelector('#tabbar');
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const by=id=>C.questions.find(q=>q.id===id),skill=id=>C.skills.find(x=>x.id===id);
let route=s.welcomed?'home':'welcome',unit='green',index=0,wordIndex=s.lastWord,wordTab='example',result=null,category='all',query='',reviewFilter='all',range=7,writingId='festival',writingReport=null,showSample=false,tutorReturn='home',groupRoute='reading',groupUnit='green',toastTimer,installedInfo=null,reviewSession=null,dailyTask=null,importing=false;
const wordAudio=new Audio();
const wordExposureObserver=new IntersectionObserver(entries=>{
 const shown=entries.filter(e=>e.isIntersecting);if(!shown.length)return;
 for(const e of shown){const w=C.vocabulary[Number(e.target.dataset.index)];if(w)P.exposure(s,w.id);wordExposureObserver.unobserve(e.target);}save();
});
const paths={home:'<path d="m3 11 9-8 9 8v10h-6v-7H9v7H3z"/>',book:'<path d="M12 5c-3-2-7-2-10-1v15c4-1 7-1 10 1 3-2 6-2 10-1V4c-3-1-7-1-10 1Zm0 0v15"/>',read:'<path d="M4 3h16v18H4zM8 7h8m-8 5h8m-8 5h5"/>',layers:'<path d="m12 2 10 6-10 6L2 8zm-9 11 9 5 9-5m-18 5 9 5 9-5"/>',headphones:'<path d="M4 14v-3a8 8 0 0 1 16 0v3M4 12H2v8h5v-8zm16 0h2v8h-5v-8z"/>',pen:'<path d="m4 15 12-12 5 5L9 20l-7 2zm9-9 5 5M4 15l5 5"/>',puzzle:'<path d="M3 3h6c-2 5 8 5 6 0h6v6c-5-2-5 8 0 6v6h-6c2-5-8-5-6 0H3v-6c5 2 5-8 0-6z"/>',chart:'<path d="M4 20V12h4v8zm6 0V4h4v16zm6 0V8h4v12z"/>',wrong:'<path d="M5 3h14v18H5zM2 7h6m-6 5h6m-6 5h6m3-10 5 5m0-5-5 5"/>',gear:'<path d="m10 2-.6 3-2 .9L4.8 5 2 9l2.3 2v2L2 15l2.8 4 2.6-.9 2 .9.6 3h4l.6-3 2-.9 2.6.9 2.8-4-2.3-2v-2L22 9l-2.8-4-2.6.9-2-.9-.6-3z"/><circle cx="12" cy="12" r="3"/>',back:'<path d="m15 5-7 7 7 7"/>',arrow:'<path d="M4 12h16m-6-6 6 6-6 6"/>',check:'<path d="m5 12 4 4L19 6"/>',close:'<path d="m6 6 12 12M6 18 18 6"/>',play:'<path d="m8 4 12 8-12 8z"/>',sound:'<path d="M3 9h4l5-5v16l-5-5H3zm13-1a7 7 0 0 1 0 8m3-11a11 11 0 0 1 0 14"/>',search:'<circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/>',clock:'<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',target:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><path d="m12 12 9-9m-4 0h4v4"/>',person:'<circle cx="12" cy="7" r="4"/><path d="M4 22v-4c0-8 16-8 16 0v4"/>',spark:'<path d="m12 2 3 7 7 3-7 3-3 7-3-7-7-3 7-3z"/>',download:'<path d="M12 2v13m-5-5 5 5 5-5M3 16v5h18v-5"/>',repeat:'<path d="M20 8a8 8 0 1 0 0 8m0-13v6h-6"/>'};
const icon=(name,cls='')=>`<svg class="icon ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name]||paths.book}</svg>`;
const button=(a,text,cls='primary',data='')=>`<button type="button" class="${cls}" data-action="${a}" ${data}>${text}</button>`;
const goto=(r,text,cls='text-button',extra='')=>button('go',text,cls,`data-route="${r}" ${extra}`);
function toast(text){const el=document.querySelector('#toast');el.textContent=text;el.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),3600);}
function save(){try{P.save(s);}catch(_){toast('无法保存到本机，请导出学习记录。当前进度仍在本次打开中。');}}
function heading(title,kicker='GAOKAO ENGLISH',back='map',action=''){return `<header class="page-head">${button('go',icon('back'),'icon-button',`data-route="${back}" aria-label="返回${back==='home'?'首页':'学习地图'}"`)}<div><p>${kicker}</p><h1>${title}</h1></div>${action||goto('me',icon('gear'),'icon-button','aria-label="我的与设置"')}</header>`;}
function chip(text){return `<span class="chip">${text}</span>`;}
function section(title,body,action=''){return `<section class="section"><div class="section-title"><h2>${title}</h2>${action}</div>${body}</section>`;}
function empty(title,text,action=''){return `<div class="empty-state"><div class="empty-icon">${icon('spark')}</div><h2>${title}</h2><p>${text}</p>${action}</div>`;}
function setRoute(next,opts={}){document.querySelectorAll('audio').forEach(a=>a.pause());wordAudio.pause();route=next;dailyTask=opts.dailyTask||null;if(next!=='reviewQuestion'&&next!=='tutor')reviewSession=null;result=null;writingReport=null;showSample=false;if(opts.unit)unit=opts.unit;if(opts.index!==undefined)index=opts.index;else index=0;category='all';query='';render();window.scrollTo(0,0);screen.focus({preventScroll:true});}
function topNav(){nav.hidden=['welcome'].includes(route);const current=({vocabulary:'map',grammar:'map',reading:'map',listening:'map',writing:'map',cloze:'map',practice:'map',summary:'map',reviewQuestion:reviewSession?.back||'mistakes',me:'home'})[route]||route;
 nav.innerHTML=[['home','home','首页'],['map','book','学习'],['tutor','spark','助教'],['mistakes','wrong','错题'],['analysis','chart','分析']].map(([r,i,label])=>`<button type="button" data-action="${r==='tutor'?'tutor':'go'}" data-route="${r}" aria-label="${label}" aria-current="${r===current?'page':'false'}" class="${r==='tutor'?'nav-tutor':''}">${r==='tutor'?`<span class="nav-avatar"><img class="tutor-tab-avatar" src="${EnglishTutor.avatar()}" alt=""></span>`:icon(i)}<span>${label}</span></button>`).join('');}
function home(){const st=P.stats(s),plan=P.plan(s,C);save();const done=plan.filter(t=>P.taskDone(s,t)).length,mistakes=P.mistakes(s,C);const labels={vocabulary:['每日词汇积累','5 个词 · 先自测，再看解析','book'],reading:['阅读理解训练','主旨大意与细节定位','read'],grammar:['语法专题巩固','先独立判断，再核对规则','layers'],listening:['听力精听练习','先听一遍，再抓细节','headphones']};
return `<header class="home-head"><a class="wordmark" href="#" data-action="go" data-route="welcome">高考<em>英语</em><span>广东 · 满分 150</span></a>${goto('me',icon('gear'),'icon-button','aria-label="我的与设置"')}</header><section class="goal-hero"><div><p class="overline">我的目标</p><div class="goal-number">${s.settings.target}<small>分</small></div><p class="goal-caption">每天 ${s.settings.dailyMinutes} 分钟，积累一点从容。</p>${button('go',`调整目标 ${icon('arrow')}`,'hero-link','data-route="me"')}</div><div class="accuracy-ring" style="--progress:${st.accuracy||0}%"><div><strong>${st.accuracy===null?'—':st.accuracy}<small>${st.accuracy===null?'':'%'}</small></strong><span>${st.total?'练习正确率':'从第一题开始'}</span></div></div></section>
<div class="page-body home-body"><section class="card plan-card"><div class="section-title"><h2>今日学习计划</h2><span class="fraction">${done}<small> / ${plan.length}</small></span></div><div class="plan-list">${plan.map((t,i)=>{const d=P.taskDone(s,t),partial=t.qids.some(id=>s.records.some(r=>r.qid===id&&r.day===P.day()));return `<button class="plan-row ${d?'done':''}" data-action="task" data-kind="${t.kind}" data-unit="${t.unit}"><span class="task-state ${partial&&!d?'in-progress':''}">${d?icon('check'):partial?'<i></i>':String(i+1).padStart(2,'0')}</span><span class="plan-copy"><strong>${labels[t.kind][0]}${partial&&!d?'<b>进行中</b>':''}</strong><small>${labels[t.kind][1]}</small></span><span class="plan-time">${d?'已完成':i===0?'5 分钟':i===1?'10 分钟':i===2?'8 分钟':'5 分钟'}${icon('arrow')}</span></button>`;}).join('')}</div></section>
${button(mistakes.length?'go':'open-unit',`<span class="focus-symbol">${icon('target')}</span><span><small>今日重点</small><strong>${mistakes.length?'把卡住的地方，再想清楚':'阅读理解 · 找到原文依据'}</strong><span>${mistakes.length?mistakes.length+' 道错题等待复盘':'从一篇短文开始，把答案读出来。'}</span></span>${icon('arrow')}`,'focus-card',mistakes.length?'data-route="mistakes"':'data-kind="reading" data-unit="green"')}
<div class="quick-grid">${[['map','book','专项学习'],['practice','puzzle','综合训练'],['mistakes','wrong','错题中心'],['analysis','chart','学习分析']].map(([r,i,n],j)=>goto(r,`<span class="quick-icon c${j}">${icon(i)}</span><strong>${n}</strong>`,'quick-item')).join('')}</div>
${section('每一个词，都有自己的风景',`<button class="daily-word card" data-action="open-word" data-index="${s.lastWord}"><div><span class="eyebrow">WORD OF THE DAY</span><h3>${C.vocabulary[s.lastWord].word}</h3><p>听发音，在例句中理解这个词。</p><span class="blue-link">继续词汇学习 ${icon('arrow')}</span></div><img src="assets/images/mountains.svg" alt="湖泊与雪山插画"></button>`)}
<div class="quiet-note">${icon('spark')} 目标由你设定，进步来自每一次真实练习。<br>练习正确率不换算为高考估分。</div></div>`;}
function courseList(){const items=[...C.grammar.map(x=>({...x,kind:'grammar',sub:'规则 · 例句 · '+x.qids.length+' 道练习'})),...C.readings.map(x=>({...x,kind:'reading',sub:x.subtitle+' · '+x.qids.length+' 道练习'})),...C.listening.map(x=>({...x,kind:'listening',sub:x.subtitle+' · '+x.qids.length+' 道练习'})),...C.writing.map(x=>({...x,kind:'writing',sub:x.label+' · 自动保存草稿'}))];if(category==='vocabulary')return `<div class="word-list">${C.vocabulary.filter(w=>[w.word,w.meaning].join(' ').toLowerCase().includes(query.toLowerCase())).map(w=>button('open-word',`<span><strong>${w.word}</strong><small>${w.meaning}</small></span><span>${P.mastery(s,w.id).mastered?'已巩固':P.mastery(s,w.id).practiced?'已练习':icon('arrow')}</span>`,'list-row',`data-index="${w.index}"`)).join('')||'<p class="muted">没有找到这个词，试试中文释义。</p>'}</div>`;
return items.filter(x=>(category==='all'||x.kind===category)&&(!query||[x.title,x.sub].join(' ').toLowerCase().includes(query.toLowerCase()))).map(x=>`<button class="course-row" data-action="open-unit" data-kind="${x.kind}" data-unit="${x.id}"><span class="module-icon ${x.kind}">${icon(x.kind==='writing'?'pen':skill(x.kind).icon)}</span><span><strong>${esc(x.title)}</strong><small>${esc(x.sub)}</small></span>${icon('arrow')}</button>`).join('')||'<p class="muted">没有找到匹配的专题。</p>';}
function bars(){return `<div class="mastery-bars">${C.skills.map(x=>{const records=s.records.filter(r=>r.skill===x.id),unique=new Set(records.map(r=>r.qid)),correct=[...unique].filter(id=>P.mastery(s,id).correct).length,total=C.questions.filter(q=>q.skill===x.id).length;return `<div class="bar-row"><span>${x.name}</span><div class="bar"><i style="width:${correct/total*100}%;background:${x.color}"></i></div><b>${records.length?correct+'/'+total:'—'}</b></div>`;}).join('')}</div><p class="fine-print">已通过题数 / 本版题数，阅读需答案与原文依据都正确。</p>`;}
function map(){return heading('知识地图','把知识连成一张网','home')+TextbookGuide.render()+`<div class="top-tabs" aria-label="知识分类">${[['all','全部'],['vocabulary','词汇'],['grammar','语法'],['reading','阅读'],['listening','听力'],['writing','写作']].map(([v,n])=>button('category',n,category===v?'active':'',`data-value="${v}" aria-pressed="${category===v}"`)).join('')}</div><div class="page-body">${category==='all'&&!query?`<section class="knowledge-card card"><svg class="map-lines" viewBox="0 0 360 300" aria-hidden="true"><path d="M180 149Q70 150 78 67M180 149Q287 149 286 67M180 149Q70 157 78 240M180 149Q287 157 286 240"/></svg><div class="map-center"><span>高考英语</span><strong>让知识彼此连接</strong></div>${[['vocabulary','词汇<br>与语法','book','nw'],['listening','听力理解','headphones','ne'],['reading','阅读理解','read','sw'],['writing','写作表达','pen','se']].map(([r,t,i,pos])=>button('map-node',`${icon(i)}<strong>${t}</strong>`,'map-node '+pos,`data-kind="${r}"`)).join('')}</section>${section('重点模块进度',`<div class="card padded">${bars()}</div>`)}`:''}<form class="search-box" id="course-search">${icon('search')}<input aria-label="搜索词汇或专题" placeholder="搜索词汇、语法或专题…" value="${esc(query)}" name="query"><button type="submit">搜索</button></form>${section(category==='all'?'从这里开始':({vocabulary:'词汇积累',grammar:'语法专题',reading:'阅读理解',listening:'听力训练',writing:'写作提升'})[category],`<div class="card course-list">${courseList()}</div>`)}<p class="fine-print">本版为原创基础训练，按能力模块组织，不冒充历年真题。</p></div>`;}
function activeQuestion(){if(route==='vocabulary')return by(C.vocabulary[wordIndex].id);if(route==='cloze')return by(C.cloze.qids[index]);if(route==='reviewQuestion')return by(unit);const data=({grammar:C.grammar,reading:C.readings,listening:C.listening})[route];return by(data?.find(x=>x.id===unit)?.qids[index]);}
function evidencePanel(q,d,answered){
 if(!q.evidence)return '';
 const selected=answered?result.evidenceSelected:d.evidenceSelected||[];
 return `<section class="reading-evidence"><h3>找到原文依据</h3><p>选择最直接支持答案的段落，可多选。原文已标注段号。</p><div class="evidence-options" role="group" aria-label="支持答案的原文段落">${Array.from({length:q.evidence.paragraphs},(_,i)=>i+1).map(n=>button('evidence',`第 ${n} 段`,selected.includes(n)?'selected':'',`data-paragraph="${n}" aria-pressed="${selected.includes(n)}" ${answered?'disabled':''}`)).join('')}</div>${button('read-source','回看原文','text-button')}${answered?`<p class="evidence-feedback"><strong>${result.evidenceCorrect?'原文依据正确':'原文依据还需调整'}</strong><br>${esc(q.evidence.note)}</p>`:''}</section>`;
}
function question(q){if(!q)return '';const d=P.draft(s,q.id);const selected=result?.qid===q.id?result.selected:d.selected;const answered=result?.qid===q.id,complete=answered&&P.passed(result);return `<section class="card question-card" aria-label="练习题"><div class="question-meta">${chip(q.tag)}<span>${q.source}</span></div><h2 class="question-ask" lang="${q.skill==='vocabulary'||q.skill==='cloze'?'zh-CN':'en'}">${esc(q.ask)}</h2><div class="options">${q.options.map((o,i)=>button('select',`<span class="option-marker">${answered&&i===q.answer?icon('check'):answered&&i===selected?icon('close'):String.fromCharCode(65+i)}</span><span>${esc(o)}</span>`,'option '+(selected===i?'selected ':'')+(answered&&i===q.answer?'correct ':answered&&i===selected?'incorrect':''),`data-index="${i}" aria-pressed="${selected===i}" ${answered?'disabled':''}`)).join('')}</div>${evidencePanel(q,d,answered)}${answered?`<div class="answer-detail ${complete?'success':'retry'}" role="status"><strong>${icon(complete?'check':'repeat')}${complete?(q.evidence?'答案与依据都正确':'答对了，理解比记住更重要'):result.correct?'答案正确，原文依据还需检验':'再想一步，看看原文和规则'}</strong><p>${esc(q.explanation).replace(/\n/g,'<br>')}</p>${q.distractors?.[selected]?`<p><strong>这个选项的问题：</strong>${esc(q.distractors[selected])}</p>`:''}<p class="fine-print">${result.hintUsed?'本次有提示或近期看过解析，不计独立复测。':!complete?'本次尚未完整通过，已加入错题复习。':P.mastery(s,q.id).lastDelayed?'已记录一次间隔至少24小时的独立复测。':'已记录本次作答；立即重做不计延迟复测。'}</p>${button('tutor','让助教换个方式讲','text-button')}</div>`:''}</section><div class="question-actions">${button('previous','上一题','secondary',`${index===0&&route!=='vocabulary'?'disabled':''}`)}${button(answered?'next':'submit',answered?(route==='reviewQuestion'&&reviewSession?.index===reviewSession?.qids.length-1?'完成本轮':'下一题 '+icon('arrow')):(q.evidence?'提交答案与依据':'提交答案'),'primary')}</div>`;}

function vocabulary(){const w=C.vocabulary[wordIndex];P.exposure(s,w.id);save();return heading('词汇学习','每一次遇见，都加深一点印象')+`<div class="sub-progress"><span>${wordIndex+1} / ${C.vocabulary.length}</span><div><i style="width:${(wordIndex+1)/C.vocabulary.length*100}%"></i></div><span>${P.stats(s).words} 词已答对</span></div><div class="page-body"><section class="word-card card"><div class="word-top"><div><span class="eyebrow">${w.theme}</span><h2 lang="en">${w.word}</h2><div class="pronunciation"><span>${w.phonetic}</span>${button('word-audio',icon('sound'),'icon-button blue','aria-label="播放单词发音"')}</div><span class="meaning">${w.meaning}</span></div><img src="assets/images/mountains.svg" alt="雪山与湖泊，联想自然资源丰富的景象"></div><div class="word-tabs" role="group" aria-label="词汇信息">${[['example','例句'],['synonym','近义词'],['antonym','反义词'],['collocation','搭配']].map(([v,n])=>button('word-tab',n,wordTab===v?'active':'',`data-value="${v}" aria-pressed="${wordTab===v}"`)).join('')}</div><div class="word-example">${wordTab==='example'?`<p lang="en">${esc(w.example)}</p><small>${w.translation}</small>`:`<p lang="en">${esc(w[wordTab])}</p><small>${wordTab==='synonym'?'近义表达的用法不一定完全相同，结合语境选择。':wordTab==='antonym'?'对照含义，建立记忆联系。':'把词放进短语里记忆。'}</small>`}</div></section><div class="section-title"><h2>记忆挑战</h2><span class="muted">读懂例句，再选择</span></div>${question(activeQuestion())}</div>`;}
function grammar(){P.exposure(s,C.grammar.find(x=>x.id===unit)?.qids||[]);save();const g=C.grammar.find(x=>x.id===unit)||C.grammar[0];unit=g.id;return heading('语法专题','从一句话，看清一个规则')+`<div class="top-tabs">${C.grammar.map(x=>button('open-unit',x.label,x.id===unit?'active':'',`data-kind="grammar" data-unit="${x.id}"`)).join('')}</div><div class="page-body"><section class="card grammar-card"><div class="section-title"><h2>${g.title}</h2><span class="orange-tag">${g.tag}</span></div><p>${g.intro}</p><h3>核心要点</h3><ul class="rule-list">${g.rules.map(r=>`<li>${r}</li>`).join('')}</ul><div class="example-box"><span>在句子中理解</span><p lang="en">${esc(g.example)}</p><small>${g.translation}</small></div></section><div class="section-title"><h2>自己试一题</h2><span class="muted">${index+1} / ${g.qids.length}</span></div>${question(activeQuestion())}</div>`;}
function reading(){const r=C.readings.find(x=>x.id===unit)||C.readings[0];unit=r.id;return heading('阅读理解','先理解，再找到证据')+`<div class="top-tabs">${C.readings.map(x=>button('open-unit',x.letter+' 篇',x.id===unit?'active':'',`data-kind="reading" data-unit="${x.id}"`)).join('')}</div><div class="page-body"><article class="card passage"><div class="passage-meta"><span>PASSAGE ${r.letter}</span><span>${r.level} · 约 ${r.minutes} 分钟</span></div><img class="passage-cover" src="${r.image}" alt="${r.id==='green'?'伦敦河畔城市插画':r.id==='repair'?'工具与台灯的修理工作台插画':'山间湖泊与树林插画'}"><h2 lang="en">${r.title}</h2><p class="article-source">${r.subtitle} · 原创训练</p><div class="passage-text" lang="en">${r.paragraphs.map((p,i)=>`<p><span class="paragraph-no">${i+1}</span>${esc(p)}</p>`).join('')}</div></article><div class="section-title"><h2>读完，试着回答</h2><span class="muted">${index+1} / ${r.qids.length}</span></div>${question(activeQuestion())}</div>`;}
function listen(){const l=C.listening.find(x=>x.id===unit)||C.listening[0];unit=l.id;return heading('听力训练','听见关键词，也听懂话外音')+`<div class="top-tabs">${C.listening.map((x,i)=>button('open-unit','训练 '+(i+1),x.id===unit?'active':'',`data-kind="listening" data-unit="${x.id}"`)).join('')}</div><div class="page-body"><section class="card listening-card"><div class="listening-art">${icon('headphones')}<span class="waveform">${Array.from({length:21},(_,i)=>`<i style="height:${14+[13,34,18,45,28,9,32][i%7]}px"></i>`).join('')}</span><span class="audio-label">LISTEN<br>& UNDERSTAND</span></div><h2 lang="en">${l.title}</h2><p>${l.subtitle}</p><audio id="lesson-audio" controls preload="metadata" src="${l.audio}" aria-label="听力音频：${l.title}"></audio><div class="audio-tools">${button('replay',icon('repeat')+' 重新播放','text-button')}<label>播放速度<select id="audio-speed" aria-label="播放速度"><option value="0.8">0.8×</option><option value="1" selected>1.0×</option><option value="1.2">1.2×</option></select></label></div><p class="fine-print">原创对话 · 合成语音 · 可离线播放</p><details class="transcript"><summary>查看听力原文</summary><p lang="en">${esc(l.script).replace(/\n/g,'<br>')}</p></details><p class="audio-error" role="status" hidden></p></section><div class="section-title"><h2>根据听到的内容，选择答案</h2><span class="muted">${index+1} / ${l.qids.length}</span></div>${question(activeQuestion())}</div>`;}
function writing(){const w=C.writing.find(x=>x.id===writingId),text=s.writing[w.id]||'';return heading('写作提升','先写出来，再让表达更准确')+`<div class="top-tabs">${C.writing.map(x=>button('writing-type',x.label,x.id===writingId?'active':'',`data-id="${x.id}"`)).join('')}</div><div class="page-body"><section class="card writing-brief"><span class="orange-tag">今日写作任务</span><h2>${w.title}</h2><p>${w.prompt}</p><div class="writing-points"><strong>写作要点</strong><ol>${w.points.map(p=>`<li>${p}</li>`).join('')}</ol><small>本题训练建议 ${w.min}–${w.max} 词，不作为官方评分标准。</small></div></section><section class="card writing-editor"><div class="section-title"><label for="essay">你的作文</label><span id="draft-status">${text?'草稿已保存到本机':'落笔，就是进步'}</span></div><textarea id="essay" maxlength="10000" rows="10" lang="en" spellcheck="true" placeholder="${w.opening}\n\n在这里开始你的写作…">${esc(text)}</textarea><div class="editor-foot"><span>先表达想法，再打磨语言。</span><strong id="word-count">${P.wordCount(text)} <small>words</small></strong></div></section>${button('writing-check','检查这篇作文 '+icon('arrow'),'primary full')}<div id="writing-feedback">${writingReport?writingFeedback(w):''}</div>${button('writing-sample',(showSample?'收起':'查看')+'参考表达','text-button sample-button')}${showSample?`<section class="card padded sample"><span class="eyebrow">参考表达 · 不必照搬</span><p lang="en">${esc(w.sample).replace(/\n/g,'<br>')}</p></section>`:''}</div>`;}
function writingFeedback(w){return `<section class="card writing-feedback"><h2>先完成这三步自查</h2><p class="fine-print">以下为本地形式检查，不评判内容正确性，也不自动给分。</p>${writingReport.checks.map(c=>`<div class="check-row ${c.ok?'ok':''}">${icon(c.ok?'check':'pen')}<span>${c.text}</span></div>`).join('')}<div class="writing-reminder"><strong>再核对内容</strong><p>${w.points.join('；')}。</p></div>${button('writing-tutor',icon('spark')+' 请助教逐句润色','secondary full')}<p class="fine-print">使用你在模型设置中选择的服务商，发送这份草稿后获得反馈。</p></section>`;}
function cloze(){return heading('完形填空','读懂上下文里的线索')+`<div class="page-body"><article class="card padded passage"><span class="eyebrow">原创训练 · 上下文衔接</span><h2>${C.cloze.title}</h2><p class="cloze-text" lang="en">${esc(C.cloze.text).replace(/___(\d)___/g,(_,n)=>`<strong class="blank ${Number(n)===index+1?'current':''}">${n}</strong>`)}</p></article><div class="section-title"><h2>第 ${index+1} 空</h2><span class="muted">${index+1} / 5</span></div>${question(activeQuestion())}</div>`;}
function practice(){return heading('综合训练','循序渐进，把理解变成能力')+`<div class="page-body"><section class="practice-intro"><span class="orange-tag">原创能力训练</span><h2>不求做很多，<br>先把一道题做明白。</h2><p>每次作答都有依据，每次订正都有收获。</p></section><div class="card course-list">${[['cloze','cloze-kindness','完形填空','5 个空 · 上下文衔接','puzzle'],['reading','green','阅读理解','3 篇原创短文 · 9 道题','read'],['grammar','relative','语法巩固','4 个专题 · 12 道题','layers'],['listening','museum','听力精听','3 段音频 · 6 道题','headphones'],['writing','festival','写作练习','3 个任务 · 自查与助教反馈','pen']].map(([kind,id,title,sub,i])=>button('open-unit',`<span class="module-icon ${kind}">${icon(i)}</span><span><strong>${title}</strong><small>${sub}</small></span>${icon('arrow')}`,'course-row',`data-kind="${kind}" data-unit="${id}"`)).join('')}</div><p class="fine-print">本版暂不收录官方真题套卷；上述题目为原创基础训练。</p></div>`;}
function mistakes(){const all=P.mistakes(s,C),list=all.filter(q=>reviewFilter==='all'||q.skill===reviewFilter);return heading('错题中心','让每一次出错，都有新的收获','home')+`<div class="top-tabs">${[['all','全部'],['vocabulary','词汇'],['grammar','语法'],['reading','阅读'],['listening','听力'],['cloze','完形']].map(([v,n])=>button('review-filter',n,reviewFilter===v?'active':'',`data-value="${v}"`)).join('')}</div><div class="page-body"><div class="review-overview"><div><span>等待复盘</span><strong>${all.length}<small>道</small></strong></div><p>两次间隔至少24小时的独立复测通过后，<br>这道题才会从待复盘中移出。</p></div>${list.length?list.map(q=>`<article class="card mistake-card"><div class="question-meta"><span class="orange-tag">${q.tag}</span><span>有效延迟复测 ${q.streak}/2 次</span></div><h2>${esc(q.ask)}</h2><p class="fine-print">${q.dueNow?'已到复测时间':'下次复测：'+new Date(q.due).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'})}${q.legacy?' · 含旧记录，待独立检验':''}</p>${q.last.evidenceCorrect===false?'<p class="fine-print">原文依据尚未通过，重练时请重新定位。</p>':''}<p class="last-choice">最近作答：${new Date(q.last.at).toLocaleDateString('zh-CN')}</p>${button('review-open','重新练习 '+icon('arrow'),'primary full',`data-id="${q.id}"`)}</article>`).join(''):empty(all.length?'这个模块还没有待复盘题':'这里，收藏你的下一次进步','答错的题会自动来到这里。先做一次练习，再回来看看。',goto('practice','开始练习','primary'))}</div>`;}
function reviewQuestion(){const q=by(unit);if(!q){route='mistakes';return mistakes();}let context='';if(q.skill==='reading'){const r=C.readings.find(r=>r.id===q.unit);context=`<details class="card padded review-context" open><summary>阅读原文 · ${r.title}</summary>${r.paragraphs.map((p,i)=>`<p lang="en"><span class="paragraph-no">${i+1}</span>${esc(p)}</p>`).join('')}</details>`;}if(q.skill==='listening'){const l=C.listening.find(x=>x.id===q.unit);context=`<div class="card padded"><h2>${l.title}</h2><audio controls src="${l.audio}" preload="metadata"></audio></div>`;}if(q.skill==='cloze')context=`<div class="card padded"><p lang="en" class="cloze-text">${esc(C.cloze.text)}</p></div>`;if(q.skill==='vocabulary'){const w=C.vocabulary.find(w=>w.id===q.id);context=`<div class="card padded"><h2>${w.word}</h2><p lang="en">${esc(w.example)}</p></div>`;}return heading(reviewSession?.back==='home'?'独立练习':'错题重练',(reviewSession?`${reviewSession.index+1} / ${reviewSession.qids.length} · `:'')+'先独立作答，再回看解析',reviewSession?.back||'mistakes')+`<div class="page-body">${context}${question(q)}</div>`;}
function analysis(){const since=range?P.addDays(P.day(),1-range):null,st=P.stats(s,{since,until:P.day()}),days=Array.from({length:7},(_,i)=>P.addDays(P.day(),i-6)),max=Math.max(1,...days.map(d=>s.records.filter(r=>r.day===d).length));const levels=C.skills.map(x=>({...x,...P.stats({...s,records:s.records.filter(r=>r.skill===x.id)},{since,until:P.day()})}));const weakest=levels.filter(x=>x.total>=3).sort((a,b)=>a.accuracy-b.accuracy)[0];return heading('学习分析','看见积累，找到下一步','home')+`<div class="top-tabs">${[[7,'近 7 天'],[30,'近 30 天'],[0,'全部']].map(([v,n])=>button('range',n,range===v?'active':'',`data-value="${v}"`)).join('')}</div><div class="page-body"><div class="stats-grid"><section class="card stat"><span>真实作答</span><strong>${st.total}<small>次</small></strong><p>一步一步，积少成多</p></section><section class="card stat"><span>练习正确率</span><strong class="green">${st.accuracy===null?'—':st.accuracy+'%'} </strong><p>${st.total?'答对 '+st.correct+' / '+st.total+' 次':'完成练习后开始统计'}</p></section></div>${section('最近 7 天的积累',`<div class="card padded"><div class="activity-chart" aria-label="最近七天的作答次数">${days.map(d=>{const n=s.records.filter(r=>r.day===d).length;return `<div><strong>${n||'·'}</strong><span class="activity-column"><i style="height:${n/max*100}%"></i></span><small>${d===P.day()?'今天':d.slice(5).replace('-','/')}</small></div>`;}).join('')}</div></div>`)}${section('各模块练习表现',`<div class="card padded">${levels.map(x=>`<div class="bar-row"><span>${x.name}</span><div class="bar"><i style="width:${x.accuracy||0}%;background:${x.color}"></i></div><b>${x.accuracy===null?'—':x.accuracy+'%'}</b></div>`).join('')}<p class="fine-print">此处统计答案正确率；阅读是否完整通过还要检查原文依据。重复练习也计入次数。</p></div>`)}<section class="focus-card analysis-focus"><span class="focus-symbol">${icon('target')}</span><div><small>下一步，练什么</small><strong>${weakest?weakest.name+' · 再巩固一点':'先从一次练习开始'}</strong><p>${weakest?'这是目前有至少 3 次记录的模块中正确率较低的一项。':'还没有足够的记录，暂不判断薄弱项。'}</p>${goto(weakest?.id==='vocabulary'?'vocabulary':weakest?.id==='cloze'?'cloze':'map','开始练习 '+icon('arrow'),'text-button')}</div></section><p class="fine-print">本页不预测高考分数。目标分与练习记录相互独立。</p></div>`;}
function me(){return heading('我的与设置','把节奏，调整为适合自己','home')+`<div class="page-body"><section class="profile-card card"><img src="assets/icons/english-512.png" alt="高考英语图标"><div><span class="eyebrow">A LITTLE BETTER, EVERY DAY</span><h2>向着自己的目标</h2><p>广东高考英语 · 满分 150 分</p></div></section><form id="preferences" class="card settings-card"><h2>我的学习节奏</h2><label>目标分数（满分 150）<select name="target">${[90,100,110,120,130,140,150].map(n=>`<option value="${n}" ${s.settings.target===n?'selected':''}>${n} 分</option>`).join('')}</select></label><label>每天学习时长<select name="minutes">${[15,20,30,45,60].map(n=>`<option value="${n}" ${s.settings.dailyMinutes===n?'selected':''}>${n} 分钟</option>`).join('')}</select></label><p class="fine-print">广东英语科目满分 150 分，其中笔试折算后满分 130 分、听说折算后满分 20 分。个人目标分不代表当前水平。可分几次完成今日计划；时长调整从明天的计划生效。</p><button class="primary full" type="submit">保存设置</button></form><section class="card course-list">${button('model-settings',`<span class="module-icon grammar">${icon('spark')}</span><span><strong>模型与助教人格</strong><small>接口、模型、密钥与讲解风格</small></span>${icon('arrow')}`,'course-row')}${button('export',`<span class="module-icon vocabulary">${icon('download')}</span><span><strong>导出学习记录</strong><small>作答、计划与写作草稿</small></span>${icon('arrow')}`,'course-row')}${button('import',`<span class="module-icon reading">${icon('repeat')}</span><span><strong>导入学习记录</strong><small>校验后恢复英语记录</small></span>${icon('arrow')}`,'course-row')}</section><section class="card padded about"><h2>关于高考英语</h2><p>版本 ${esc(installedInfo?.version||C.version)}${installedInfo?' ('+esc(installedInfo.build)+')':''} · ${esc(installedInfo?.platform||'网页预览')}</p><p>${C.vocabulary.length} 个词汇 · ${C.questions.length} 道原创客观题 · ${C.writing.length} 个写作任务。音频为合成语音，学习内容可随包离线使用。</p><p>作答与草稿保存在当前设备。向助教提问时，会把当前内容发送至你配置的模型服务商。</p>${goto('welcome','看看我们的起点 '+icon('arrow'),'text-button')}</section></div>`;}
function welcome(){return `<section class="welcome"><div class="welcome-top"><span>广东 · 高考英语</span><span>LET’S BEGIN</span></div><img class="welcome-logo" src="assets/icons/english-512.png" alt="西瓜阅读英语书"><h1>高考<em>英语</em></h1><p class="welcome-score">科目满分 150 分</p><p class="welcome-tagline">从每一个小积累，<br>走向更从容的自己。</p><div class="welcome-divider"></div><p class="welcome-detail">词汇 · 语法 · 阅读 · 听力 · 写作<br>把知识串起来，把表达练出来。</p><div class="welcome-bottom">${button('begin','开始今天的进步 '+icon('arrow'),'primary full')}<small>设定自己的目标，从第一题开始。</small></div><div class="welcome-hills" aria-hidden="true"><i></i><i></i><i></i></div></section>`;}
function summary(){const list=groupRoute==='vocabulary'?C.vocabulary.map(w=>w.id):groupRoute==='cloze'?C.cloze.qids:({reading:C.readings,grammar:C.grammar,listening:C.listening})[groupRoute].find(x=>x.id===groupUnit).qids;const correct=list.filter(id=>P.mastery(s,id).correct).length;return heading('完成这一组','理解，是最好的收获')+`<div class="page-body"><section class="card group-summary"><div class="finish-badge">${icon('check')}</div><span class="eyebrow">ONE STEP FORWARD</span><h2>又积累了一点。</h2><div class="summary-number">${correct}<small> / ${list.length}</small></div><p>本组题目中，最近一次通过的题数；阅读包含原文依据。<br>需要巩固的题已经收进错题中心。</p>${button('open-unit','再练一轮','secondary full',`data-kind="${groupRoute}" data-unit="${groupUnit}"`)}${goto('map','回到学习地图','primary full')}</section></div>`;}
function render({preserve=false}={}){
 const scroll=window.scrollY;
 const view={home,map,vocabulary,grammar,reading,listening:listen,writing,cloze,practice,mistakes,reviewQuestion,analysis,me,welcome,summary,tutor:()=>`<div class="page-body tutor-page">${EnglishTutor.view()}</div>`}[route]||home;
 const template=document.createElement('template');template.innerHTML=view();
 const audio=screen.querySelector('#lesson-audio'),nextAudio=template.content.querySelector('#lesson-audio');
 // Keep the playing audio connected. Removing/reinserting an audio node pauses it in WebKit.
 if(audio&&nextAudio&&audio.getAttribute('src')===nextAudio.getAttribute('src')){
  for(const selector of ['.question-card','.question-actions','.listening-card + .section-title']){
   const current=screen.querySelector(selector),next=template.content.querySelector(selector);if(current&&next)current.replaceWith(next);
  }
 }else screen.replaceChildren(template.content);
 document.body.dataset.route=route;EnglishTutor.observeReplies();topNav();if(preserve)window.scrollTo(0,scroll);bindAudio();wordExposureObserver.disconnect();screen.querySelectorAll('.word-list [data-action="open-word"]').forEach(el=>wordExposureObserver.observe(el));
}
function context(){
 const q=activeQuestion();
 if(route==='writing'){
  const w=C.writing.find(x=>x.id===writingId);
  return {title:w.title,text:`写作任务：${w.prompt}\n要点：${w.points.join('；')}\n建议词数：${w.min}–${w.max}\n学生草稿：\n${s.writing[w.id]||'尚未开始写作'}\n请保护学生原意，先指出可改进处，再给出修改建议。不编造官方分数。`};
 }
 let text=q?`题目：${q.ask}\n选项：${q.options.map((x,i)=>String.fromCharCode(65+i)+'. '+x).join('\n')}\n${result?'学生已提交：'+q.options[result.selected]+'\n解析：'+q.explanation:'学生尚未提交，请优先引导，不直接给答案。'}`:'英语学习：词汇、语法、阅读、听力与写作。';
 let questionIds=q?[q.id]:[];
 if(q?.skill==='reading'){
  const r=C.readings.find(x=>x.id===q.unit);
  text+='\n阅读原文：\n'+r.paragraphs.map((p,i)=>'第'+(i+1)+'段：'+p).join('\n');
 }
 if(q?.evidence){
  const evidence=result?.evidenceSelected||P.draft(s,q.id).evidenceSelected||[];
  text+='\n学生选择的原文依据：'+(evidence.length?evidence.map(n=>'第'+n+'段').join('、'):'尚未选择')+(result?'；依据'+(result.evidenceCorrect?'正确':'待订正'):'；请引导定位，不代替学生选择');
 }
 if(q?.skill==='listening'){
  const lesson=C.listening.find(x=>x.id===q.unit);
  text+='\n听力原文：\n'+lesson.script;
  questionIds=lesson.qids;
 }
 if(q?.skill==='cloze')text+='\n完形原文：\n'+C.cloze.text;
 if(route==='grammar')text+='\n知识点：'+C.grammar.find(x=>x.id===unit).rules.join('；');
 const titles={home:'英语学习',map:'知识地图',vocabulary:'词汇积累',grammar:'语法练习',reading:'阅读理解',listening:'听力训练',cloze:'完形填空',reviewQuestion:'错题重练'};
 return {title:titles[route]||'英语学习',text,questionIds};
}
function recordTutorExposure(ids){
 if(ids.length){P.exposure(s,ids);save();}
}
function openTutor(settings=false){
 if(route==='tutor'){if(settings)EnglishTutor.showSettings();return;}
 const q=activeQuestion();
 if(!settings&&q)recordTutorExposure([q.id]);
 tutorReturn=route;
 EnglishTutor.open(context(),route);
 document.querySelectorAll('audio').forEach(a=>a.pause());
 wordAudio.pause();route='tutor';render();window.scrollTo(0,0);
 if(settings)EnglishTutor.showSettings();
}
EnglishTutor.mount(screen,()=>{if(route==='tutor')render({preserve:true});},()=>{route=tutorReturn;render();},recordTutorExposure);
function bindAudio(){const audio=screen.querySelector('#lesson-audio');if(audio&&!audio.dataset.bound){audio.dataset.bound='true';audio.addEventListener('error',()=>{const e=screen.querySelector('.audio-error');if(e){e.hidden=false;e.textContent='音频暂时无法加载，请重新打开本课。';}});}}
function openUnit(kind,id){if(kind==='writing'){writingId=C.writing.some(x=>x.id===id)?id:'festival';setRoute('writing');}else if(kind==='vocabulary'){wordIndex=Math.max(0,C.vocabulary.findIndex(w=>w.id===id));setRoute('vocabulary');}else setRoute(kind,{unit:id});}
async function exportData(){save();const json=JSON.stringify({app:'gaokao-english',version:C.version,exportedAt:new Date().toISOString(),progress:s},null,2);try{if(TutorTransport.native){const r=await TutorTransport.shareProgress(json);toast(r.shared?'学习记录已导出':'已取消导出');}else{const url=URL.createObjectURL(new Blob([json],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='高考英语-学习记录-'+P.day()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);toast('已生成学习记录文件');}}catch(e){toast(e.message);}}
function confirmImport(){
 const dialog=document.querySelector('#import-confirm');
 dialog.returnValue='';
 return new Promise(resolve=>{
  dialog.addEventListener('close',()=>resolve(dialog.returnValue==='restore'),{once:true});
  dialog.showModal();
 });
}
async function restoreProgress(text){
 let imported;
 try{imported=JSON.parse(text.replace(/^\uFEFF/,''));}
 catch(_){throw Error('学习记录不是有效的 JSON 文件');}
 if(imported?.app!=='gaokao-english')throw Error('请选择高考英语导出的学习记录');
 const next=P.normalize(imported.progress,C);
 if(!(await confirmImport()))return;
 localStorage.setItem(P.KEY+'-before-import-'+Date.now(),JSON.stringify(s));
 P.save(next);
 Object.keys(s).forEach(key=>delete s[key]);
 Object.assign(s,next);
 setRoute('home');
 toast('英语学习记录已恢复');
}
async function importProgress(){
 if(importing)return;
 if(!TutorTransport.android){document.querySelector('#import-file').click();return;}
 importing=true;
 try{
  const result=await TutorTransport.chooseProgress();
  if(typeof result.text==='string')await restoreProgress(result.text);
 }catch(error){toast(error.message||'记录文件无法读取');}
 finally{importing=false;}
}
function beginReview(qids,back){
 const ids=[...new Set(qids)].filter(id=>by(id));if(!ids.length)return;
 reviewSession={qids:ids,index:0,back};P.draft(s,ids[0]);save();setRoute('reviewQuestion',{unit:ids[0]});
}
function practicedToday(id,today){
 return s.records.some(record=>record.qid===id&&record.day===today);
}
function openTask(task){
 const today=P.day();
 const pending=task.qids.filter(id=>!practicedToday(id,today));
 if(task.kind==='vocabulary'||task.kind==='grammar'){
  beginReview(pending.length?pending:task.qids,'home');
  return;
 }
 if(!pending.length){openUnit(task.kind,task.unit);return;}
 const lessons=task.kind==='reading'?C.readings:C.listening;
 const lesson=lessons.find(item=>item.id===task.unit);
 setRoute(task.kind,{unit:task.unit,index:lesson.qids.indexOf(pending[0]),dailyTask:{...task,today}});
}
function next(){
 if(route==='reviewQuestion'){
  const session=reviewSession;
  if(session&&session.index+1<session.qids.length){
   const id=session.qids[++session.index];
   P.draft(s,id);save();setRoute('reviewQuestion',{unit:id});
  }else{
   setRoute(session?.back||'mistakes');
   toast('本轮练习已完成；待复测题会保留在错题中心。');
  }
  return;
 }
 const ids=route==='vocabulary'?C.vocabulary.map(w=>w.id):route==='cloze'?C.cloze.qids:({grammar:C.grammar,reading:C.readings,listening:C.listening})[route].find(x=>x.id===unit).qids;
 const pos=route==='vocabulary'?wordIndex:index;
 let nextIndex=pos+1;
 if(dailyTask){
  const pending=ids.map((id,i)=>({id,i})).filter(({id})=>dailyTask.qids.includes(id)&&!practicedToday(id,dailyTask.today));
  nextIndex=(pending.find(({i})=>i>pos)||pending[0])?.i??ids.length;
 }
 if(nextIndex>=ids.length){groupRoute=route;groupUnit=unit;setRoute('summary');return;}
 result=null;
 if(route==='vocabulary'){wordIndex=nextIndex;s.lastWord=wordIndex;wordTab='example';}
 else index=nextIndex;
 save();render({preserve:route==='reading'||route==='listening'});
 screen.querySelector('.question-card')?.scrollIntoView({block:'nearest',behavior:'smooth'});
}
async function action(e){const t=e.target.closest('[data-action]');if(!t||t.disabled)return;e.preventDefault();const a=t.dataset.action;
if(a==='go'){if(t.dataset.route==='vocabulary')wordIndex=s.lastWord;setRoute(t.dataset.route);}
else if(a==='begin'){s.welcomed=true;save();setRoute('home');}
else if(a==='task'){const task=P.plan(s,C).find(x=>x.kind===t.dataset.kind);if(task)openTask(task);}
else if(a==='open-unit')openUnit(t.dataset.kind,t.dataset.unit);
else if(a==='open-word'){wordIndex=Number(t.dataset.index);s.lastWord=wordIndex;save();wordTab='example';setRoute('vocabulary');}
else if(a==='category'){category=t.dataset.value;query='';render();}
else if(a==='map-node'){if(t.dataset.kind==='vocabulary'){category='vocabulary';render();}else openUnit(t.dataset.kind,{reading:'green',listening:'museum',writing:'festival'}[t.dataset.kind]);}
else if(a==='word-tab'){wordTab=t.dataset.value;render({preserve:true});}
else if(a==='word-audio'){wordAudio.src=C.vocabulary[wordIndex].audio;try{await wordAudio.play();}catch(_){toast('发音暂时无法播放，请检查音频是否完整加载。');}}
else if(a==='read-source'){screen.querySelector('.passage-text,.review-context')?.scrollIntoView({block:'start',behavior:'smooth'});}
else if(a==='evidence'){const q=activeQuestion();if(result||!q?.evidence)return;const d=P.draft(s,q.id),n=Number(t.dataset.paragraph),values=d.evidenceSelected||[];if(n>=1&&n<=q.evidence.paragraphs)d.evidenceSelected=values.includes(n)?values.filter(x=>x!==n):[...values,n].sort((a,b)=>a-b);save();render({preserve:true});}
else if(a==='select'){const q=activeQuestion();if(result)return;P.draft(s,q.id).selected=Number(t.dataset.index);save();render({preserve:true});}
else if(a==='submit'){const q=activeQuestion();try{result=P.submit(s,q,P.draft(s,q.id));P.exposure(s,q.id);save();render({preserve:true});screen.querySelector('.answer-detail')?.scrollIntoView({block:'nearest',behavior:'smooth'});}catch(e){toast(e.message);}}
else if(a==='next')next();
else if(a==='previous'){if(route==='vocabulary')wordIndex=Math.max(0,wordIndex-1);else index=Math.max(0,index-1);result=null;render({preserve:true});}
else if(a==='review-filter'){reviewFilter=t.dataset.value;render();}
else if(a==='review-open'){beginReview(P.reviewQueue(s,C,t.dataset.id,reviewFilter),'mistakes');}
else if(a==='range'){range=Number(t.dataset.value);render();}
else if(a==='writing-type'){writingId=t.dataset.id;writingReport=null;showSample=false;render();}
else if(a==='writing-check'){const w=C.writing.find(x=>x.id===writingId),text=s.writing[w.id]||'';if(!P.wordCount(text))return toast('先写下你的想法，再来检查。');writingReport=P.writingReview(text,w);if(!s.writingChecks.some(r=>r.id===w.id&&r.day===P.day()))s.writingChecks.push({id:w.id,at:new Date().toISOString(),day:P.day(),words:writingReport.words});save();render({preserve:true});screen.querySelector('#writing-feedback').scrollIntoView({block:'start',behavior:'smooth'});}
else if(a==='writing-sample'){showSample=!showSample;render({preserve:true});}
else if(a==='tutor'||a==='writing-tutor')openTutor();
else if(a==='model-settings')openTutor(true);
else if(a==='export')await exportData();
else if(a==='import')await importProgress();
else if(a==='replay'){const audio=screen.querySelector('#lesson-audio');audio.currentTime=0;audio.play().catch(()=>toast('音频播放失败，请重新打开本课。'));}
}
screen.addEventListener('toggle',e=>{if(e.target.matches('details.transcript')&&e.target.open){const l=C.listening.find(x=>x.id===unit);if(l){P.exposure(s,l.qids);save();}}},true);
screen.addEventListener('click',action);nav.addEventListener('click',action);
screen.addEventListener('input',e=>{if(e.target.id==='essay'){s.writing[writingId]=e.target.value;writingReport=null;screen.querySelector('#word-count').innerHTML=P.wordCount(e.target.value)+' <small>words</small>';screen.querySelector('#draft-status').textContent='草稿已保存到本机';screen.querySelector('#writing-feedback').innerHTML='';save();}});
screen.addEventListener('change',e=>{if(e.target.id==='audio-speed'){const audio=screen.querySelector('#lesson-audio');audio.playbackRate=Number(e.target.value);}});
screen.addEventListener('submit',e=>{if(e.target.id==='preferences'){e.preventDefault();s.settings.target=Number(e.target.elements.target.value);s.settings.dailyMinutes=Number(e.target.elements.minutes.value);save();toast('学习目标已保存');}else if(e.target.id==='course-search'){e.preventDefault();query=e.target.elements.query.value.trim();render();}});
document.querySelector('#import-file').addEventListener('change',async e=>{
 const file=e.target.files[0];
 if(!file||importing)return;
 importing=true;
 try{
  if(file.size>8*1024*1024)throw Error('记录文件超过 8 MB，请检查是否选对文件');
  await restoreProgress(await file.text());
 }catch(error){toast(error.message||'记录文件无法读取');}
 finally{e.target.value='';importing=false;}
});
window.handleReviewBack=()=>{const dialog=document.querySelector('#import-confirm');if(dialog.open){dialog.close();return true;}if(route==='home'||route==='welcome')return false;if(route==='tutor'){route=tutorReturn;render();}else setRoute(['vocabulary','grammar','reading','listening','writing','cloze'].includes(route)?'map':'home');return true;};
window.addEventListener('pagehide',save);document.addEventListener('visibilitychange',()=>{if(document.hidden){wordAudio.pause();document.querySelectorAll('audio').forEach(a=>a.pause());save();}});
render();if(s.warning)toast(s.warning);
if(TutorTransport.native)TutorTransport.appInfo().then(info=>{installedInfo=info;if(route==='me')render();}).catch(()=>{});
if('serviceWorker'in navigator&&!TutorTransport.native&&location.protocol.startsWith('http'))navigator.serviceWorker.register('sw.js').catch(()=>{});
})();
