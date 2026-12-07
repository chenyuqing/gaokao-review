/* Independent, offline-first vocabulary app. No account or model credentials. */
(() => {
  'use strict';
  const M = VocabModel, words = window.VOCAB_WORDS, byId = new Map(words.map(w => [w.id, w]));
  const $ = s => document.querySelector(s), esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const iconPaths = { home: '<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1Z"/>', book: '<path d="M12 5v16M3 4c4-1 7 0 9 2 2-2 5-3 9-2v15c-4-1-7 0-9 2-2-2-5-3-9-2Z"/>', review: '<path d="M3 10a9 9 0 1 1 2 8M3 4v6h6M12 7v5l3 2"/>', user: '<circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/>', settings: '<path d="m12 3 3 2 4 1v4l2 3-2 3-1 4h-4l-3 1-3-2-4-1v-4l-1-3 2-3 1-4h4Z"/><circle cx="12" cy="12" r="3"/>', arrow: '<path d="M5 12h14m-6-6 6 6-6 6"/>', back: '<path d="m14 5-7 7 7 7"/>', star: '<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9Z"/>', sound: '<path d="M11 4 5 9H2v6h3l6 5ZM15 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>', headphones: '<path d="M4 14v-2a8 8 0 0 1 16 0v2"/><rect x="3" y="12" width="4" height="8" rx="2"/><rect x="17" y="12" width="4" height="8" rx="2"/>', pen: '<path d="m4 16 12-12 4 4L8 20H4Zm10-10 4 4M4 23h17"/>', spark: '<path d="m13 2-9 12h7l-1 8 10-13h-8Z"/>', check: '<path d="m5 12 4 4L19 6"/>', close: '<path d="m6 6 12 12M6 18 18 6"/>', search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>', download: '<path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/>', upload: '<path d="M12 16V4m-5 5 5-5 5 5M4 16v5h16v-5"/>', leaf: '<path d="M5 19C-1 6 12 4 21 3c-1 9-2 22-16 16ZM5 19 16 8"/>', help: '<path d="M9 8a3 3 0 1 1 4 3c-1 1-1 2-1 3m0 3v1"/><circle cx="12" cy="12" r="10"/>', chevron: '<path d="m9 5 7 7-7 7"/>' };
  const icon = (n, cls = '') => `<svg class="icon ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${iconPaths[n] || iconPaths.book}</svg>`;
  let state = M.fresh(), rawSaved = null, corrupt = false, toastTimer, activeDialogId = null, audioPlaying = false;
  let query = '', filter = 'all', level = 'all', pageSize = 40, offlineState = '正在检查离线资源';
  try { rawSaved = localStorage.getItem(M.KEY); if (rawSaved) state = M.validate(JSON.parse(rawSaved), words); } catch { corrupt = true; }
  const route = () => ['home', 'library', 'review', 'mine', 'session', 'about', 'tutor'].includes(location.hash.slice(1)) ? location.hash.slice(1) : 'home';
  function toast(t) { $('#toast').textContent = t; $('#toast').classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => $('#toast').classList.remove('show'), 3200); }
  function transact(fn) {
    if (corrupt) { toast('原有记录无法读取，请先在“我的”中导出并恢复。'); return false; }
    try {
      const live = localStorage.getItem(M.KEY);
      if (live !== rawSaved) { state = live ? M.validate(JSON.parse(live), words) : M.fresh(); rawSaved = live; render(); toast('另一页面更新了记录，已同步，请重试刚才的操作。'); return false; }
      const draft = structuredClone(state); fn(draft);
      const text = JSON.stringify(draft); localStorage.setItem(M.KEY, text); rawSaved = text; state = draft; return true;
    } catch (e) { toast('记录未能保存，请先导出备份并检查设备存储空间。'); return false; }
  }
  const wordExposureObserver = new IntersectionObserver(entries => {
    if(document.hidden)return;
    const shown=entries.filter(e=>e.isIntersecting&&byId.has(e.target.dataset.exposureId));if(!shown.length)return;
    if(transact(s=>{for(const e of shown)M.expose(s,e.target.dataset.exposureId,e.target.dataset.exposureModes==='spell'?['spell']:['listen','spell']);}))shown.forEach(e=>wordExposureObserver.unobserve(e.target));
  });
  function observeWordExposure(){wordExposureObserver.disconnect();document.querySelectorAll('[data-exposure-id]').forEach(el=>wordExposureObserver.observe(el));}
  const count = fn => words.filter(w => fn(M.get(state, w.id))).length;
  const labelMode = mode => ({ learn: '新词记忆', review: '到期复习', listen: '听音辨义', spell: '拼写练习' })[mode];
  const labelSession = q => labelMode(q.mode)+({due:' · 到期词',starred:' · 生词本',weak:' · 待补强',weakWords:' · 易错词'}[q.scope]||'');
  const statusLabel = r => M.weak(r)?'有待补强':!r.seen?'未学习':M.mastery(r)?'双项已复测':r.stage>=4?'自评记住':'学习中';
  const skillsSummary = r => `<div class="skill-evidence">${[['listen','听辨'],['spell','拼写']].map(([mode,label])=>`<p><strong>${label}</strong> · ${M.skillLabel(r,mode)}${M.skill(r,mode).due!==null?' · 下次 '+fmtDate(M.skill(r,mode).due):''}</p>`).join('')}</div>`;
  const fmtDate = n => new Intl.DateTimeFormat('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }).format(n);
  const sound = (id, variant = 'compact') => {
    const prominent = variant === 'word', large = variant === 'listen';
    const content = prominent
      ? `<span class="pronunciation-symbol">${icon('sound')}</span><span class="pronunciation-copy"><strong>播放发音</strong><small>英式发音 · 点按可重听</small></span>`
      : `${icon('sound')}${large ? '<span>点击听发音</span><small>英式 · 本地音频</small>' : ''}`;
    return `<button type="button" class="${prominent ? 'pronunciation-button' : large ? 'listen-button' : 'icon-button audio-button'}" data-action="play" data-id="${id}" aria-label="播放发音">${content}</button>`;
  };
  function nav() {
    const tabs = [['home','home','今日'],['library','book','词库'],['tutor','','助教'],['review','review','复习'],['mine','user','我的']];
    return `<nav class="bottom-nav" aria-label="主导航">${tabs.map(([r,i,t]) => `<a href="#${r}" class="nav-item ${r==='tutor'?'tutor-nav':''} ${route()===r?'active':''}" ${route()===r?'aria-current="page"':''}>${r==='tutor'?`<img class="tutor-tab-avatar" src="${VocabTutor.avatar()}" alt="当前助教头像">`:icon(i)}<span>${t}</span>${r==='review'&&(M.due(state,words).length||M.practiceDue(state,words,'listen').length||M.practiceDue(state,words,'spell').length)?'<i></i>':''}</a>`).join('')}</nav>`;
  }
  function header() { return `<header class="app-header"><a class="brand" href="#home"><img src="assets/icons/icon-512.png" alt=""><span>高考单词<span class="brand-sub">词汇 · 每天向前一点</span></span></a><a class="icon-button settings-link" href="#mine" aria-label="学习设置">${icon('settings')}</a><div class="desktop-note">ONE WORD AT A TIME</div></header>`; }
  const sectionTitle = (title, extra = '') => `<div class="section-heading"><h2>${title}</h2>${extra}</div>`;
  function empty(title, desc, link = '#library', cta = '去词库看看') { return `<div class="empty"><span class="empty-icon">${icon('leaf')}</span><h3>${title}</h3><p>${desc}</p><a href="${link}" class="text-link">${cta} ${icon('arrow')}</a></div>`; }
  function home() {
    const d = M.today(state), due = M.due(state, words).length, seen = count(r=>r.seen>0), mastered = count(M.mastery), pct = Math.min(100,d.learned/state.settings.goal*100);
    return `<section class="welcome"><div><div class="eyebrow">GUANGDONG · ENGLISH VOCABULARY</div><h1>把单词记住，<br>把英语<span>读懂。</span></h1><p>每天一点积累，让下一次阅读更轻松。</p><div class="book-chip">${icon('book')} 高考标签词库 <strong>${words.length.toLocaleString()}</strong> 词</div></div><div class="hero-art" aria-hidden="true"><span class="art-word one">hello.</span><img src="assets/icons/icon-512.png" alt=""><span class="art-word two">a little, every day</span><span class="art-spark">✳</span></div></section>
    ${M.sessions(state).map(q=>`<button class="resume-banner" data-action="resume" data-mode="${q.mode}" data-scope="${q.scope||'all'}">${icon(q.mode==='listen'?'headphones':q.mode==='spell'?'pen':'review')}<span>${q.index>=q.ids.length?'查看本轮结果：':'继续'}${labelSession(q)}<small>已完成 ${Math.min(q.index+(q.feedback?1:0),q.ids.length)} / ${q.ids.length} 词 · 进度单独保存</small></span>${icon('arrow')}</button>`).join('')}
    <div class="home-grid"><section class="card daily-card"><div class="section-heading"><h2>今日背词计划</h2><a href="#mine" class="quiet-link">调整计划 ${icon('chevron')}</a></div><div class="daily-body"><div class="progress-ring" style="--progress:${pct}%"><div><strong>${d.learned}<small> / ${state.settings.goal}</small></strong><span>今日已学新词</span></div></div><div class="daily-numbers"><div><span class="dot orange"></span><span>还需新学</span><strong>${Math.max(0,state.settings.goal-d.learned)}</strong></div><div><span class="dot blue"></span><span>到期复习</span><strong>${due}</strong></div><div><span class="dot green"></span><span>今日已复习</span><strong>${d.reviewed}</strong></div></div></div><button class="primary wide" data-action="start" data-mode="${d.learned>=state.settings.goal?'review':'learn'}">${icon(d.learned>=state.settings.goal?'review':'spark')}${d.learned>=state.settings.goal?'新词目标已完成 · 去复习':'开始背单词'}${icon('arrow')}</button><p class="card-footnote">先回忆，再揭晓。记不住的词，我们会再次相遇。</p></section>
    <section class="card journey-card"><div class="section-heading"><h2>我的词汇积累</h2><span class="pill blue-pill">真实记录</span></div><div class="journey-number"><strong>${seen.toLocaleString()}</strong><span> / ${words.length.toLocaleString()} 词</span></div><p>已经接触的单词</p><div class="track"><span style="width:${seen/words.length*100}%"></span></div><div class="journey-detail"><span><i class="dot green"></i>双项已复测 <b>${mastered}</b></span><span><i class="dot blue"></i>学习中 <b>${seen-mastered}</b></span></div><a class="quiet-link journey-link" href="#library">翻开我的单词本 ${icon('arrow')}</a></section></div>
    ${sectionTitle('换个方式，再记一遍','<span class="small-muted">每组最多 10 词 · 进度分别保存</span>')}<div class="mode-grid"><button class="mode-card blue-mode" data-action="start" data-mode="listen"><span class="mode-icon">${icon('headphones')}</span><div><h3>听音辨义</h3><p>到期 ${M.practiceDue(state,words,'listen').length} 词 · 听辨单独记录</p></div>${icon('arrow')}</button><button class="mode-card peach-mode" data-action="start" data-mode="spell"><span class="mode-icon">${icon('pen')}</span><div><h3>拼写练习</h3><p>到期 ${M.practiceDue(state,words,'spell').length} 词 · 拼写单独记录</p></div>${icon('arrow')}</button></div>
    <a href="#about" class="source-note">词库范围与来源 ${icon('chevron')}</a>`;
  }
  function library() { return TextbookGuide.render()+`<div class="page-title"><div class="eyebrow">YOUR WORD COLLECTION</div><h1>每一个词，<span>都算数。</span></h1><p>${words.length.toLocaleString()} 个词条 · ${Math.ceil(words.length/50)} 个练习组</p></div><div class="library-toolbar"><label class="search-box">${icon('search')}<input id="word-search" type="search" value="${esc(query)}" placeholder="搜索单词或中文释义" aria-label="搜索单词或中文释义" autocomplete="off"></label><select id="level-filter" aria-label="词汇分级"><option value="all">全部分级</option><option ${level==='基础巩固'?'selected':''}>基础巩固</option><option ${level==='高中进阶'?'selected':''}>高中进阶</option></select></div><div class="filter-tabs" role="group" aria-label="词库筛选">${[['all','全部词汇'],['new','未学习'],['learned','已学习'],['starred','生词本'],['weak','易错词']].map(([v,l])=>`<button data-action="filter" data-value="${v}" class="${filter===v?'selected':''}" aria-pressed="${filter===v}">${l}</button>`).join('')}</div><div id="word-results">${wordResults()}</div>`; }
  function filtered() { const q = query.toLocaleLowerCase().trim(); return words.filter(w => { const r=M.get(state,w.id);return (!q || w.word.toLocaleLowerCase().includes(q) || w.translation.includes(q)) && (level==='all'||w.level===level) && (filter==='all'||filter==='new'&&!r.seen||filter==='learned'&&r.seen||filter==='starred'&&r.starred||filter==='weak'&&M.weak(r)); }); }
  function row(w) { const r=M.get(state,w.id);return `<div class="word-row" data-exposure-id="${w.id}"><button class="word-main" data-action="detail" data-id="${w.id}"><span class="word-row-top"><strong lang="en">${esc(w.word)}</strong><span class="word-state ${M.mastery(r)?'mastered':''}">${statusLabel(r)}</span></span><span class="row-phonetic">${w.phonetic?'['+esc(w.phonetic)+']':w.level} <i>· 练习组 ${String(w.unit).padStart(2,'0')}</i></span><span class="row-meaning">${esc(w.meaning)}</span></button><button class="icon-button star-button ${r.starred?'is-starred':''}" data-action="star" data-id="${w.id}" aria-label="${r.starred?'移出生词本':'加入生词本'} ${esc(w.word)}" aria-pressed="${r.starred}">${icon('star')}</button></div>`; }
  function wordResults() { const list=filtered();return `<div class="result-heading"><span>共 ${list.length.toLocaleString()} 词</span>${['starred','weak'].includes(filter)&&list.length?`<button class="text-link" data-action="start" data-mode="spell" data-scope="${filter==='weak'?'weakWords':filter}">练习${filter==='starred'?'生词本':'易错词'}拼写 ${icon('arrow')}</button>`:'<span>按学习顺序排列</span>'}</div>${list.length?`<div class="word-list card">${list.slice(0,pageSize).map(row).join('')}</div>${list.length>pageSize?`<button class="secondary wide more-button" data-action="more">再看 40 词 <span>${Math.min(pageSize,list.length)} / ${list.length}</span></button>`:''}`:empty('这里还没有单词',query?'试试另一个单词或中文关键词。':filter==='starred'?'轻点单词旁的星星，就能收进生词本。':'学习后，这里会按你的真实记录更新。')}`; }
  function review() {
    const practiceCards=['listen','spell'].map(mode=>{const due=M.practiceDue(state,words,mode),pending=words.filter(w=>M.skill(M.get(state,w.id),mode).pending);return `<section class="card skill-review"><h2>${labelMode(mode)}</h2><p>到期 ${due.length} 词 · 待补强 ${pending.length} 词</p><button class="primary" data-action="start" data-mode="${mode}" data-scope="due" ${due.length?'':'disabled'}>开始到期${mode==='spell'?'拼写':'听辨'}</button>${pending.length?`<button class="text-link" data-action="start" data-mode="${mode}" data-scope="weak">提前订正待补强词</button>`:''}</section>`;}).join('');
    const d=M.due(state,words), weak=words.filter(w=>M.weak(M.get(state,w.id))), future=words.filter(w=>M.get(state,w.id).seen && M.get(state,w.id).due>Date.now()).sort((a,b)=>M.get(state,a.id).due-M.get(state,b.id).due);
    return `<div class="page-title"><div class="eyebrow">MAKE IT STAY</div><h1>再见一次，<span>记牢一点。</span></h1><p>卡片、听辨与拼写分别安排复习。</p></div><div class="mode-grid skill-review-grid">${practiceCards}</div><p class="small-muted">即时订正保留记录；间隔至少24小时独立答对，才清除对应能力的待补强标记。</p><div class="review-overview card"><div><span class="small-muted">现在到期</span><strong>${d.length}<small> 词</small></strong><p>${d.length?'今天和这些单词再见一面。':future.length?'下一次复习：'+fmtDate(M.get(state,future[0].id).due):'背完第一组新词，就会生成复习计划。'}</p></div><button class="primary" data-action="start" data-mode="review" ${d.length?'':'disabled'}>${icon('review')}开始复习</button></div><div class="review-split"><section>${sectionTitle('待复习单词',`<span class="small-muted">每轮最多 50 词</span>`)}${d.length?`<div class="card word-list">${d.slice(0,20).map(row).join('')}</div>${d.length>20?'<p class="small-muted">开始复习后将按到期时间继续。</p>':''}`:empty('暂时没有到期单词','计划会随学习自动更新。现在也可以练练拼写。','#home','回到今日学习')}</section><aside><section class="card reminder-card"><div class="mode-icon">${icon('leaf')}</div><h3>给记忆一点时间</h3><p>没记住 → 10 分钟后<br>有印象 → 1 天后<br>记住了 → 1、3、7、15、30、60 天</p><span class="small-muted">这是固定间隔计划，会根据你的自评前进或回退。</span></section><button class="weak-card" data-action="weak">${icon('pen')}<span>易错词专项<small>${weak.length} 词需要再练习</small></span>${icon('chevron')}</button></aside></div>`;
  }
  function week() { const now=Date.now();return Array.from({length:7},(_,i)=> {const t=M.addDays(now,i-6),key=M.dateKey(t),d=M.today(state,t);return {day:key.slice(5).replace('-','/'),n:d.learned+d.reviewed,p:d.practices};}); }
  function mine() {
    const accuracy=mode=>{const a=state.events.filter(e=>e.kind===mode);return a.length?Math.round(a.filter(e=>e.result===true).length/a.length*100)+'%':'—';};
    const days=week(),max=Math.max(1,...days.map(x=>x.n)),practice=state.events.filter(e=>['listen','spell'].includes(e.kind)),correct=practice.filter(e=>e.result===true).length;
    return `<div class="page-title"><div class="eyebrow">YOUR OWN PACE</div><h1>慢慢来，<span>一直向前。</span></h1><p>你的计划、积累和每一次认真回忆。</p></div>${corrupt?'<div class="error-panel"><h2>已有记录无法读取</h2><p>原文件已保留。请先导出原记录，再选择恢复或重新开始。</p><button class="secondary" data-action="export-raw">导出原记录</button><button class="secondary" data-action="reset-corrupt">重新开始</button></div>':''}<div class="stat-grid"><div class="card"><strong>${count(r=>r.seen>0)}</strong><span>已接触单词</span></div><div class="card"><strong>${count(M.mastery)}</strong><span>听辨与拼写已复测</span></div><div class="card"><strong>${accuracy('listen')}</strong><span>听辨正确率</span></div><div class="card"><strong>${accuracy('spell')}</strong><span>拼写正确率</span></div></div><div class="settings-grid"><section class="card"><div class="section-heading"><h2>最近 7 天</h2><span class="small-muted">新学 + 复习 / 词</span></div><div class="week-chart">${days.map((d,i)=>`<div class="bar-column"><strong>${d.n}</strong><div class="bar-space"><span class="bar ${i===6?'today-bar':''}" style="height:${Math.max(3,d.n/max*100)}%;opacity:${d.n?1:0.3}"></span></div><span>${d.day}</span></div>`).join('')}</div><p class="small-muted chart-note">每天按单词去重统计；听辨和拼写不计入背词数。</p></section><section class="card plan-card"><h2>学习计划</h2><label>每天新学<select id="goal-setting">${[10,20,30,50].map(x=>`<option value="${x}" ${x===state.settings.goal?'selected':''}>${x} 词 / 天</option>`).join('')}</select></label><label>新词顺序<select id="order-setting"><option value="recommended" ${state.settings.order==='recommended'?'selected':''}>推荐起步 + 词典词频</option><option value="alphabet" ${state.settings.order==='alphabet'?'selected':''}>字母顺序 A—Z</option></select></label><label>发音速度<select id="speed-setting">${[[0.8,'慢速'],[1,'标准'],[1.2,'稍快']].map(([v,t])=>`<option value="${v}" ${v===state.settings.speed?'selected':''}>${t}</option>`).join('')}</select></label><p class="small-muted">调整会用于下一轮；进行中的单词组会保留。</p></section></div><section class="card storage-card"><div><h2>学习记录，自己保管</h2><p>记录只保存在当前设备与浏览器，导出后可在另一端导入。</p></div><div class="backup-buttons"><button class="secondary" data-action="export">${icon('download')}导出备份</button><button class="secondary" data-action="import">${icon('upload')}导入记录</button></div></section><section class="card storage-card"><div><h2>词汇助教</h2><p>讲解词义、搭配、近义词与记忆方法。</p></div><button class="secondary" data-action="model-settings">模型与人格设置</button></section><section class="card install-card"><div>${icon('book')}<span><strong>高考单词 <small>0.5.1</small></strong><span id="offline-status">${esc(offlineState)}</span></span></div><button class="text-link" data-action="offline">检查离线状态</button><p>网页可添加到主屏幕。首次打开需完成资源缓存，离线发音也会随包保存。</p></section><a href="#about" class="source-note">词库来源、复习规则与使用说明 ${icon('chevron')}</a>`;
  }
  function forms(w) { const names={p:'过去式',d:'过去分词',i:'现在分词','3':'第三人称单数',s:'复数',r:'比较级',t:'最高级',0:'原形'};const pairs=w.forms.split('/').map(x=>x.split(':')).filter(([k,v])=>names[k]&&v);return pairs.length?`<div class="forms">${pairs.map(([k,v])=>`<span><small>${names[k]}</small> ${esc(v)}</span>`).join('')}</div>`:''; }
  function spellingFields(word, feedback) {
    const chars = [...word], count = chars.filter(c => /[a-z]/i.test(c)).length;
    const disabled = !!feedback, reference = disabled && typeof feedback.answer !== 'string';
    const letters = disabled ? [...(reference ? word : feedback.answer)].filter(c => /[a-z]/i.test(c)) : state.session.letters || [];
    let index = 0;
    const fields = chars.map(c => {
      if (!/[a-z]/i.test(c)) return `<span class="spelling-mark" aria-hidden="true">${esc(c)}</span>`;
      const i = index++;
      return `<input class="spelling-letter" data-spell-index="${i}" aria-label="第 ${i + 1} 个字母，共 ${count} 个" value="${esc(letters[i] || '')}" type="text" inputmode="text" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" maxlength="1" enterkeyhint="${i === count - 1 ? 'done' : 'next'}" ${disabled ? 'disabled' : ''}>`;
    }).join('');
    const nextLabel = state.session.index + 1 === state.session.ids.length ? '查看练习结果' : '下一题';
    const hint = disabled ? `${reference ? '参考拼写' : '你的拼写'} · 本题已完成，请点击${nextLabel}` : `${count} 个字母 · 点按横线输入`;
    return `<div class="spelling-entry"><div class="spelling-slots" role="group" aria-label="${disabled ? '已完成' : '逐字母'}拼写，共 ${count} 个字母">${fields}</div><p id="spell-length"${disabled ? ' class="spelling-complete"' : ''}>${hint}</p></div>`;
  }
  const spellingInputs = () => [...document.querySelectorAll('.spelling-letter')];
  function saveSpellingDraft() { return transact(s => { if(s.session?.mode==='spell'&&!s.session.feedback) s.session.letters=spellingInputs().map(input=>input.value); }); }
  function focusSpelling(input) { if (input && !input.disabled) { input.focus(); input.select(); } }
  function writeSpelling(input, text) {
    const fields = spellingInputs(), start = Number(input.dataset.spellIndex);
    const letters = [...text.normalize('NFKC').replace(/[^a-z]/gi, '')];
    if (!letters.length) { input.value = ''; saveSpellingDraft(); return; }
    letters.slice(0, fields.length - start).forEach((c, i) => { fields[start + i].value = c; });
    if(!saveSpellingDraft())return;
    focusSpelling(fields[Math.min(start + letters.length, fields.length - 1)]);
  }
  function session() {
    const q=state.session;if(!q)return `<div class="session-shell">${empty('还没有开始学习','先选一组新词或练习吧。','#home','开始今日学习')}</div>`;
    if(q.index>=q.ids.length)return `<div class="session-shell"><div class="completion card"><div class="complete-medal">${icon('check')}</div><div class="eyebrow">A LITTLE PROGRESS, EVERY DAY</div><h1>这一组，完成了。</h1><p>${labelSession(q)} · ${q.ids.length} 词</p><div class="completion-stats"><div><strong>${q.ids.length}</strong><span>本轮完成</span></div><div><strong>${q.correct}</strong><span>${['learn','review'].includes(q.mode)?'自评记住':'回答正确'}</span></div></div><p class="small-muted">${['learn','review'].includes(q.mode)?'复习时间已经保存。忘记也没关系，下次再来。':'练习结果已保存，答错的词已进入易错词。'}</p><button class="primary wide" data-action="finish">完成，回到今日 ${icon('arrow')}</button></div></div>`;
    const w=byId.get(q.ids[q.index]),r=M.get(state,w.id),card=['learn','review'].includes(q.mode),fb=q.feedback,show=q.revealed||fb;
    const top=`<div class="session-header"><a href="#home" class="icon-button" aria-label="暂停并返回首页">${icon('back')}</a><strong>${labelSession(q)}</strong><button class="icon-button ${r.starred?'is-starred':''}" data-action="star" data-id="${w.id}" aria-pressed="${r.starred}" aria-label="${r.starred?'移出生词本':'加入生词本'}">${icon('star')}</button></div><div class="session-progress"><div class="track"><span style="width:${q.index/q.ids.length*100}%"></span></div><span>${q.index+1} <i>/ ${q.ids.length}</i></span></div>`;
    let body='';
    if(card)body=`<section class="memory-card card"><div class="card-meta"><span>Unit ${String(w.unit).padStart(2,'0')}</span><span>${esc(w.level)}</span></div><div class="word-front" data-exposure-id="${w.id}" data-exposure-modes="spell"><h1 lang="en">${esc(w.word)}</h1>${w.phonetic?`<div class="phonetic">[${esc(w.phonetic)}]</div>`:''}${sound(w.id,'word')}</div>${show?`<div class="meaning-panel"><span class="eyebrow">词义揭晓</span><p>${esc(w.translation).replace(/\n/g,'<br>')}</p></div>${forms(w)}${r.note?`<div class="personal-note"><small>我的记忆</small><p>${esc(r.note)}</p></div>`:''}`:`<div class="recall-prompt"><span class="recall-dots">• • •</span><p>先想一想，它是什么意思？</p><small>给自己几秒钟，比直接看答案记得更牢。</small></div>`}</section>${fb?`<div class="feedback ${fb.result==='again'?'retry':''}" role="status">${icon(fb.result==='known'?'check':'review')}<div><strong>${{again:'没关系，下次再见一次。',hard:'有印象了，再巩固一下。',known:'记住了，继续向前。'}[fb.result]}</strong><p>下次复习：${fmtDate(fb.due)}</p></div></div><button class="primary wide" data-action="next">${q.index+1===q.ids.length?'查看本轮结果':'下一个单词'} ${icon('arrow')}</button>`:show?`<div class="rating-buttons"><button class="rating again" data-action="grade" data-result="again">${icon('close')}<span>没记住<small>10 分钟后</small></span></button><button class="rating hard" data-action="grade" data-result="hard">${icon('help')}<span>有印象<small>1 天后</small></span></button><button class="rating known" data-action="grade" data-result="known">${icon('check')}<span>记住了<small>${M.INTERVALS[Math.min(6,r.stage+1)]} 天后</small></span></button></div>`:`<button class="primary wide reveal-button" data-action="reveal">揭晓词义 ${icon('arrow')}</button><p class="small-muted session-hint">发音可以随时听，学习进度自动保存。</p>`}`;
    else {
      const isListen=q.mode==='listen';
      body=`<section class="practice-card card"><div class="card-meta"><span>${isListen?'LISTEN & RECALL':'RECALL & SPELL'}</span><span>${isListen?'听音选义':'看义拼词'}</span></div>${isListen?`${sound(w.id,'listen')}<p class="quiz-prompt">听到的单词，是什么意思？</p>`:`<div class="spelling-cue"><span class="small-muted">请写出对应的英文单词</span><h2>${esc(w.meaning)}</h2>${sound(w.id)}<small>需要提示时，可以听发音。</small></div>`}${isListen?`<div class="choices">${M.options(w,words,q.index+q.created%1000).map((x,i)=>`<button class="choice ${fb&&x.id===w.id?'correct-choice':''}" data-action="choice" data-id="${x.id}" ${fb?'disabled':''}><span>${String.fromCharCode(65+i)}</span><p>${esc(x.meaning)}</p>${fb&&x.id===w.id?icon('check'):''}</button>`).join('')}</div>`:`<form id="spell-form">${spellingFields(w.word, fb)}${fb?'':`<button class="primary wide" type="submit">检查拼写 ${icon('check')}</button>`}</form>`}</section>${fb?`<div class="feedback ${fb.result?'':'retry'}" role="status">${icon(fb.result?'check':'review')}<div><strong>${fb.result?'答对了！':'这次没记住，已加入易错词。'}</strong><p><b lang="en">${esc(w.word)}</b> · ${esc(w.meaning)}</p><p>${M.skillLabel(r,q.mode)} · 下次 ${fmtDate(fb.due)}${q.hintUsed?' · 本次有提示':''}</p></div></div><button class="primary wide" data-action="next">${q.index+1===q.ids.length?'查看练习结果':'下一题'} ${icon('arrow')}</button>`:'<p class="small-muted session-hint">听辨与拼写分别安排复习；即时重做不计延迟复测。</p>'}`;
    }
    return `<div class="session-shell">${top}${body}${askWordButton(w.id)}<div class="session-bottom"><a href="#home" class="quiet-link">稍后继续</a><button class="quiet-link" data-action="end-session">结束本轮</button></div></div>`;
  }
  function about() { return `<div class="page-title"><div class="eyebrow">ABOUT THIS WORD BOOK</div><h1>一份可以带走的<span>单词本。</span></h1></div><article class="card prose"><h2>词库范围</h2><p>收录 ECDICT 开源词典中带 <code>gk</code> 标签的 ${words.length.toLocaleString()} 个词条，音标、释义及词形主要来自该词典。该标签表示词典的高考分类，不是广东省官方完整考纲，也不保证覆盖所有教材和考试表达。</p><p>“基础巩固”同时带词典的中考标签；“高中进阶”是其余高考标签词。推荐顺序先安排一组常用学习词，再参考词典 BNC 词频；不是高考真题频次。每 50 词为一个练习组，不对应教材单元。</p><h2>来源与发音</h2><p>词条来自 ECDICT，保留 MIT 许可。常见功能词的简明释义作了人工整理，其余内容保留词典释义，可能包含较少使用的义项。</p><p>发音为 macOS Daniel 英式合成语音，全部随应用保存。合成语音不是词典真人录音，多音词、缩写或专有名词可存在读音差异。</p><p><a href="https://github.com/skywind3000/ECDICT" target="_blank" rel="noopener noreferrer">查看 ECDICT 来源</a> · <button class="text-link" data-action="source" data-kind="license">查看随包许可</button> · <button class="text-link" data-action="source" data-kind="metadata">查看固定版本信息</button></p><h2>学习与复习</h2><p>背词先回忆再揭晓。选择“记住了”时，复习间隔依次为 1、3、7、15、30、60 天；“有印象”退一级并在 1 天后复习；“没记住”回到起点，10 分钟后再复习。没有自动难度预测。</p><p>“自评记住”仅表示卡片阶段；“双项已复测”要求听辨和拼写各通过两次间隔至少24小时的独立复测。拼写错误只能由后续拼写复测清除，听辨正确不会清掉它。提示后正确不计独立复测，历史练习保留但不补造独立性。听音与拼写正确率只反映本应用的实际作答，不换算广东高考分数。广东高考英语科目满分为 150 分。</p><h2>记录与离线</h2><p>记录属于这个独立 App，与“高考英语”综合应用分别保存。网页首次完整缓存后可离线背词、听音和拼写；浏览器清理数据或系统释放存储可能清除记录与缓存，请定期导出备份。</p><p>导入会合并记录，按更新时间保留单词的较新版本，并按日志编号去重；学习计划和当前进行中的学习组沿用本机设置。</p><a class="text-link" href="#home">${icon('back')} 回到今日学习</a></article>`; }
  async function viewSource(kind) {
    const path={license:'licenses/ECDICT-MIT.txt',metadata:'data/source.json'}[kind];if(!path)return;
    try {const response=await fetch(path);if(!response.ok)throw Error();const text=await response.text();
      const d=$('#word-dialog');d.innerHTML='<div class="dialog-header"><strong>词库来源与许可</strong><button class="icon-button" data-action="close-dialog" aria-label="关闭">'+icon('close')+'</button></div><pre class="source-text">'+esc(text)+'</pre>';d.showModal();
    } catch {toast('来源文件暂时无法读取，请重新打开应用。');}
  }
  function askWordButton(id) { return `<button class="word-tutor" data-action="ask-word" data-id="${id}"><img src="${VocabTutor.avatar()}" alt="">请助教讲讲这个词 ${icon('chevron')}</button>`; }
  function askWord(id) {if(state.session&&!state.session.feedback&&['listen','spell'].includes(state.session.mode)&&state.session.ids[state.session.index]===id){if(!transact(s=>M.expose(s,id)))return;}
    const w=byId.get(id); if(!w)return;
    const r=M.get(state,id),q=state.session,active=q&&q.ids[q.index]===id;
    const phase=active?`${labelSession(q)}；${q.feedback?'已提交':q.revealed?'已揭晓释义':'尚未揭晓或提交，先给回忆提示'}`:'词库详情';
    const note=$('#word-dialog').open?$('#word-note')?.value:r.note;
    const context={wordId:w.id,title:w.word+' · '+phase,text:[`单词：${w.word}`,`音标：${w.phonetic}`,`词典释义：${w.translation}`,`词形：${w.forms}`,`当前学习阶段：${phase}`,`记录：${statusLabel(r)}；卡片自评 ${r.seen} 次`,note?'学生记忆笔记：'+note:'', '来源：ECDICT gk 标签，不是官方完整考纲。'].filter(Boolean).join('\n')};
    VocabTutor.open(context,route());
    if($('#word-dialog').open){$('#word-dialog').close();activeDialogId=null;}
    go('tutor');
  }
  function render() { const r=route();$('#app').innerHTML=`<div class="app-shell ${r==='session'?'in-session':''}">${header()}<main id="main" tabindex="-1">${({home,library,review,mine,session,about,tutor:()=>'<section class="tutor-page">'+VocabTutor.view()+'</section>'}[r])()}</main>${r==='session'?'':nav()}<div class="desktop-footer">高考单词 <span>每一个单词，都让你走得更远。</span></div></div>`;observeWordExposure(); }
  async function play(id) { const w=byId.get(id);if(!w)return;if(state.session?.mode==='spell'&&!state.session.feedback&&state.session.ids[state.session.index]===id){if(!transact(s=>M.expose(s,id,['spell'])))return;} const audio=$('#pronunciation');audio.pause();audio.src=`assets/audio/${id}.m4a`;audio.playbackRate=state.settings.speed;
    try { await audio.play(); audioPlaying=true; document.querySelectorAll('[data-action="play"]').forEach(b=>b.classList.add('playing')); } catch { toast('发音暂时无法播放，请完成离线缓存后重试。'); }
  }
  $('#pronunciation').addEventListener('ended',()=> {audioPlaying=false;document.querySelectorAll('.playing').forEach(b=>b.classList.remove('playing'));});
  function go(r) { if(route()===r)render();else location.hash=r; }
  function begin(mode,scope='all') {
    const pending=M.sessions(state).find(q=>M.sessionKey(q.mode,q.scope)===M.sessionKey(mode,scope));
    const ids=pending?.ids||M.queue(state,words,mode,Date.now(),scope);
    if(!ids.length){toast(mode==='review'?'暂时没有到期单词。':mode==='learn'?'今日新词目标已完成，可以复习或调整计划。':'这组还没有可练习的单词。');return;}
    if(transact(s=>M.start(s,words,mode,Date.now(),scope))){$('#pronunciation').pause();go('session');if(pending)toast('已继续'+labelMode(mode)+'，其他练习进度已保留。');}
  }
  function showWord(id) { const w=byId.get(id);if(!w)return;if(!transact(s=>M.expose(s,id)))return; activeDialogId=id;const r=M.get(state,id),d=$('#word-dialog');d.innerHTML=`<div class="dialog-header"><span>${esc(w.level)} · Unit ${w.unit}</span><button class="icon-button" data-action="close-dialog" aria-label="关闭单词详情">${icon('close')}</button></div><div class="detail-word"><h2 lang="en">${esc(w.word)}</h2>${sound(id)}</div><p class="row-phonetic">${w.phonetic?'['+esc(w.phonetic)+']':''}</p><div class="meaning-panel"><p>${esc(w.translation).replace(/\n/g,'<br>')}</p></div>${forms(w)}${skillsSummary(r)}<p class="small-muted">${r.seen?`已复习 ${r.seen} 次 · 下次 ${fmtDate(r.due)}`:'还没有学习记录'}</p><label class="note-label">我的记忆笔记<textarea id="word-note" maxlength="1000" placeholder="写下联想、搭配或自己的例句…">${esc(r.note)}</textarea></label>${askWordButton(w.id)}<div class="dialog-actions"><button class="secondary ${r.starred?'is-starred':''}" data-action="star" data-id="${id}">${icon('star')}${r.starred?'已在生词本':'加入生词本'}</button><button class="primary" data-action="save-note">保存笔记</button></div>`; if(!d.open)d.showModal(); }
  function download(text,name) { if(TutorTransport.native){TutorTransport.shareProgress(text).catch(e=>toast(e.message||'导出未完成'));return;}const blob=new Blob([text],{type:'application/json;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000); }
  document.addEventListener('click',e=> {const b=e.target.closest('[data-action]');if(!b||b.disabled)return;const action=b.dataset.action,id=b.dataset.id;
    if(action==='source')viewSource(b.dataset.kind);
    if(action==='ask-word')askWord(id);
    if(action==='model-settings'){go('tutor');VocabTutor.showSettings();}
    if(action==='start')begin(b.dataset.mode,b.dataset.scope);
    if(action==='resume')begin(b.dataset.mode,b.dataset.scope);
    if(action==='reveal'&&state.session){if(transact(s=>{s.session.revealed=true;M.expose(s,s.session.ids[s.session.index]);}))render();}
    if(action==='grade'){if(transact(s=>M.grade(s,b.dataset.result)))render();}
    if(action==='next'){ $('#pronunciation').pause();if(transact(s=>M.next(s))){render();window.scrollTo(0,0);}}
    if(action==='finish'){if(transact(s=>s.session=null))go('home');}
    if(action==='end-session'&&confirm('结束这一组？已经完成的学习记录会保留，未作答的单词不计入进度。')){if(transact(s=>s.session=null))go('home');}
    if(action==='play')play(id);
    if(action==='choice'&&state.session){const correct=id===state.session.ids[state.session.index];if(transact(s=>M.grade(s,correct)))render();}
    if(action==='star'&&byId.has(id)) { if(transact(s=> {s.records[id]={...M.get(s,id),starred:!M.get(s,id).starred,updated:Date.now()};})){if($('#word-dialog').open){const note=$('#word-note')?.value;showWord(id);if(note!==undefined)$('#word-note').value=note;}else render();} }
    if(action==='detail')showWord(id);
    if(action==='close-dialog'){$('#word-dialog').close();activeDialogId=null;}
    if(action==='save-note'&&activeDialogId){const note=$('#word-note').value;if(transact(s=>s.records[activeDialogId]={...M.get(s,activeDialogId),note,updated:Date.now()})){toast('笔记已保存');$('#word-dialog').close();activeDialogId=null;render();}}
    if(action==='filter'){filter=b.dataset.value;pageSize=40;render();}
    if(action==='more'){pageSize+=40;$('#word-results').innerHTML=wordResults();observeWordExposure();}
    if(action==='weak'){filter='weak';query='';go('library');}
    if(action==='export')download(JSON.stringify(state,null,2),`高考单词-${M.dateKey()}.json`);
    if(action==='export-raw')download(rawSaved||'',`词汇原始记录-${M.dateKey()}.json`);
    if(action==='reset-corrupt'&&confirm('确认已导出原始记录？此操作会用空白记录替换无法读取的本机数据。')){try{localStorage.setItem(M.KEY,JSON.stringify(M.fresh()));rawSaved=localStorage.getItem(M.KEY);state=M.fresh();corrupt=false;render();}catch{toast('无法保存，请检查设备空间。');}}
    if(action==='import')$('#import-file').click();
    if(action==='offline'){checkOffline();navigator.serviceWorker?.getRegistration().then(r=>r?.update()).catch(()=>{});}
  });
  document.addEventListener('input',e=>{if(e.target.id==='word-search'){query=e.target.value;pageSize=40;$('#word-results').innerHTML=wordResults();observeWordExposure();}});
  document.addEventListener('input', e => {
    if (e.target.matches('.spelling-letter') && !e.isComposing) writeSpelling(e.target, e.target.value);
  });
  document.addEventListener('compositionend', e => {
    if (e.target.matches('.spelling-letter')) writeSpelling(e.target, e.target.value);
  });
  document.addEventListener('focusin', e => { if (e.target.matches('.spelling-letter')) e.target.select(); });
  document.addEventListener('click', e => { if (e.target.matches('.spelling-letter')) e.target.select(); });
  document.addEventListener('paste', e => {
    if (!e.target.matches('.spelling-letter') || e.target.disabled) return;
    e.preventDefault(); writeSpelling(e.target, e.clipboardData.getData('text'));
  });
  document.addEventListener('keydown', e => {
    if (!e.target.matches('.spelling-letter') || e.isComposing) return;
    const fields = spellingInputs(), i = Number(e.target.dataset.spellIndex);
    if (e.key === 'Backspace' && !e.target.value && i > 0) {
      e.preventDefault(); fields[i - 1].value = ''; if(saveSpellingDraft())focusSpelling(fields[i - 1]);
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault(); focusSpelling(fields[i + (e.key === 'ArrowLeft' ? -1 : 1)]);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const next = fields.slice(i + 1).find(input => !input.value);
      if (next) focusSpelling(next); else $('#spell-form').requestSubmit();
    }
  });
  document.addEventListener('change',e=>{const id=e.target.id,v=e.target.value;if(id==='level-filter'){level=v;pageSize=40;$('#word-results').innerHTML=wordResults();observeWordExposure();}if(['goal-setting','order-setting','speed-setting'].includes(id)){const key={ 'goal-setting':'goal','order-setting':'order','speed-setting':'speed'}[id];if(transact(s=>s.settings[key]=key==='order'?v:Number(v))){toast('设置已保存');render();}}});
  document.addEventListener('submit', e => {
    if (e.target.id !== 'spell-form') return;
    e.preventDefault();
    const q = state.session; if (!q || q.feedback) return;
    const fields = spellingInputs(), missing = fields.filter(input => !input.value);
    if (missing.length) { toast(`还有 ${missing.length} 个字母未填写。`); focusSpelling(missing[0]); return; }
    if(!saveSpellingDraft())return;
    let i = 0;
    const word = byId.get(q.ids[q.index]).word;
    const answer = [...word].map(c => /[a-z]/i.test(c) ? fields[i++].value : c).join('');
    const correct = M.normalizeAnswer(answer) === M.normalizeAnswer(word);
    if (transact(s => M.grade(s, correct, Date.now(), answer))) render();
  });
  $('#import-file').addEventListener('change',async e=>{const f=e.target.files[0];if(!f)return;try{if(f.size>30*1024*1024)throw Error('文件不能超过 30 MB');const incoming=M.validate(JSON.parse(await f.text()),words);if(!confirm(`导入 ${Object.keys(incoming.records).length} 个单词的记录及 ${incoming.events.length} 条学习日志？会保留本机更新的记录，并沿用本机学习计划。`))return;const merged=M.merge(state,incoming,words);if(corrupt){localStorage.setItem(M.KEY,JSON.stringify(merged));rawSaved=localStorage.getItem(M.KEY);state=merged;corrupt=false;render();toast('记录已恢复');return;}if(transact(s=>Object.assign(s,merged))){render();toast('记录已合并');}}catch(err){toast(err.message||'无法读取这个文件');}finally{e.target.value='';}});
  window.addEventListener('hashchange',()=>{$('#pronunciation').pause();render();window.scrollTo(0,0);});
  window.addEventListener('storage',e=>{if(e.key===M.KEY){try{state=e.newValue?M.validate(JSON.parse(e.newValue),words):M.fresh();rawSaved=e.newValue;render();toast('学习记录已从另一页面同步。');}catch{toast('另一页面的记录无法读取，暂时保留当前内容。');}}});
  window.vocabNativeViewport=({top,bottom})=>{document.documentElement.style.setProperty('--safe-top',top+'px');document.documentElement.style.setProperty('--safe-bottom',bottom+'px');};
  function setOffline(t){offlineState=t;const el=$('#offline-status');if(el)el.textContent=t;}
  async function checkOffline(){
    if(TutorTransport.native||!['http:','https:'].includes(location.protocol)){setOffline('词库与发音已随原生应用保存');return;}
    if(!('serviceWorker'in navigator)){setOffline('此环境不支持网页离线缓存');return;}
    try{const reg=await navigator.serviceWorker.getRegistration();if(!reg?.active){setOffline('离线资源仍在下载，请保持页面打开');return;}setOffline('正在核对词库和全部发音…');const channel=new MessageChannel();channel.port1.onmessage=e=>{setOffline(e.data.complete?'已可离线使用 · 词库与全部发音':`离线缓存尚未完成（${e.data.count}/${e.data.total}）`);};reg.active.postMessage({type:'STATUS'},[channel.port2]);}catch{setOffline('离线状态检查失败，请稍后重试');}
  }
  if(!TutorTransport.native && 'serviceWorker'in navigator && ['http:','https:'].includes(location.protocol)){
    navigator.serviceWorker.register('sw.js').then(reg=>{if(reg.installing)setOffline('正在保存词库与发音，请保持页面打开');navigator.serviceWorker.ready.then(()=>checkOffline());}).catch(()=>setOffline('离线缓存未完成，联网时可继续使用'));
  }else checkOffline();
  document.addEventListener('visibilitychange',()=>{if(document.hidden)return;if(['home','review'].includes(route()))render();else observeWordExposure();});
  window.handleReviewBack=()=>{if($('#word-dialog').open){$('#word-dialog').close();return true;}if(route()!=='home'){go(route()==='tutor'?VocabTutor.returnRoute():'home');return true;}return false;};
  window.addEventListener('pagehide',()=>$('#pronunciation').pause());
  VocabTutor.mount($('#app'),()=>{if(route()==='tutor')render();},()=>go(VocabTutor.returnRoute()));
  render();
})();
