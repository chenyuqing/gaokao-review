// Run in an isolated ?test=1 page after importing physics-review-fixture.json.
// The Android runner supplies that file through the actual system picker.
(async()=>{
 const checks=[];
 const assert=(ok,name)=>{if(!ok)throw Error(name);checks.push(name);};
 const state=()=>JSON.parse(localStorage.getItem('gaokao.physics.progress.v1.test'));
 const click=selector=>{const el=document.querySelector(selector);if(!el)throw Error('Missing '+selector);el.click();};
 const waitFor=async predicate=>{for(let i=0;i<100;i++){if(predicate())return;await new Promise(r=>setTimeout(r,30));}throw Error('UI did not settle');};
 try {
  assert(new URLSearchParams(location.search).get('test')==='1','isolated test storage');
  const before=state();assert(PhysicsProgress.status(before,'kinematics').dueNow,'fixture has due completed exercises');
  const due=PhysicsProgress.status(before,'kinematics').due;
  click('[data-action="nav"][data-route="tree"]');
  click('.tree-node[data-id="kinematics"]');
  assert(!document.querySelector('.result'),'tree entry hides previous solution');
  assert([...document.querySelectorAll('.choice')].every(b=>!b.disabled),'tree entry allows a new answer');
  assert(state().events.length===before.events.length&&PhysicsProgress.status(state(),'kinematics').due===due,'opening due node does not change review schedule');
  click('[data-action="choose"][data-field="answer"][data-index="2"]');
  const work=document.querySelector('#work');work.value='回归测试：未完成思路';work.dispatchEvent(new Event('input',{bubbles:true}));
  const draftId=state().drafts['kinematics:basic'].id;
  assert(handleReviewBack()&&document.body.dataset.route==='tree','node back goes to knowledge tree');
  click('.tree-node[data-id="kinematics"]');
  assert(state().drafts['kinematics:basic'].id===draftId&&document.querySelector('#work').value===work.value,'unfinished draft survives leaving and re-entering');
  assert(document.querySelector('[data-field="answer"][data-index="2"]').getAttribute('aria-pressed')==='true','unfinished answer restored');
  click('[data-action="mode"][data-mode="transfer"]');
  assert(!document.querySelector('.result')&&document.querySelectorAll('.choice:disabled').length===0,'switching to a completed variant starts a new attempt');
  assert(state().events.length===before.events.length,'switching variants reveals no answers');
  click('[data-action="mode"][data-mode="basic"]');
  assert(document.querySelector('#work').value==='回归测试：未完成思路','variant switching preserves other draft');
  click('[data-action="nav"][data-route="review"]');
  assert(document.querySelector('[data-action="start"][data-id="kinematics"]'),'unanswered task remains in due queue');
  click('[data-action="record"][data-id="kinematics"]');
  assert(document.querySelector('.result')&&document.querySelectorAll('.choice:disabled').length===7,'explicit record entry reveals submitted answer');
  assert(state().drafts['kinematics:basic'].id===draftId,'viewing old record does not replace unfinished draft');
  assert(!document.querySelector('.result').textContent.includes('现在可复测'),'record schedule matches new exposure');
  click('[data-action="other-mode"]');
  assert(!document.querySelector('.result')&&document.querySelector('#work').value==='回归测试：未完成思路','return from record resumes unfinished exercise');
  click('[data-action="nav"][data-route="lab"]');
  click('[data-action="open-lab"][data-id="projectile"]');
  assert(handleReviewBack()&&document.body.dataset.route==='lab'&&!document.querySelector('#lab-diagram'),'lab back returns to experiment list');
  assert(handleReviewBack()&&document.body.dataset.route==='today','lab list back returns home');
  click('[aria-label="学习设置"]');click('[data-action="sources"]');
  assert(handleReviewBack()&&document.body.dataset.route==='settings','sources back returns settings');
  click('[data-action="model-settings"]');await waitFor(()=>document.querySelector('#tutor-settings'));
  assert(handleReviewBack()&&!document.querySelector('#tutor-settings')&&document.body.dataset.route==='tutor','model settings back returns conversation');
  assert(handleReviewBack()&&document.body.dataset.route==='settings','assistant back returns invoking page');
  assert(handleReviewBack()&&document.body.dataset.route==='today','settings back returns home');
  assert(handleReviewBack()===false,'home allows native system back');
  if(TutorTransport.native){
   assert(!document.querySelector('#toast').textContent.includes('离线缓存暂未完成'),'native startup has no service-worker failure toast');
   let error='';
   try{await Promise.race([TutorTransport.shareProgress('{"invalid":['),new Promise((_,reject)=>setTimeout(()=>reject(Error('missing native validation reply')),2000))]);}catch(e){error=e.message;}
   assert(error==='学习记录格式无效','malformed normal export immediately returns validation error');
   const raw='{"备注":"损坏的原始记录\n';
   const result=await TutorTransport.shareRawProgress(raw);
   assert(result.shared,'raw malformed record saved through native picker');
  }
  click('[aria-label="学习设置"]');
  window.qaResult={status:'PASS',checks,engine:TutorTransport.native?'Android WebView':'Chromium',testStorageOnly:true};
 }catch(e){window.qaResult={status:'FAIL',error:e.message,checks};}
})();
