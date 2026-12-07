const Tutor = (() => {
  const testSuffix=new URLSearchParams(location.search).get('test')==='1'?'.test':'';
  const storage='chem.tutor.profiles.v1'+testSuffix;
  const personaStorage='chem.tutor.persona.v1'+testSuffix;
  let persona=TutorPersonas.load(personaStorage);
  function load(){
    try { const config=JSON.parse(localStorage.getItem(storage)); if(Array.isArray(config?.profiles))return config }catch{}
    return {profiles:[],active:null};
  }
  let config=load(),chat=[],draft='',context='',contextInfo=null,contextDraft='',back=null,active=null,failed=null,status='',settings=false;
  let cli=false;
  const current=()=>config.profiles.find(p=>p.id===config.active);
  function save(next){localStorage.setItem(storage,JSON.stringify(next));config=next}
  const visiblePersona=()=>active&&failed?failed.persona:persona;
  const avatar=()=>TutorPersonas.avatar(visiblePersona(),'chemistry');
  function visibleContext(screen,title){
    const copy=page.cloneNode(true);
    copy.querySelectorAll('button,canvas,svg,form,input,select,textarea,.tutor-help').forEach(node=>node.remove());
    const detail=copy.textContent.replace(/\s+/g,' ').trim().slice(0,2200);
    return ['当前页面：'+(title||screen),detail].filter(Boolean).join('\n');
  }
  function originFor(screen){
    if(screen==='question'||screen==='answer')return ()=>review(screen==='answer');
    if(screen==='study')return ()=>ChemStudy.restore();
    if(screen==='home')return ()=>home();
    if(screen==='checks')return ()=>ChemChecks.restore();
    if(screen==='list')return ()=>library(origin);
    if(screen==='topics')return ()=>topicsPage();
    if(screen==='topic'){
      const topic=page.querySelector('.mast .eyebrow')?.textContent.match(/\d{2}/)?.[0];
      const active=[...page.querySelectorAll('.teach-unit')].findIndex(unit=>unit.open);
      return ()=>topicPage(topic,active<0?null:active);
    }
    if(screen==='mol')return viewer?()=>openActivity(modelKey):()=>activityCatalog('mol');
    if(screen==='lab'){
      const interactive=page.querySelector('.bench-controls,.bench-actions,[data-sight]');
      if(!interactive)return ()=>activityCatalog('lab');
      if(benchKey==='lab')return ()=>labPage();
      if(benchKey==='titration')return ()=>titrationPage();
      const key=benchKey,values=benchSettings(),reading=page.querySelector('.live-bench figcaption')?.textContent||experiments[key].task;
      const result=page.querySelector('#bench-result')?.innerHTML||'';
      return ()=>{
        openActivity(key);
        const selects=page.querySelectorAll('[data-setting]');
        selects.forEach((select,index)=>select.value=String(values[index]));
        benchScene.update(values,reading,false);
        page.querySelector('#bench-result').innerHTML=result;
      };
    }
    if(screen==='curve')return curveId?()=>curveDetail(curveId):()=>curveList();
    if(screen==='done')return ()=>continueRound();
    return ()=>home();
  }
  function open(){
    if(section!=='tutor'){
      const oldSection=section,title=page.querySelector('h1')?.textContent||page.querySelector('.mast .eyebrow')?.textContent||'';
      const card=queue[index];
      if(oldSection==='checks')ChemChecks.tutor();
      if(['question','answer'].includes(oldSection)&&card)ChemChecks.cardExposure(card.id);
      context=visibleContext(oldSection,title);
      contextInfo=null;
      if(oldSection==='study'){contextInfo=ChemStudy.context();context=contextInfo.text;if(!draft||draft===contextDraft)draft='请结合当前概念和条件，引导我理解这道小练。';contextDraft=draft;}
      if(oldSection==='checks'){contextInfo=ChemChecks.context();if(contextInfo){context=contextInfo.text;if(!draft||draft===contextDraft)draft='请先引导我判断关键条件，不直接给答案。';contextDraft=draft;}}
      if(['question','answer'].includes(oldSection)&&card){
        contextInfo=TutorContext.card(card,oldSection==='answer',context);
        context=contextInfo.text;
        if(!draft||draft===contextDraft)draft=contextInfo.draft;
        contextDraft=contextInfo.draft;
      }
      if(oldSection==='mol'&&viewer)context='分子结构：'+molecules[modelKey].name+'（'+molecules[modelKey].formula+'）\n'+context;
      if(oldSection==='lab'){
        const selections=Array.from(page.querySelectorAll('[data-setting]'),select=>select.parentElement.textContent.trim()+': '+select.selectedOptions[0]?.textContent).filter(x=>!x.endsWith(': undefined'));
        if(benchKey==='lab'&&lab)selections.push('当前操作：'+(lab.phase==='pour'?'定容中':lab.phase==='predict'?'等待判断':'已完成判断')+'，水滴刻度 '+lab.units+'，视线'+['仰视','平视','俯视'][lab.sight]);
        if(benchKey==='titration'&&titration)selections.push('当前操作：滴入 '+(titration.units/100).toFixed(2)+' mL，'+(titration.settled?'已摇匀并观察 30 秒':'尚未完成终点观察')+(titration.stopped?'，已停止滴定':''));
        if(selections.length)context+='\n当前操作：'+selections.join('；');
      }
      back=originFor(oldSection);
      if(!contextInfo){
        contextInfo={title:context.split('\n')[0],question:'',text:context};
        if(draft===contextDraft)draft='';
        contextDraft='';
      }
    }
    settings=false;draw();
  }
  function head(){return '<header class="tutor-head"><span class="tutor-avatar'+(active?' is-thinking':'')+'" aria-hidden="true"><img class="scientist" src="'+avatar()+'" alt="">'+
    (active?'<span class="thinking-dots"><i></i><i></i><i></i></span>':'')+'</span><div><h1>化学助教</h1><p class="tutor-persona-name">'+TutorPersonas.get(visiblePersona()).name+'</p><p role="status">'+esc(active?'助教正在思考…':current()?.name||'连接你的模型')+'</p></div><button data-tutor="settings">模型设置</button></header>'}
  function contextPanel(){
    if(!contextInfo)return '';
    return '<section class="tutor-context" aria-label="本次提问的上下文">'+
      (back?'<button data-tutor="back">‹ 返回练习</button>':'')+
      '<strong>已带入：'+esc(contextInfo.title)+'</strong>'+
      (contextInfo.question?'<p class="tutor-context-question">'+esc(contextInfo.question)+'</p>':'')+
      '<details><summary>查看完整上下文</summary><div class="tutor-context-detail">'+esc(contextInfo.text)+'</div></details></section>';
  }
  const images=typeof TutorImages==='undefined'?null:TutorImages.create({storage,chatProtocol:()=>current()?.protocol,textBusy:()=>Boolean(active),draft:()=>draft,clearDraft:()=>{draft='';},context:()=>[context,chat.filter(m=>m.role==='assistant'&&!m.generatedImage).at(-1)?.content].filter(Boolean).join('\n'),append:m=>chat.push(m),messages:()=>chat,persona:()=>persona,refresh:()=>{if(section==='tutor')draw();},settings:()=>settingsPage()});
  function modelSwitch(){const p=current();return '<div class="tutor-model-switch"><label for="tutor-chat-group">对话模型组<select id="tutor-chat-group">'+(!p?'<option value="">选择或配置对话端点</option>':'')+config.profiles.map(x=>'<option value="'+esc(x.id)+'" '+(x.id===config.active?'selected':'')+'>'+esc(x.name+' · '+x.model+' · '+new URL(x.baseUrl).host)+'</option>').join('')+'</select></label><small class="model-endpoint">'+esc(p?.baseUrl||'在模型设置中添加不同端点的模型组')+'</small></div>';}
  function draw(){
    if(settings)return edit();
    const rows=chat.map((m,messageIndex)=>'<article class="bubble '+m.role+'"><small>'+(m.role==='user'?'我':TutorPersonas.get(m.persona).name)+'</small>'+
      (m.context?'<details class="tutor-message-context"><summary>附带题目：'+esc(m.contextTitle)+'</summary><div class="tutor-context-detail">'+esc(m.context)+'</div></details>':'')+
      '<div class="bubble-content">'+TutorRender.render(m.content)+'</div>'+(images?.message(m,messageIndex)||'')+'</article>').join('');
    show('tutor',head()+TutorPersonas.picker(visiblePersona(),Boolean(active),true)+contextPanel()+
      '<div class="tutor-thread" aria-busy="'+Boolean(active)+'">'+(rows||'<div class="tutor-empty"><h2>'+(contextInfo?.question?'题目已带过来了':'想问哪道题？')+'</h2><p>'+(contextInfo?.question?'可以直接发送，也可以补充你不理解的地方。':'可以问解题思路、分子构型或实验现象。')+'</p></div>')+'</div>'+
      '<p class="tutor-status" role="status">'+esc(active?'':status)+'</p>'+
      (failed&&!active?'<button class="secondary" data-tutor="retry">重试这次提问</button>':'')+
      '<form id="tutor-compose"><div class="tutor-compose-models">'+modelSwitch()+(images?.selector()||'')+'</div><label for="tutor-question">你的问题</label><textarea id="tutor-question" maxlength="8000" rows="3" placeholder="例如，为什么甲烷呈正四面体形？">'+esc(draft)+'</textarea>'+
      (active?'<button type="button" class="primary" data-tutor="stop">停止回答</button>':'<button class="primary">'+(current()?'发送问题':'配置模型')+'</button>')+(images?.controls()||'')+'</form>');
    TutorRender.bind(page.querySelector('.tutor-thread'));
  }
  function edit(id=config.active){
    settings=true;
    const p=config.profiles.find(x=>x.id===id);
    const opt=(value,label,selected,disabled=false)=>'<option value="'+esc(value)+'" '+(selected?'selected ':'')+(disabled?'disabled':'')+'>'+esc(label)+'</option>';
    const profileSelect=config.profiles.map(v=>opt(v.id,v.name,v.id===id)).join('')+opt('','新建配置',!p);
    show('tutor','<button class="back activity-back" data-tutor="chat">‹ 返回对话</button><h1>模型设置</h1>'+TutorPersonas.picker(persona,Boolean(active))+'<form id="tutor-settings">'+
      '<label>模型组<select id="tutor-pick">'+profileSelect+'</select></label>'+
      '<label>配置名称<input name="name" required maxlength="60" value="'+esc(p?.name||'')+'" placeholder="我的化学助教"></label>'+
      '<label>协议<select name="protocol">'+[['responses','Responses'],['chat_completions','Chat Completions'],['codex_cli',cli?'Codex CLI':'Codex CLI（需含 CLI 的手机安装包）']].map(([v,n])=>opt(v,n,v===(p?.protocol||'responses'),v==='codex_cli'&&!cli)).join('')+'</select></label>'+
      '<label>Base URL<input type="url" name="baseUrl" required value="'+esc(p?.baseUrl||'https://api.openai.com/v1')+'"></label>'+
      TutorSettings.fields(p)+
      '<label>推理强度<select name="effort">'+['','low','medium','high','xhigh'].map(v=>opt(v,v||'服务商默认',v===(p?.effort||''))).join('')+'</select></label>'+
      '<label>API 密钥<input type="password" name="key" autocomplete="new-password" placeholder="'+(p?'留空沿用已保存的密钥':'服务商密钥；无密钥本地网关可留空')+'"></label>'+
      '<p class="fine">'+(TutorTransport.native?'密钥保存在本机安全存储中。':'网页版密钥仅在本次打开期间有效，服务商需允许跨域请求。')+'</p>'+
      '<p role="status"></p><button class="primary">保存并使用</button>'+(p?'<button class="secondary" type="button" data-tutor="delete">删除这组配置</button>':'')+'</form>'+(images?.settings()||''));
  }
  async function settingsPage(){
    if(active)return;
    try{cli=await TutorTransport.cliAvailable()}catch{cli=false}
    if(section==='tutor')edit();
  }
  async function submitConfig(form){
    const old=config.profiles.find(p=>p.id===form.querySelector('#tutor-pick').value);
    const fields=new FormData(form),get=k=>String(fields.get(k)||'').trim(),key=get('key');
    const baseUrl=TutorTransport.baseUrl(get('baseUrl'));
    const model=get('manualModel')||get('model');if(!model||!get('name'))throw Error('请填写名称并获取、选择模型');
    const keepKey=!key&&old?.baseUrl===baseUrl&&!old.noAuth,noAuth=!key&&!keepKey&&TutorTransport.localBase(baseUrl);if(!key&&!keepKey&&!noAuth)throw Error('请为这个地址输入密钥');
    const p={id:old?.id||TutorTransport.uid(),keyRef:keepKey?old.keyRef:TutorTransport.uid(),noAuth,baseUrl,name:get('name'),model,protocol:get('protocol'),effort:get('effort')};
    if(p.protocol==='codex_cli'&&!cli)throw Error('此安装包没有可用的 CLI');
    if(key)await TutorTransport.saveKey(p,key);
    try{save({profiles:[...config.profiles.filter(x=>x.id!==p.id),p],active:p.id})}
    catch(e){if(key)await TutorTransport.deleteKey(p);throw e}
    if(old&&old.keyRef!==p.keyRef)await TutorTransport.deleteKey(old);
    if(failed?.profile.id===old?.id)failed=null;
    settings=false;status='';draw();
  }
  async function ask(retry){
    if(active||images?.busy())return;
    const profile=current();
    if(!profile&&!retry)return settingsPage();
    if(!retry){
      const question=draft.trim();if(!question)return;
      if(failed)failed=null;
      chat.push({role:'user',content:question,context,contextTitle:contextInfo?.title||''});draft='';
      failed={messages:chat.slice(-30),context,cache:new Map(),persona,profile:{...profile},imageProfile:images?.snapshot()};
    }
    const turn=failed;if(!turn)return;
    const controller=new AbortController();active=controller;status='助教正在思考…';draw();
    try{
      const answer=await TutorModel.run({...turn.profile,persona:turn.persona},turn.messages,turn.context,turn.cache,controller.signal,Boolean(turn.imageProfile));
      if(answer?.imageRequests){failed=null;await images.fromAssistant(turn.imageProfile,answer.imageRequests,controller.signal);}
      else chat.push({role:'assistant',content:answer,persona:turn.persona});failed=null;status='';
    }catch(e){status=controller.signal.aborted?'已停止回答。':e.message||'请求失败，请检查模型设置。'}
    finally{active=null;if(section==='tutor'&&!settings){draw();page.querySelector('.bubble:last-child')?.scrollIntoView({block:'nearest'})}}
  }
  images?.bind(document);
  TutorSettings.bind(document,()=>config.profiles);
  document.addEventListener('input',e=>{if(e.target.id==='tutor-question')draft=e.target.value});
  document.addEventListener('change',e=>{if(e.target.id==='tutor-chat-group'){try{save({...config,active:e.target.value});status='已切换对话模型组，下次发送使用新端点';}catch(_){status='切换未保存';}draw();return;}if(e.target.id==='tutor-pick')edit(e.target.value)});
  document.addEventListener('submit',async e=>{
    const form=e.target;
    if(form.id==='tutor-compose'){e.preventDefault();return ask(false)}
    if(form.id!=='tutor-settings')return;
    e.preventDefault();const button=form.querySelector('.primary');button.disabled=true;
    try{await submitConfig(form)}catch(error){form.querySelector('[role=status]').textContent=error.message}finally{button.disabled=false}
  });
  document.addEventListener('click',async e=>{
    const target=e.target.closest('[data-tutor]'),action=target?.dataset.tutor;
    if(action==='persona'){
      if(active)return;
      try{
        persona=TutorPersonas.save(personaStorage,target.dataset.persona);
        const picker=target.closest('.tutor-personas');
        picker.outerHTML=TutorPersonas.picker(persona,false,picker.classList.contains('tutor-personas-compact'));
        const name=page.querySelector('.tutor-persona-name');if(name)name.textContent=TutorPersonas.get(persona).name;
        const headAvatar=page.querySelector('.tutor-avatar img');if(headAvatar)headAvatar.src=avatar();
        const tabAvatar=document.querySelector('.tutor-tab-avatar');if(tabAvatar)tabAvatar.src=avatar();
      }catch(_){page.querySelector('.tutor-personas-note').textContent='无法保存人格选择，请检查设备存储后重试。'}
      return;
    }
    if(action==='settings')return settingsPage();
    if(action==='chat'){settings=false;draw()}
    if(action==='back'&&back)return back();
    if(action==='retry')return ask(true);
    if(action==='stop')active?.abort();
    if(action==='delete'){
      const p=config.profiles.find(x=>x.id===document.querySelector('#tutor-pick').value);
      if(!p)return;
      if(failed?.profile.id===p.id)failed=null;
      try{
        await TutorTransport.deleteKey(p);
        const remaining=config.profiles.filter(x=>x.id!==p.id);
        save({profiles:remaining,active:config.active===p.id?remaining[0]?.id||null:config.active});edit();
      }catch(err){page.querySelector('#tutor-settings [role=status]').textContent=err.message}
    }
  });
  return {open,avatar,settingsBack(){if(!settings)return false;settings=false;draw();return true}};
})();
