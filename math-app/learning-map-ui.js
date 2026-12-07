/* Reviewed learning maps, accessible node navigation and source-linked examples. */
(function(root){
'use strict';
const M=root.MathLearningMaps,C=root.MathLearningContent,L=root.MathLearning;
function create({state,head,btn,formula,esc,go,save,announce,openMethod}){
 const s=state.learning.atlas;
 let expanded=false,cleanup=null,viewport=null,image=null,capture=null;
 const map=()=>M.byMap[s.mapId],example=()=>M.byExample[s.exampleId];
 const pos=()=>s.positions[s.mapId]??(s.positions[s.mapId]={zoom:1,x:0,y:0});
 const act=(name,label,attrs='',cls='secondary-button')=>btn('atlas-'+name,label,cls,attrs);
 const activeNodes=()=>example()&&s.revealed?example().steps[s.step].nodeIds:[];
 function surface(m){const p=pos(),active=activeNodes();return `<section class="atlas-canvas${expanded?' is-expanded':''}" aria-label="${esc(m.title)}学习图">
  <div class="atlas-tools"><span>${Math.round(p.zoom*100)}%</span><div>${act('zoom','缩小','data-delta="-0.5" '+(p.zoom<=1?'disabled':''),'atlas-tool')}${act('zoom','放大','data-delta="0.5" '+(p.zoom>=5?'disabled':''),'atlas-tool')}${act('fit','适合屏幕','','atlas-tool')}${act('expand',expanded?'收起大图':'展开大图','','atlas-tool')}</div></div>
  <div class="atlas-viewport" tabindex="0" role="region" aria-label="可放大并滚动的学习图"><div class="atlas-stage" style="width:${p.zoom*100}%">
   <img class="atlas-image" src="${m.file}" width="${m.width}" height="${m.height}" alt="${esc(m.title)}。字母是建议阅读顺序，箭头表示数学关系；可使用下方节点列表。" decoding="async">
   <div class="atlas-hotspots">${m.nodes.map(n=>{const [x1,y1,x2,y2]=n.bounds;return `<button type="button" class="atlas-hotspot${n.id===s.nodeId?' selected':''}${active.includes(n.id)?' step-linked':''}" data-action="atlas-node" data-id="${n.id}" aria-label="${n.letter} ${esc(n.title)}" aria-pressed="${n.id===s.nodeId}" style="left:${x1/m.width*100}%;top:${y1/m.height*100}%;width:${(x2-x1)/m.width*100}%;height:${(y2-y1)/m.height*100}%"><span class="sr-only">${n.letter} ${esc(n.title)}</span></button>`;}).join('')}</div>
  </div></div><p class="atlas-load" role="status">正在载入学习图…</p><p class="atlas-error" hidden>学习图未能载入。${act('retry','重新加载','','text-button')}</p>
  <p class="atlas-caption">A—${m.nodes.at(-1).letter} 为建议阅读顺序 · 箭头表示数学关系${expanded?'':' · 放大后可拖动查看'}</p></section>`;}
 function methodCard(id){const n=C.byId[id],r=L.status(state.learning,id);return `<article class="atlas-method"><div><h4>${esc(n.title)}</h4><span class="learning-status ${r.lastCorrect===false?'needs-work':''}">${esc(r.label)}</span></div><div class="atlas-method-actions">${act('method','先检验',`data-id="${id}" data-tab="check"`,'small-button')}${act('method','看方法',`data-id="${id}" data-tab="method"`,'text-button')}</div></article>`;}
 function exampleCard(e){const n=M.byNode[s.nodeId],steps=e.steps.flatMap((x,i)=>x.nodeIds.includes(n?.id)?[i+1]:[]);return `<button type="button" class="atlas-example-link" data-action="atlas-example" data-id="${e.id}"><span><small>原创完整推理${steps.length?' · 第 '+steps.join('、')+' 步用到这里':' · 相关知识'}</small><strong>${esc(e.title)}</strong></span><span aria-hidden="true">›</span></button>`;}
 function panel(){const n=M.byNode[s.nodeId];if(!n)return `<section class="atlas-node-panel"><h2>从一个字母开始</h2><p>点图上的知识点，或从下方列表选择，查看${s.mapId==='00'?'相关专题':'方法和例题'}。</p></section>`;
  const examples=M.nodeExamples[n.id],knowledge=root.MathKnowledge.byId[n.conceptId];return `<section class="atlas-node-panel" id="atlas-node-panel" aria-label="当前知识点"><div class="atlas-node-heading"><span>${n.letter}</span><h2>${esc(n.title)}</h2>${act('locate','在图中定位','','text-button')}</div>${knowledge?`<p>${esc(knowledge.definition)}</p><div class="knowledge-map-entry">${btn('knowledge-open','学习这个知识点','primary-button full-button',`data-id="${n.conceptId}" data-origin="atlas"`)}<p class="fine-print">概念、公式条件、对应例题、小练和知识联系</p></div>`:''}${n.note?`<p class="atlas-note">${esc(n.note)}</p>`:''}
  ${n.targetMaps.length?`<div class="atlas-topic-links">${n.targetMaps.map(id=>act('map',M.byMap[id].title,`data-id="${id}"`,'atlas-topic-link')).join('')}</div>`:`${examples.length?`<h3>再看专题推理中怎么用</h3><div class="atlas-examples">${examples.map(exampleCard).join('')}</div>`:''}${n.methodIds.length?`<h3>相关方法与练习</h3>${n.methodIds.map(methodCard).join('')}`:''}`}</section>`;}
 function mapPage(tabs){const m=map(),index=M.maps.indexOf(m);return head('跨章节联系 · 例题中的用途','数学学习图','go-today')+tabs+
  `<div class="atlas-intro"><span>12 张图 · 11 道完整推理</span><p>先看联系，再用一道题把方法连起来。</p></div><label class="learning-select atlas-select">选择学习图<select id="atlas-map-select">${M.maps.map(x=>`<option value="${x.id}" ${x.id===m.id?'selected':''}>${x.id.toUpperCase()} · ${esc(x.title)}</option>`).join('')}</select></label>
  ${example()?`<div class="atlas-trail"><p>正在对照：${esc(example().title)}${s.revealed?' · 第 '+(s.step+1)+' 步':''}</p>${act('resume-example','返回例题推理','','text-button')}</div>`:''}
  ${surface(m)}<div class="atlas-map-pager">${act('map','上一张',`data-id="${M.maps[Math.max(0,index-1)].id}" ${index===0?'disabled':''}`,'text-button')}<span>${index+1} / ${M.maps.length}</span>${act('map','下一张',`data-id="${M.maps[Math.min(M.maps.length-1,index+1)].id}" ${index===M.maps.length-1?'disabled':''}`,'text-button')}</div>
  <nav class="atlas-node-list" aria-label="按字母选择知识点">${m.nodes.map(n=>`<button type="button" data-action="atlas-node" data-id="${n.id}" class="${n.id===s.nodeId?'selected':''}" aria-pressed="${n.id===s.nodeId}"><span>${n.letter}</span><strong>${esc(n.title)}</strong></button>`).join('')}</nav>${panel()}<p class="fine-print section-note">字母不规定解题步骤。浏览学习图不会计为掌握，相关方法按各自的检验与复测记录显示状态。</p>`;}
 function nodeLink(id){const n=M.byNode[id];return act('step-node',`${n.mapId.toUpperCase()} · ${n.letter} ${n.title}`,`data-id="${id}"`,'atlas-step-node');}
 function examplePage(){const e=example(),n=C.byId[e.ownerId],w=n.worked;
  return head('原创例题 · 按步骤联系知识',w.title,'atlas-close-example')+`<section class="atlas-problem"><p>${esc(e.intro)}</p>${formula(w.prompt,'例题题干')}<p class="atlas-think">先自己想一想：关键条件是什么，要用哪个方法？</p></section>
  <section class="atlas-derivation" aria-label="逐步推理">${w.steps.slice(0,s.revealed).map(([title,why,tex],i)=>`<article class="atlas-step ${i===s.step?'current':''}" id="atlas-step-${i}"><div class="atlas-step-title"><span>${i+1}</span><h2>${esc(title)}</h2></div><p>${esc(why)}</p>${formula(tex,'第'+(i+1)+'步推导')}<div class="atlas-step-links"><p>这一步用到了</p>${e.steps[i].nodeIds.map(id=>nodeLinkForStep(id,i)).join('')}</div></article>`).join('')}
  ${s.revealed<w.steps.length?act('reveal',s.revealed?'继续第 '+(s.revealed+1)+' 步':'展开第一步','','primary-button full-button'):`<div class="atlas-finish"><h2>换个条件，还能用出来吗？</h2><p>看过推理后练习会标记为有提示，之后再独立复测。</p>${act('method','做一道配套变式',`data-id="${e.ownerId}" data-tab="transfer" data-check-id="${e.practiceCheckId}"`,'primary-button full-button')}</div>`}</section>
  <div class="learning-actions">${act('method','查看完整方法',`data-id="${e.ownerId}" data-tab="method"`)}${act('close-example','回到学习图','','text-button')}</div>`;
 }
 function nodeLinkForStep(id,i){return nodeLink(id).replace('data-id=',`data-step="${i}" data-id=`);}
 function page(tabs){return s.screen==='example'&&example()?examplePage():mapPage(tabs);}
 function render(){save();go('map');}
 function switchMap(id,keepExample=false){if(!M.byMap[id])return;unmount();s.mapId=id;s.nodeId='';s.screen='map';if(!keepExample){s.exampleId='';s.revealed=0;s.step=0;}render();}
 function openExample(id){if(!M.byExample[id])return;s.mapScroll=window.scrollY;s.exampleId=id;s.screen='example';s.revealed=0;s.step=0;expanded=false;render();}
 function fromMethod(ownerId){const e=M.examples.find(e=>e.ownerId===ownerId);if(e){state.learning.view.mode='atlas';s.methodReturn=false;openExample(e.id);}}
 function focusNode(){if(!viewport)return;const n=M.byNode[s.nodeId];if(!n)return;const m=map();
  const [x1,y1,x2,y2]=n.bounds;viewport.scrollLeft=(x1+x2)/2/m.width*viewport.scrollWidth-viewport.clientWidth/2;viewport.scrollTop=(y1+y2)/2/m.height*image.clientHeight-viewport.clientHeight/2;capture?.();}
 function setZoom(value,focus=false){if(!viewport)return;const p=pos(),cx=(viewport.scrollLeft+viewport.clientWidth/2)/viewport.scrollWidth,cy=(viewport.scrollTop+viewport.clientHeight/2)/Math.max(1,image.clientHeight);
  p.zoom=M.clamp(value,1,5);viewport.querySelector('.atlas-stage').style.width=p.zoom*100+'%';
  viewport.scrollLeft=cx*viewport.scrollWidth-viewport.clientWidth/2;viewport.scrollTop=cy*image.clientHeight-viewport.clientHeight/2;if(focus)focusNode();capture?.();render();}
 function action(t){const a=t.dataset.action;if(!a?.startsWith('atlas-'))return false;
  if(a==='atlas-map')switchMap(t.dataset.id);
  else if(a==='atlas-node'){const n=M.byNode[t.dataset.id];if(n&&n.mapId===s.mapId){s.nodeId=n.id;if(expanded)expanded=false;render();requestAnimationFrame(()=>document.getElementById('atlas-node-panel')?.scrollIntoView({block:'nearest'}));}}
  else if(a==='atlas-example')openExample(t.dataset.id);
  else if(a==='atlas-reveal'){const e=example();if(e&&s.revealed<e.steps.length){s.step=s.revealed;s.revealed++;render();requestAnimationFrame(()=>document.getElementById('atlas-step-'+s.step)?.scrollIntoView({block:'start'}));}}
  else if(a==='atlas-step-node'){const n=M.byNode[t.dataset.id];if(n){s.step=Number(t.dataset.step)||0;switchMap(n.mapId,true);s.nodeId=n.id;render();}}
  else if(a==='atlas-resume-example'){s.screen='example';render();requestAnimationFrame(()=>document.getElementById('atlas-step-'+s.step)?.scrollIntoView({block:'start'}));}
  else if(a==='atlas-close-example'){s.screen='map';s.exampleId='';s.revealed=0;s.step=0;render();requestAnimationFrame(()=>window.scrollTo(0,s.mapScroll));}
  else if(a==='atlas-method'){s.methodReturn=true;s.methodScroll=window.scrollY;expanded=false;save();openMethod(t.dataset.id,t.dataset.tab,{fromMap:true,checkId:t.dataset.checkId||''});}
  else if(a==='atlas-method-back'){state.learning.view.mode='atlas';s.methodReturn=false;render();requestAnimationFrame(()=>window.scrollTo(0,s.methodScroll));}
  else if(a==='atlas-zoom')setZoom(pos().zoom+Number(t.dataset.delta));
  else if(a==='atlas-fit')setZoom(1);
  else if(a==='atlas-locate'){setZoom(Math.max(2.5,pos().zoom),true);requestAnimationFrame(()=>document.querySelector('.atlas-canvas')?.scrollIntoView({block:'start'}));}
  else if(a==='atlas-expand'){expanded=!expanded;render();}
  else if(a==='atlas-retry'){const target=image;if(target){target.src=map().file;}}
  return true;
 }
 function change(t){if(t.id==='atlas-map-select')switchMap(t.value);}
 function mount(){unmount();
  // Restoring a previously revealed solution is fresh help, even after an app restart.
  if(s.screen==='example'&&example()&&s.revealed){for(const id of new Set(example().steps.slice(0,s.revealed).flatMap(x=>x.exposureMethodIds)))L.exposure(state.learning,id);save();}
  const element=document.querySelector('.atlas-viewport');if(!element)return;
  viewport=element;image=element.querySelector('img');const p=pos(),img=image;let restoring=true,frame=null;
  document.documentElement.classList.toggle('atlas-fullscreen',expanded);
  const store=()=>{p.x=element.scrollLeft/Math.max(1,element.scrollWidth-element.clientWidth);p.y=element.scrollTop/Math.max(1,element.scrollHeight-element.clientHeight);};
  capture=()=>{store();save();};
  const restore=()=>{restoring=true;element.scrollLeft=p.x*Math.max(0,element.scrollWidth-element.clientWidth);element.scrollTop=p.y*Math.max(0,element.scrollHeight-element.clientHeight);requestAnimationFrame(()=>{restoring=false;});};
  const status=()=>{const ok=img.naturalWidth>0;document.querySelector('.atlas-load').hidden=true;document.querySelector('.atlas-error').hidden=ok;restore();};
  const scroll=()=>{if(restoring)return;if(frame!==null)cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>{frame=null;capture?.();});};
  const resize=()=>{if(image===img)restore();};
  element.addEventListener('scroll',scroll,{passive:true});img.addEventListener('load',status);img.addEventListener('error',status);window.addEventListener('resize',resize);
  if(img.complete)status();else restore();
  cleanup=()=>{if(frame!==null)cancelAnimationFrame(frame);store();element.removeEventListener('scroll',scroll);img.removeEventListener('load',status);img.removeEventListener('error',status);window.removeEventListener('resize',resize);};
 }
 function unmount(){cleanup?.();cleanup=null;viewport=null;image=null;capture=null;document.documentElement.classList.remove('atlas-fullscreen');}
 function back(){if(expanded){expanded=false;render();return true;}return false;}
 function context(){const e=example(),n=M.byNode[s.nodeId];return {title:'学习图 · '+map().title,text:['当前图：'+map().title,n?'当前节点：'+n.letter+' '+n.title:'尚未选择节点',e?'当前例题：'+e.title+'；'+e.intro+'；'+C.byId[e.ownerId].worked.prompt:'',e?'已展开 '+s.revealed+' 步；请围绕学生当前步骤引导，不直接展开尚未揭示的答案。':'请解释节点的数学联系，并先问学生卡在哪个条件。','字母是阅读顺序，箭头是知识关系，不是固定解题顺序。'].filter(Boolean).join('\n')};}
 function exposure(){const ids=example()?[example().ownerId]:M.byNode[s.nodeId]?.methodIds||[];for(const id of ids)L.exposure(state.learning,id);save();}
 return {page,action,change,mount,unmount,back,fromMethod,context,exposure};
}
root.MathLearningMapUI={create};
})(globalThis);
