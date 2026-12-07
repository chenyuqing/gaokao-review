const EnglishTutor = (() => {
  const storage = 'gaokao.english.tutor.profiles.v1';
  const personaStorage = 'gaokao.english.tutor.persona.v1';
  let persona = TutorPersonas.load(personaStorage);
  const page = document.getElementById('screen');
  const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);
  function load() {
    try {
      const value = JSON.parse(localStorage.getItem(storage) || '{}');
      if (Array.isArray(value.profiles)) return value;
    } catch (_) {}
    return {profiles: [], active: null};
  }

  let config = load(), selectedProfile = config.active, draft = '', context = {title: '', text: ''};
  let returnRoute = 'today', active = null, failed = null, status = '', settings = false, cli = false;
  let redraw = () => {}, back = () => {}, exposure = () => {};
  let bound = false;
  const current = () => config.profiles.find(profile => profile.id === config.active);
  const threads = new Map();
  const scope = profile => profile ? JSON.stringify([
    profile.id, profile.baseUrl, profile.protocol, profile.noAuth ? null : profile.keyRef
  ]) : '';
  function thread() {
    const key = scope(current());
    if (!threads.has(key)) threads.set(key, []);
    return threads.get(key);
  }
  const visiblePersona = () => active && failed ? failed.persona : persona;
  function save(value) {
    const previous = scope(current());
    localStorage.setItem(storage, JSON.stringify(value));
    config = value;
    if (scope(current()) !== previous) {
      draft = '';
      failed = null;
      status = '';
    }
  }

  const images = typeof TutorImages === 'undefined' ? null : TutorImages.create({
    storage, chatProtocol: () => current()?.protocol, textBusy: () => Boolean(active),
    draft: () => draft, clearDraft: () => { draft = ''; },
    context: () => {
      const answer = thread().findLast(message => message.role === 'assistant' && !message.generatedImage && !message.imageError);
      const questionIds = [...new Set([...(context.questionIds || []), ...(answer?.questionIds || [])])];
      exposure(questionIds);
      return {text: [context.text, answer?.content].filter(Boolean).join('\n'), questionIds};
    },
    messages: thread, persona: () => persona,
    refresh: reason => { if (reason !== 'generation' || !settings) redraw(); },
    settings: () => showSettings()
  });
  function modelSwitch() {const p=current();return '<div class="tutor-model-switch"><label for="tutor-chat-group">对话模型组<select id="tutor-chat-group" '+(active||images?.busy()?'disabled':'')+'>'+(!p?option('','选择或配置对话端点',true):'')+config.profiles.map(x=>option(x.id,x.name+' · '+x.model+' · '+new URL(x.baseUrl).host,x.id===config.active)).join('')+'</select></label><small class="model-endpoint">'+esc(p?.baseUrl||'在模型设置中添加不同端点的模型组')+'</small></div>';}

  function exposureAttr(ids) {
    return ids?.length ? ' data-tutor-exposure="' + esc(ids.join(' ')) + '"' : '';
  }

  function header() {
    return '<header class="tutor-head"><span class="tutor-avatar' + (active ? ' is-thinking' : '') + '">' +
      '<img class="scientist" src="' + TutorPersonas.avatar(visiblePersona(), 'english') + '" alt="" aria-hidden="true">' +
      (active ? '<span class="thinking-dots" aria-hidden="true"><i></i><i></i><i></i></span>' : '') +
      '</span><div class="tutor-head-copy"><p class="eyebrow">英语学习助手</p><h1>高考英语助教</h1>' +
      '<p class="tutor-persona-name">' + TutorPersonas.get(visiblePersona()).name + '</p>' +
      '<p role="status">' + esc(active ? (images?.busy() ? '正在生成图片…' : '助教正在思考…') : current()?.name || '先配置你的模型') + '</p></div>' +
      '<button type="button" data-tutor="settings">模型设置</button></header>';
  }

  function contextPanel() {
    if (!context.text) return '';
    return '<section class="tutor-context" aria-label="本次提问的上下文">' +
      '<button type="button" data-tutor="back">返回当前页面</button>' +
      '<strong>已带入：' + esc(context.title) + '</strong>' +
      (context.image ? '<p class="fine-print">发送时会附上当前原页图片，需要支持图片的模型。</p><img class="tutor-context-image" src="'+esc(context.image.src)+'" alt="'+esc(context.image.label)+'">' : '') +
      '<details' + exposureAttr(context.questionIds) + '><summary>查看完整上下文</summary><div class="tutor-context-detail">' + TutorRender.render(context.text) + '</div></details></section>';
  }

  function conversation() {
    const rows = thread().map((message, messageIndex) => '<article class="tutor-bubble ' + message.role + '"><small>' +
      (message.role === 'user' ? '我' : TutorPersonas.get(message.persona).name) + '</small>' +
      (message.context ? '<details class="tutor-message-context"' + exposureAttr(message.questionIds) + '><summary>附带页面：' + esc(message.contextTitle) +
        '</summary><div class="tutor-context-detail">' + esc(message.context) + '</div></details>' : '') +
      '<div class="tutor-bubble-content"' + (message.role === 'assistant' && !message.generatedImage ? exposureAttr(message.questionIds) : '') + '>' +
      TutorRender.render(message.content) + '</div>' +
      (message.generatedImage ? '<div' + exposureAttr(message.questionIds) + '>' + images.message(message,messageIndex) + '</div>' : '') + '</article>').join('');
    return '<div class="tutor-thread" aria-busy="' + Boolean(active) + '">' + (rows ||
      '<div class="tutor-empty"><h2>卡住的这一步，一起想。</h2><p>' +
      (context.text ? '当前页面的内容已经带过来了。告诉我哪里没懂，我们从那里开始。' : '从一个概念、一个句子，或一道题开始。') + '</p>' +
      '<div class="tutor-prompts" aria-label="提问建议">' + ['给我一点提示', '解释关键概念', '换一种方法讲'].map(prompt =>
        '<button type="button" data-tutor="prompt" data-prompt="' + esc(prompt) + '">' + esc(prompt) + '</button>').join('') + '</div></div>') +
      '</div><p class="tutor-status" role="status">' + esc(active ? '' : status) + '</p>' +
      (failed && !active ? '<button type="button" class="secondary-button tutor-retry" data-tutor="retry">重试这次提问</button>' : '') +
      '<form id="tutor-compose"><div class="tutor-compose-models">' + modelSwitch() + (images?.selector()||'') + '</div><label for="tutor-question">你的问题</label>' +
      '<textarea id="tutor-question" maxlength="8000" rows="3" placeholder="例如：这句话的主干是什么？">' + esc(draft) + '</textarea>' +
      (active ? '<button type="button" class="primary-button" data-tutor="stop">停止回答</button>' :
        '<button type="submit" class="primary-button">' + (current() ? '发送问题' : '配置模型') + '</button>') + (images?.controls()||'') + '</form>';
  }

  function option(value, label, selected, disabled = false) {
    return '<option value="' + esc(value) + '" ' + (selected ? 'selected ' : '') + (disabled ? 'disabled' : '') + '>' + esc(label) + '</option>';
  }

  function edit(id = selectedProfile) {
    settings = true;
    selectedProfile = id;
    const profile = config.profiles.find(item => item.id === id);
    const profiles = config.profiles.map(item => option(item.id, item.name, item.id === id)).join('') +
      option('', '新建配置', !profile);
    return '<button type="button" class="back-button tutor-settings-back" data-tutor="chat">‹ 返回对话</button>' +
      '<header class="tutor-settings-head"><p class="eyebrow">连接在线模型</p><h1>模型设置</h1></header>' +
      TutorPersonas.picker(persona, Boolean(active)) +
      '<form id="tutor-settings"><label>模型组<select id="tutor-pick">' + profiles + '</select></label>' +
      '<label>配置名称<input name="name" required maxlength="60" value="' + esc(profile?.name || '') + '" placeholder="我的英语助教"></label>' +
      '<label>协议<select name="protocol">' +
      [['responses', 'Responses'], ['chat_completions', 'Chat Completions'],
        ['codex_cli', cli ? 'Codex CLI' : 'Codex CLI（此环境不可用）']]
        .map(([value, label]) => option(value, label, value === (profile?.protocol || 'responses'), value === 'codex_cli' && !cli)).join('') +
      '</select></label><label>Base URL<input type="url" name="baseUrl" required value="' +
      esc(profile?.baseUrl || 'https://api.openai.com/v1') + '"></label>' +
      TutorSettings.fields(profile) +
      '<label>推理强度<select name="effort">' + ['', 'low', 'medium', 'high', 'xhigh']
        .map(value => option(value, value || '服务商默认', value === (profile?.effort || ''))).join('') + '</select></label>' +
      '<label>API 密钥<input type="password" name="key" autocomplete="new-password" placeholder="' +
      (profile ? (TutorTransport.native ? '留空沿用已保存的密钥' : '网页刷新后需重新输入') : '服务商密钥；无密钥本地网关可留空') + '"></label>' +
      '<p class="tutor-settings-note">' + (TutorTransport.native ? '密钥保存在本机安全存储中。' :
        '网页版密钥只在本次打开期间有效，服务商需允许跨域请求。') + '</p>' +
      '<p role="status"></p><button type="submit" class="primary-button">保存并使用</button>' +
      (profile ? '<button type="button" class="secondary-button" data-tutor="delete">删除这组配置</button>' : '') + '</form>' + (images?.settings()||'');
  }

  function view() {
    if (settings) return edit();
    return header() + TutorPersonas.picker(visiblePersona(), Boolean(active), true) + contextPanel() + conversation();
  }

  function recordShown(element) {
    if (element.isConnected && element.dataset.tutorExposure) exposure(element.dataset.tutorExposure.split(' '));
  }
  const replies = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting || entry.intersectionRatio <= 0) continue;
      recordShown(entry.target);
      replies.unobserve(entry.target);
    }
  });
  function observeReplies() {
    replies.disconnect();
    page.querySelectorAll('.tutor-bubble.assistant div[data-tutor-exposure]').forEach(el => replies.observe(el));
  }

  function mount(root, refresh, goBack, onExposure) {
    redraw = refresh;
    back = goBack;
    exposure = onExposure;
    if (bound) return;
    bound = true;
    images?.bind(root);
    TutorSettings.bind(root,()=>config.profiles);
    root.addEventListener('toggle', event => {
      if (event.target.matches('details[data-tutor-exposure]') && event.target.open) recordShown(event.target);
    }, true);
    root.addEventListener('click', event => {
      const detail = event.target.closest('details[data-tutor-exposure] > summary')?.parentElement;
      if (detail && !detail.open) recordShown(detail);
    });
    root.addEventListener('input', event => {
      if (event.target.id === 'tutor-question') draft = event.target.value;
    });
    root.addEventListener('change', event => {
      if (event.target.id === 'tutor-chat-group') {
        if (active || images?.busy()) return;
        try {
          save({...config,active:event.target.value});
          selectedProfile=event.target.value;
          status='已切换对话模型组，每组保留自己的对话';
        } catch (_) { status='切换未保存，请检查存储'; }
        redraw();
        return;
      }
      if (event.target.id === 'tutor-pick') { selectedProfile = event.target.value; redraw(); }
    });
    root.addEventListener('submit', async event => {
      const form = event.target;
      if (form.id === 'tutor-compose') {
        event.preventDefault();
        if (current()) ask(false);
        else showSettings();
        return;
      }
      if (form.id !== 'tutor-settings') return;
      event.preventDefault();
      const button = form.querySelector('[type="submit"]');
      button.disabled = true;
      try { await submitConfig(form); }
      catch (error) { form.querySelector('[role="status"]').textContent = error.message; }
      finally { if (button.isConnected) button.disabled = false; }
    });
    root.addEventListener('click', async event => {
      const target = event.target.closest('[data-tutor]');
      const action = target?.dataset.tutor;
      if (!action) return;
      if (action === 'persona') {
        if (active) return;
        try {
          persona = TutorPersonas.save(personaStorage, target.dataset.persona);
          const picker = target.closest('.tutor-personas');
          picker.outerHTML = TutorPersonas.picker(persona, false, picker.classList.contains('tutor-personas-compact'));
          const name = root.querySelector('.tutor-persona-name');
          if (name) name.textContent = TutorPersonas.get(persona).name;
          const avatar = root.querySelector('.tutor-avatar img');
          if (avatar) avatar.src = TutorPersonas.avatar(persona);
          const tabAvatar = document.querySelector('.tutor-tab-avatar');
          if (tabAvatar) tabAvatar.src = TutorPersonas.avatar(persona, 'english');
        } catch (_) { root.querySelector('.tutor-personas-note').textContent = '无法保存人格选择，请检查设备存储后重试。'; }
        return;
      }
      if (action === 'prompt') {
        draft = target.dataset.prompt;
        const input = root.querySelector('#tutor-question');
        input.value = draft;
        input.focus();
        return;
      }
      if (action === 'settings') return showSettings();
      if (action === 'chat') { settings = false; redraw(); }
      if (action === 'back') back();
      if (action === 'retry') ask(true);
      if (action === 'stop') active?.abort();
      if (action === 'delete') await deleteProfile();
    });
  }

  async function showSettings() {
    if (active) return;
    try { cli = await TutorTransport.cliAvailable(); } catch (_) { cli = false; }
    settings = true;
    redraw();
  }

  async function submitConfig(form) {
    const old = config.profiles.find(profile => profile.id === form.querySelector('#tutor-pick').value);
    const fields = new FormData(form), get = key => String(fields.get(key) || '').trim(), key = get('key');
    const baseUrl = TutorTransport.baseUrl(get('baseUrl'));
    const model=get('manualModel')||get('model');
    if (!model || !get('name')) throw Error('请填写配置名称并获取、选择模型');
    const keepKey=!key&&old?.baseUrl===baseUrl&&!old.noAuth;
    const noAuth=!key&&!keepKey&&TutorTransport.localBase(baseUrl);
    if(!key&&!keepKey&&!noAuth)throw Error('请为这个地址输入密钥');
    const profile = {
      id: old?.id || TutorTransport.uid(), keyRef: keepKey?old.keyRef:TutorTransport.uid(), noAuth,
      baseUrl, name: get('name'), model, protocol: get('protocol'), effort: get('effort')
    };
    if (profile.protocol === 'codex_cli' && !cli) throw Error('此安装包没有可用的 CLI');
    if (key) await TutorTransport.saveKey(profile, key);
    try {
      save({profiles: [...config.profiles.filter(item => item.id !== profile.id), profile], active: profile.id});
    } catch (error) {
      if (key) await TutorTransport.deleteKey(profile);
      throw error;
    }
    if (old && old.keyRef !== profile.keyRef) await TutorTransport.deleteKey(old);
    if (old && scope(old) !== scope(profile)) threads.delete(scope(old));
    selectedProfile = profile.id;
    settings = false;
    status = '';
    redraw();
  }

  async function deleteProfile() {
    const profile = config.profiles.find(item => item.id === document.querySelector('#tutor-pick')?.value);
    if (!profile) return;
    if (failed?.profile.id === profile.id) failed = null;
    try {
      await TutorTransport.deleteKey(profile);
      const remaining = config.profiles.filter(item => item.id !== profile.id);
      save({profiles: remaining, active: config.active === profile.id ? remaining[0]?.id || null : config.active});
      threads.delete(scope(profile));
      selectedProfile = config.active;
      redraw();
    } catch (error) {
      page.querySelector('#tutor-settings [role="status"]').textContent = error.message;
    }
  }

  async function ask(retry) {
    if (active || images?.busy()) return;
    const profile = current();
    if (!profile && !retry) return showSettings();
    if (!retry) {
      const question = draft.trim();
      if (!question) return;
      failed = null;
      const chat = thread();
      chat.push({role: 'user', content: question, context: context.text, contextTitle: context.title,
        questionIds: context.questionIds || [], image:context.image?{...context.image}:null});
      draft = '';
      const messages = chat.slice(-30);
      const questionIds = [...new Set(messages.flatMap(message => message.questionIds || []))];
      failed = {chat, messages, questionIds, context: context.text, persona, profile:{...profile}, imageProfile:images?.snapshot()};
    }
    const turn = failed;
    if (!turn || scope(turn.profile) !== scope(profile)) return;
    exposure(turn.questionIds);
    const controller = new AbortController();
    active = controller;
    status = '助教正在思考…';
    redraw();
    try {
      const answer = await EnglishTutorModel.run({...turn.profile, persona: turn.persona}, turn.messages, turn.context, controller.signal, Boolean(turn.imageProfile));
      if (answer?.imageRequests) {
        failed = null;
        await images.fromAssistant(turn.imageProfile, answer.imageRequests, controller.signal, turn.chat, turn.questionIds);
      } else turn.chat.push({role: 'assistant', content: answer, persona: turn.persona, questionIds: turn.questionIds});
      failed = null;
      status = '';
    } catch (error) {
      status = controller.signal.aborted ? '已停止回答。' : error.message || '请求失败，请检查模型设置。';
    } finally {
      active = null;
      redraw();
      page.querySelector('.tutor-bubble:last-child')?.scrollIntoView({block: 'nearest'});
    }
  }

  function open(nextContext, previousRoute) {
    context = nextContext || {title: '英语复习', text: ''};
    returnRoute = previousRoute || 'today';
    settings = false;
    selectedProfile = config.active;
  }

  return {open, view, mount, observeReplies, showSettings, avatar: () => TutorPersonas.avatar(visiblePersona(), 'english'), returnRoute: () => returnRoute};
})();
