const checks=[],failures=[];
const ok=(v,n)=>{checks.push(n);if(!v)throw Error(n);};
const click=s=>{const el=document.querySelector(s);ok(!!el,'found '+s);el.click();};
const input=(s,v)=>{const e=document.querySelector(s);ok(!!e,'found '+s);e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));};
const nav=r=>click(`[data-action="nav"][data-route="${r}"]`);
const key='gaokao.biology.progress.v1'+(location.search.includes('test=1')?'.test':'');
const state=()=>JSON.parse(localStorage.getItem(key));
try{
 nav('tree');click('[data-action="tree-mode"][data-mode="concepts"]');input('#tree-search','');click('[data-action="group"][data-id="all"]');
 for(const n of BiologyContent.nodes){
  click(`.tree-node[data-id="${n.id}"]`);ok(document.querySelectorAll('.concept-card').length===BiologyContent.lessons[n.id].concepts.length,'full lesson '+n.id);ok(document.querySelector('.bio-related'),'lesson map backlinks '+n.id);window.handleReviewBack();
 }
 click('[data-action="tree-mode"][data-mode="methods"]');
 for(const n of BiologyContent.nodes){
  click(`.tree-node[data-id="${n.id}"]`);
  for(const mode of ['basic','transfer']){
   click(`[data-action="mode"][data-mode="${mode}"]`);const q=BiologyContent.byQuestion[n.id+'-'+mode];
   ok(document.querySelector('.question-stem').textContent===q.stem,'question '+q.id);
   click('[data-action="submit"]');ok(document.querySelector('#toast').textContent.includes('同时选择'),'incomplete rejected '+q.id);
   click(`[data-action="choose"][data-field="answer"][data-index="${q.answer}"]`);click(`[data-action="choose"][data-field="reason"][data-index="${q.reasonAnswer}"]`);click('[data-action="submit"]');ok(document.querySelector('.result')?.textContent.includes('标准答案'),'feedback '+q.id);ok(document.documentElement.scrollWidth<=innerWidth+1,'layout '+q.id);
  }
  window.handleReviewBack();
 }
 nav('lab');click('[data-action="open-lab"][data-id="meiosis"]');ok(document.querySelector('.bio-model'),'meiosis model');nav('lab');click('[data-action="open-lab"][data-id="inheritance"]');click('[data-biolab="double"]');ok(document.querySelectorAll('.punnett tbody tr').length===4,'two locus gametes');nav('lab');click('[data-action="open-lab"][data-id="photosynthesis"]');input('#bio-light','0');ok(document.querySelector('.model-explanation').textContent.includes('净量为负'),'photo negative net');click('[data-biolab="compensation"]');ok(document.querySelector('.model-explanation').textContent.includes('净量为零'),'photo compensation');
 nav('tree');click('[data-action="tree-mode"][data-mode="methods"]');const id=Object.keys(BiologyWriting.tasks)[0];click(`.tree-node[data-id="${id}"]`);click('[data-action="writing"]');input('#writing-original','保留实验的原始判断');if(document.querySelector('[data-action="writing-reveal"]'))click('[data-action="writing-reveal"]');ok(state().writing[id].original==='保留实验的原始判断','writing original retained');input('#writing-revision','依据对照条件补充订正');click('[data-action="writing-reviewed"]');ok(state().writing[id].reviewed,'writing review state');input('#writing-revision','再次修改后的订正');ok(!state().writing[id].reviewed,'writing edit invalidates review');
 nav('review');ok(document.querySelector('.concept-review-section'),'review has concepts');nav('today');
}catch(e){failures.push(e.message+' | '+checks.slice(-4).join(' > '));}
return {width:expectedWidth,checks:checks.length,failures};
