(function(root){
  'use strict';
  const V=root.MathVisual;
  function create({state,head,btn,formula,esc,save,go,announce,refresh,openTutor,openMethod,taskRunner}){
    const s=state.visual;
    let renderer=null,host=null,cameraView=null,resetCamera=false,task=null,serial=0,error='',request='';
    const current=()=>s.drafts[s.selected];
    const template=()=>V.templates[s.selected];
    const data=()=>V.compute(current().spec);
    let exposedAt=0;
    const exposure=()=>{const now=Date.now();if(now-exposedAt>=60000){root.MathLearning.exposure(state.learning,'angle',now);exposedAt=now;save();}};
    function explanation(){
      const d=current(),t=template(),g=data();
      if(d.step===0)return `<p class="eyebrow">01 / 先预测 · 暂不看辅助线</p><h2>${esc(t.question)}</h2><div class="visual-predictions">${t.options.map((option,i)=>btn('visual-predict',option,d.prediction===i?'visual-choice selected':'visual-choice',`data-index="${i}" aria-pressed="${d.prediction===i}"`)).join('')}</div><div class="visual-step-actions">${btn('visual-next','验证我的判断','primary-button',d.prediction===null?'disabled':'')}${btn('visual-next','先看讲解','text-button')}</div>`;
      const step=g.steps[d.step-1];
      return `<p class="eyebrow">0${d.step+1} / ${d.step===3?'算出结果，再改变条件':'逐步找角'}</p><h2>${esc(step[0])}</h2>${d.step===1?`<p class="visual-feedback">${d.prediction===null?'这次先跟着看方法。':d.prediction===t.answer?'预测正确。接着说明为什么这组线能表示所求角。':'这次预测还差一步。看看下面的作法如何满足定义。'}</p>`:''}<p>${esc(step[1])}</p>${d.step===3?formula(g.tex,'图形对应的角度计算'):''}<div class="visual-step-actions">${btn('visual-prev','上一步','secondary-button')}${d.step<3?btn('visual-next',d.step===1?'画出辅助线':'看计算与规律','primary-button'):btn('visual-practice','独立检验与变式','primary-button')}</div>${d.step===3?'<p class="fine-print">先预测参数变大时角怎样变化，再拖动图下的滑杆验证。刚看过讲解的作答会标为有提示，间隔后再独立复测。</p>':''}`;
    }
    function parameters(d,t){return `<section class="visual-parameters"><h2>改变条件，规律还成立吗？</h2><p class="muted">${s.selected==='skew'?'先想：只改变间距，所成角会变吗？':s.selected==='dihedral'?'先想：从 85° 展开到 95°，答案能否仍是锐角？':'先想：底边固定时，顶点升高，线面角怎样变？'}</p>${Object.entries(t.parameters).map(([key,r])=>`<label class="visual-slider" for="visual-${key}"><span>${esc(r.label)} <output id="visual-output-${key}" for="visual-${key}">${d.spec.parameters[key]}</output></span><input type="range" id="visual-${key}" data-visual-param="${key}" min="${r.min}" max="${r.max}" step="${r.step}" value="${d.spec.parameters[key]}"></label>`).join('')}</section>`;}
    function page(){
      const d=current(),t=template(),g=data();
      return head('旋转观察 · 找辅助线 · 验证规律','几何实验室','go-today')+
        `<div class="visual-template-tabs" aria-label="选择几何场景">${Object.entries(V.templates).map(([id,t])=>btn('visual-template',t.title,s.selected===id?'selected':'',`data-id="${id}" aria-pressed="${s.selected===id}"`)).join('')}</div>`+
        `<section class="visual-stage"><p class="eyebrow">${esc(t.subtitle)}</p><p class="visual-problem" id="visual-problem">${esc(g.description)}</p><div class="visual-viewport" id="visual-viewport"></div><p class="visual-gesture" id="visual-gesture">单指拖动旋转 · 双指缩放 · 方向键也可旋转</p><div class="visual-camera" aria-label="模型视角">${btn('visual-front','正视辅助面','secondary-button')}${btn('visual-reset-camera','复位视角','secondary-button')}${btn('visual-left','向左转','text-button')}${btn('visual-right','向右转','text-button')}</div><div class="visual-legend"><span class="visual-target">所求角 / 目标线</span><span class="visual-projection">投影 / 平移线</span><span class="visual-height">垂线 / 另一射线</span></div>${parameters(d,t)}</section>`+
        `<section class="visual-lesson"><div id="visual-lesson" aria-live="polite">${explanation()}</div><div class="visual-step-actions">${btn('visual-save','保存这个场景','secondary-button')}${btn('visual-restart','隐藏辅助线，重新预测','text-button')}</div></section>`+
        `<section class="visual-generate"><h2>请助教调整一个变式</h2><p class="muted">使用当前模型调整所选模板的参数；图形、角度和推导在本机计算。暂不支持任意题目自动作图。</p><label for="visual-request">想怎样变化？</label><textarea id="visual-request" maxlength="600" rows="2" placeholder="${s.selected==='line-plane'?'例如：给我一个更扁的正四棱锥':s.selected==='dihedral'?'例如：给我一个接近直角的钝二面角':'例如：方向夹角取钝角，增大间距'}">${esc(request)}</textarea><div class="visual-step-actions">${task?btn('visual-cancel','停止生成','secondary-button'):btn('visual-generate','助教生成变式','primary-button')}${btn('visual-ask','带着这个图问助教','secondary-button')}</div>${task?'<p role="status">正在生成参数，离开此页会停止；内置场景可以继续操作。</p>':''}${error?`<p class="visual-error" role="alert">${esc(error)}</p>${btn('visual-settings','模型设置','text-button')}`:''}</section>`+
        `<section class="visual-saved"><h2>已保存的场景</h2>${s.saved.length?s.saved.map((entry,i)=>`<div class="visual-saved-row">${btn('visual-load',summary(entry.spec),'text-button',`data-index="${i}"`)}${btn('visual-delete','移除','text-button',`data-index="${i}" aria-label="移除${esc(summary(entry.spec))}"`)}</div>`).join(''):'<p class="muted">保存后可离线重看，最多保留 12 个。内置三个模板始终可离线使用。</p>'}</section>`;
    }
    function summary(spec){return V.templates[spec.templateId].title+' · '+Object.entries(spec.parameters).map(([key,v])=>V.templates[spec.templateId].parameters[key].label+' '+v).join('，');}
    // Deterministic projected diagrams remain usable when WebGL2 is unavailable.
    function svg(g,step,front=false){
      const {unit,cross,dot,sub,add,scale}=V.vector,n=unit(front?g.front:[1,.8,1.2]),up=Math.abs(n[1])>.99?[0,0,-1]:[0,1,0],right=unit(cross(up,n)),vertical=cross(n,right);
      const id=g.spec.templateId,isolated=front&&step>=2,keys=isolated?(id==='line-plane'?['A','S','O']:id==='dihedral'?['O','E','F']:['A','B','O','C′','D′']):Object.keys(g.points);
      const project=p=>[dot(p,right),-dot(p,vertical)],all=keys.map(k=>project(g.points[k])),xs=all.map(p=>p[0]),ys=all.map(p=>p[1]),minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys),k=Math.min(250/Math.max(1,maxX-minX),230/Math.max(1,maxY-minY));
      const at=p=>{const q=project(p);return [160+(q[0]-(minX+maxX)/2)*k,140+(q[1]-(minY+maxY)/2)*k];};
      const pt=p=>at(p).join(','),line=(a,b,color='#7286a2',width=1.6)=>`<line x1="${at(a)[0]}" y1="${at(a)[1]}" x2="${at(b)[0]}" y2="${at(b)[1]}" stroke="${color}" stroke-width="${width}"/>`;
      const colors={target:'#b35b46',projection:'#267c70',height:'#566fba',guide:'#b2bdce'};
      let body=(isolated?[]:g.faces).map(f=>`<polygon points="${f.map(n=>pt(g.points[n])).join(' ')}" fill="#839fb5" fill-opacity=".10"/>`).join('')+(isolated?(id==='skew'?[['A','B']]:[]):g.edges).map(([a,b])=>line(g.points[a],g.points[b])).join('');
      body+=g.aux.filter(a=>step>=a.at&&(!isolated||(a.role!=='guide'&&!(id==='dihedral'&&a.role==='target')))).map(a=>line(g.points[a.from],g.points[a.to],colors[a.role],2.8)).join('');
      const names=isolated?keys:id==='line-plane'?['A','B','C','D','S',...(step>=1?['O']:[])]:id==='dihedral'?['A','B',...(step>=1?['O']:[]),...(step>=2?['E','F']:[])]:['A','B','C','D',...(step>=2?['O','C′','D′']:[])];
      body+=names.map(name=>`<text x="${at(g.points[name])[0]+5}" y="${at(g.points[name])[1]-7}" fill="#344760">${name}</text>`).join('');
      if(step>=2){const u=unit(g.rays[0]),v=unit(g.rays[1]),theta=g.angle*Math.PI/180,w=unit(sub(v,scale(u,Math.cos(theta)))),arc=Array.from({length:33},(_,i)=>add(g.origin,scale(add(scale(u,Math.cos(theta*i/32)),scale(w,Math.sin(theta*i/32))),.55)));
        body+=`<polyline points="${arc.map(pt).join(' ')}" fill="none" stroke="#b35b46" stroke-width="2"/>`;
      }
      return `<svg viewBox="0 0 320 280" role="img" aria-label="${esc(template().title)}第${step+1}步示意图"><rect width="320" height="280" fill="#f2f6fb"/>${body}</svg>`;
    }
    let fallbackFront=false;
    function fallback(reason){
      if(!host)return;
      const old=renderer;renderer=null;old?.dispose();host.dataset.renderer='svg';host.innerHTML=svg(data(),current().step,fallbackFront);
      const note=document.getElementById('visual-gesture');if(note)note.textContent=reason+' 图为投影示意，不按屏幕量角；可切换正视图。';
      document.querySelectorAll('[data-action="visual-left"],[data-action="visual-right"]').forEach(b=>b.disabled=true);
    }
    function mount(){
      host=document.getElementById('visual-viewport');if(!host)return;
      if(current().step>0)exposure();
      try{renderer=root.Science3D.mount(host,data(),current().step,{view:resetCamera?null:cameraView,onFailure:fallback});}
      catch(_){fallback('当前设备使用分步示意图。');}
      resetCamera=false;
    }
    function unmount(){if(renderer){cameraView=renderer.view();renderer.dispose();renderer=null;}host=null;}
    function cancel(){serial++;if(task){clearTimeout(task.timer);task.controller.abort();task=null;}}
    function update(){
      save();const d=current(),g=data();
      const lesson=document.getElementById('visual-lesson');if(lesson)lesson.innerHTML=explanation();
      const problem=document.getElementById('visual-problem');if(problem)problem.textContent=g.description;
      renderer?.update(g,d.step);if(host&&!renderer)host.innerHTML=svg(g,d.step,fallbackFront);
    }
    function changeScene(spec){cancel();s.selected=spec.templateId;s.drafts[s.selected]=V.draft(spec);resetCamera=true;fallbackFront=false;error='';save();refresh();}
    async function generate(){
      if(task)return;
      let runner;try{runner=taskRunner('visual');}catch(e){error=e.message;refresh();return;}
      const id=s.selected,token=++serial,controller=new AbortController();error='';
      const timer=setTimeout(()=>{if(token!==serial)return;controller.abort();serial++;task=null;error='这次生成超时了，可重试；内置场景仍可使用。';refresh();},60000);
      task={controller,timer};refresh();
      try{
        const text=await runner.run(V.prompt(id,request),controller.signal);
        if(token!==serial||controller.signal.aborted)return;
        const spec=V.parse(text);if(spec.templateId!==id)throw Error('助教返回了不同模板，请重试。');
        clearTimeout(timer);task=null;changeScene(spec);announce('新变式已生成，先做一次预测。');
      }catch(e){if(token===serial){clearTimeout(timer);task=null;error=e.message==='场景类型不受支持，请选择下方三个模板之一。'?'这个要求无法用当前模板准确表达，请调整要求或换一个模板。':e.message;refresh();}}
    }
    function action(t){
      const a=t.dataset.action;if(!a.startsWith('visual-'))return false;
      const d=current();
      if(a==='visual-template'&&V.templates[t.dataset.id]){cancel();s.selected=t.dataset.id;resetCamera=true;fallbackFront=false;error='';save();refresh();}
      else if(a==='visual-predict'&&d.step===0){d.prediction=Number(t.dataset.index);update();}
      else if(a==='visual-next'){if(d.step===0)exposure();d.step=Math.min(3,d.step+1);update();if(d.step<3)host?.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});}
      else if(a==='visual-prev'){d.step=Math.max(0,d.step-1);update();}
      else if(a==='visual-front'||a==='visual-reset-camera'){fallbackFront=a==='visual-front';if(renderer)renderer.preset(fallbackFront?'front':'reset');else if(host)host.innerHTML=svg(data(),d.step,fallbackFront);}
      else if(a==='visual-left'||a==='visual-right')renderer?.turn(a==='visual-left'?.25:-.25);
      else if(a==='visual-restart'){d.step=0;d.prediction=null;update();document.getElementById('visual-lesson')?.scrollIntoView({block:'center'});}
      else if(a==='visual-save'){const key=JSON.stringify(d.spec);s.saved=s.saved.filter(x=>JSON.stringify(x.spec)!==key);s.saved.push({spec:V.validate(d.spec)});s.saved=s.saved.slice(-12);save();refresh();announce('场景已保存在本机。');}
      else if(a==='visual-load'&&s.saved[Number(t.dataset.index)])changeScene(s.saved[Number(t.dataset.index)].spec);
      else if(a==='visual-delete'){s.saved.splice(Number(t.dataset.index),1);save();refresh();}
      else if(a==='visual-practice'){exposure();openMethod('angle','transfer');}
      else if(a==='visual-ask'||a==='visual-settings'){exposure();openTutor(a==='visual-settings');}
      else if(a==='visual-generate')generate();
      else if(a==='visual-cancel'){cancel();error='已停止生成，当前场景已保留。';refresh();}
      return true;
    }
    function input(t){
      if(t.id==='visual-request'){request=t.value.slice(0,600);return;}
      const key=t.dataset.visualParam;if(!key)return;
      const hadTask=Boolean(task);cancel();
      try{const d=current();d.spec=V.validate({...d.spec,parameters:{...d.spec.parameters,[key]:Number(t.value)}});const output=document.getElementById('visual-output-'+key);if(output)output.textContent=t.value;update();if(hadTask){error='参数已修改，已停止旧变式生成。';refresh();}}
      catch(e){announce(e.message);}
    }
    function context(){const d=current(),g=data(),t=template();return {title:'几何实验室 · '+t.title,text:[g.description,'参数：'+JSON.stringify(d.spec.parameters),'学生预测：'+(d.prediction===null?'未选择':t.options[d.prediction]),'已看到第 '+(d.step+1)+' 步：'+(d.step===0?'尚未展示辅助线；先引导找角，不直接报答案。':g.steps.slice(0,d.step).map(x=>x.join('：')).join('\n')),d.step===3?'本机计算：'+g.tex:'','只围绕这个有约束的模板讨论，不声称已完成任意题目建模。'].filter(Boolean).join('\n')};}
    return {page,mount,unmount,cancel,action,input,context,exposure};
  }
  root.MathVisualUI={create};
})(globalThis);
