const checks=[],failures=[];
const assert=(ok,name)=>{checks.push(name);if(!ok)throw Error(name);};
const click=s=>{const e=document.querySelector(s);assert(!!e,'found '+s);e.click();};
const route=r=>click(`[data-action="nav"][data-route="${r}"]`);
const lane=l=>{route('tree');click(`[data-study="lane"][data-id="${l}"]`);};
try{
 assert(typeof PhysicsKnowledge==='object','knowledge loaded');
 lane('knowledge');assert(document.querySelectorAll('[data-study="open"]').length===111,'catalogue covers 111 lessons');
 for(const n of PhysicsKnowledge.nodes){
  click(`[data-study="open"][data-id="${n.id}"]`);assert(document.querySelector('h1').textContent===n.title,'lesson '+n.id);assert(!document.querySelector('[data-math-error]'),'equations '+n.id);assert(document.querySelectorAll('.knowledge-example li').length>=2,'worked example '+n.id);assert(document.querySelectorAll('[data-study="practice"]').length===n.methodIds.length,'practice links '+n.id);assert(document.documentElement.scrollWidth<=innerWidth+1,'lesson fits '+n.id);click('[data-study="back"]');
 }
 lane('maps');
 for(const m of PhysicsMaps){const select=document.querySelector('#study-map');select.value=m.id;select.dispatchEvent(new Event('change',{bubbles:true}));const img=document.querySelector('.study-map-canvas img');await img.decode();assert(img.naturalWidth===m.width,'image '+m.id);assert(document.querySelectorAll('.map-hotspot').length===8,'hotspots '+m.id);assert(document.querySelectorAll('.map-reading>div').length===8,'reading list '+m.id);assert(document.documentElement.scrollWidth<=innerWidth+1,'map fits '+m.id);
  if(m.id!=='00')for(const n of m.nodes){click(`.map-hotspot[data-letter="${n.letter}"]`);assert(document.querySelector('h1').textContent===PhysicsKnowledge.byId[n.conceptId].title,'hotspot opens '+m.id+n.letter);click(`[data-study="locate"][data-id="${m.id}"][data-letter="${n.letter}"]`);assert(document.querySelector('.is-located')?.dataset.letter===n.letter,'return location '+m.id+n.letter);}
 }
 lane('knowledge');click('[data-study="open"][data-id="position"]');if(document.querySelector('[data-study="retry"]'))click('[data-study="retry"]');click('[data-study="check"]');assert(document.querySelector('#toast').textContent.includes('先选择'),'empty quiz rejected');click('[data-study="choose"][data-index="0"]');click('[data-study="check"]');assert(document.querySelector('.study-feedback').textContent.includes('本题答对了'),'quiz graded');const saved=JSON.parse(localStorage.getItem('gaokao.physics.progress.v1.test')||localStorage.getItem('gaokao.physics.progress.v1'));assert(saved.knowledge.checks.position.submitted,'quiz saved');assert(PhysicsProgress.normalize(saved).knowledge.checks.position.submitted,'quiz normalizes');
 click('[data-study="practice"][data-id="kinematics"]');click('[data-action="mode"][data-mode="basic"]');if(document.querySelector('.result'))click('[data-action="again"]');const work=document.querySelector('#work');work.value='物理草稿保留';work.dispatchEvent(new Event('input',{bubbles:true}));click('[data-action="choose"][data-field="answer"][data-index="0"]');click('.method-knowledge [data-study="open"][data-id="velocity"]');click('[data-study="back"]');assert(document.querySelector('#work').value==='物理草稿保留','method draft restored');assert(document.querySelector('[data-action="choose"][data-field="answer"][data-index="0"]').getAttribute('aria-pressed')==='true','method answer restored');
 click('[data-action="choose"][data-field="reason"][data-index="1"]');click('[data-action="submit"]');assert(document.querySelector('.result').textContent.includes('订正完成'),'reading marks assisted practice');
 route('lab');assert(document.querySelectorAll('[data-action="open-lab"]').length===5,'existing labs present');
}catch(e){failures.push(e.message);}
return {width:expectedWidth,checks:checks.length,failures};
