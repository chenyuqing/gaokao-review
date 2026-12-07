// Run in the installed Chinese release WebView using RuntimeProbe.
// Replies are deterministic stubs; original storage and model functions are restored.
(async()=>{
 const original=Object.fromEntries(Object.keys(localStorage).map(k=>[k,localStorage.getItem(k)]));
 const savedRun=ChineseTutorModel.run, savedRequest=TutorTransport.request;
 const key='gaokao.chinese.progress.v1',checks=[],failures=[];
 const wait=ms=>new Promise(r=>setTimeout(r,ms));
 const check=(name,pass,details={})=>{checks.push({name,pass:!!pass,...details});if(!pass)failures.push(name);};
 const el=s=>{const e=document.querySelector(s);if(!e)throw Error('Missing '+s);return e;};
 const click=s=>el(s).click();const nav=r=>click('#tabbar [data-route="'+r+'"]');
 const input=(s,value)=>{const e=el(s);e.value=value;e.dispatchEvent(new Event('input',{bubbles:true}));};
 const change=(s,value)=>{const e=el(s);e.value=value;e.dispatchEvent(new Event('change',{bubbles:true}));};
 const submit=s=>el(s).dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));
 const state=()=>JSON.parse(localStorage.getItem(key));
 const exposures=id=>state().events.filter(e=>e.type==='exposure'&&e.nodeId===id).length;
 const node=id=>{nav('tree');click('[data-action=tree-mode][data-mode=methods]');click('[data-action=start][data-id="'+id+'"]');};
 const until=async predicate=>{for(let i=0;i<100;i++){if(predicate())return;await wait(30);}throw Error('Condition timed out');};
 let report={status:'FAIL'};
 try{
  node('claim');const q=ChineseContent.byQuestion['claim-basic'];
  click('[data-action=choose][data-field=answer][data-index="'+q.answer+'"]');click('[data-action=choose][data-field=reason][data-index="'+q.reasonAnswer+'"]');
  nav('tutor');check('opening-tutor-no-reply',!document.querySelector('.tutor-bubble.assistant')&&!state().drafts['claim:basic'].hint);
  click('[data-tutor=back]');click('[data-action=submit]');check('independent-correct-answer-counted',ChineseProgress.status(state(),'claim').independent===1);
  nav('today');click('[data-action=recitation-list]');click('[data-action=recitation-open][data-id=quanxue]');input('#recite-answer','锲而不舍');
  check('back-detail-to-list',handleReviewBack()&&document.body.dataset.route==='recite'&&state().recitationId===null);
  check('back-list-to-home',handleReviewBack()&&document.body.dataset.route==='today');
  click('[data-action=recitation-list]');click('[data-action=recitation-open][data-id=quanxue]');check('back-keeps-draft',el('#recite-answer').value==='锲而不舍');
  click('[data-action=recitation-submit]');const reciteRecord=JSON.stringify(state().recitations.events);
  nav('tutor');handleReviewBack();check('tutor-back-to-recitation-detail',document.body.dataset.route==='recite'&&state().recitationId==='quanxue');handleReviewBack();
  check('back-keeps-recitation-record',JSON.stringify(state().recitations.events)===reciteRecord);
  nav('tree');const lessons=TextbookData.chapters.flatMap(c=>c.topics).flatMap(TextbookGuide.topicLessons),li=lessons.find(x=>x.workTitle==='离骚');
  const openLesson=async lesson=>{el('[data-tb-guide]').open=true;const d=el('[data-tb-lesson="'+lesson.id+'"]');d.closest('[data-tb-chapter]').open=true;d.open=true;await wait(70);return d;};
  let detail=await openLesson(li);const choice=detail.querySelector('[data-tb-question="0"][value="1"]');choice.checked=true;choice.dispatchEvent(new Event('change',{bubbles:true}));
  detail.querySelector('h3').scrollIntoView({block:'start'});const scroll=scrollY;
  nav('tutor');check('bottom-tutor-carries-selected-work',el('.tutor-context').textContent.includes(li.title)&&el('.tutor-context-detail').textContent.includes('学生选择：B.'));
  check('ungraded-quiz-no-answer-key',li.checks.every(q=>!el('.tutor-context-detail').textContent.includes(q.explanation)));
  check('tutor-opens-at-context',scrollY===0);
  click('[data-tutor=back]');await wait(100);detail=el('[data-tb-lesson="'+li.id+'"]');
  check('return-keeps-work-and-choice',detail.open&&detail.closest('[data-tb-chapter]').open&&detail.querySelector('[data-tb-question="0"][value="1"]').checked);
  check('return-keeps-reading-position',Math.abs(scrollY-scroll)<5);
  const other=lessons.find(x=>x.workTitle&&x.id!==li.id);let otherDetail=await openLesson(other);otherDetail.querySelector('h3').click();
  check('multiple-open-use-latest-interaction',TextbookGuide.currentContext()?.title===other.title);
  click('[data-tb-ask="'+li.id+'"]');check('explicit-ask-selects-own-work',el('.tutor-context').textContent.includes(li.title));click('[data-tutor=back]');
  el('[data-tb-guide]').open=false;await wait(50);nav('tutor');check('closed-guide-does-not-carry-stale-work',!document.querySelector('.tutor-context'));handleReviewBack();
  detail=await openLesson(li);for(let i=0;i<li.checks.length;i++){const c=detail.querySelector('[data-tb-question="'+i+'"][value="'+li.checks[i].answer+'"]');c.checked=true;c.dispatchEvent(new Event('change',{bubbles:true}));}
  detail.querySelector('form').dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));click('[data-tb-ask="'+li.id+'"]');
  check('graded-quiz-carries-explanations',li.checks.every(q=>el('.tutor-context-detail').textContent.includes(q.explanation)));
  // Deterministic replies test app bookkeeping; no cloud requests or user records leave the device.
  click('[data-tutor=settings]');await until(()=>document.querySelector('#tutor-settings'));
  change('#tutor-pick','');input('#tutor-settings [name=name]','本地回归测试');input('#tutor-settings [name=baseUrl]','http://127.0.0.1:1/v1');input('#tutor-settings [name=manualModel]','regression-test');submit('#tutor-settings');await until(()=>!document.querySelector('#tutor-settings'));
  let pending=null;ChineseTutorModel.run=(profile,messages,context,signal)=>new Promise((resolve,reject)=>{pending={resolve,reject,signal};});
  const send=async text=>{input('#tutor-question',text);submit('#tutor-compose');await until(()=>pending);};
  node('scope');nav('tutor');await send('回归测试提示');pending.reject(Error('回归测试：服务不可用'));await until(()=>!document.querySelector('[data-tutor=stop]'));
  check('failed-reply-preserves-independent-draft',exposures('scope')===0&&!state().drafts['scope:basic'].hint);
  pending=null;await send('回归测试取消');click('[data-tutor=stop]');pending.resolve('迟到的回答');await until(()=>!document.querySelector('[data-tutor=stop]'));
  check('cancelled-reply-preserves-independent-draft',exposures('scope')===0&&!state().drafts['scope:basic'].hint);
  pending=null;await send('回归测试成功');nav('today');click('[data-action=route][data-route=settings]');click('[data-action=model-settings]');await wait(60);check('settings-entry-during-active-reply-renders-tutor',document.body.dataset.route==='tutor'&&!!document.querySelector('[data-tutor=stop]'));node('inference');pending.resolve('先核对材料中的范围，再检查推理条件。');await wait(90);
  check('hidden-reply-not-yet-exposed',exposures('scope')===0);
  nav('tutor');check('successful-reply-binds-original-question',state().drafts['scope:basic'].hint&&!state().drafts['inference:basic'].hint);
  nav('tree');click('[data-action=tree-mode][data-mode=concepts]');click('[data-action=lesson][data-id=claim]');click('[data-action=lesson-mode][data-mode=recall]');nav('tutor');pending=null;await send('概念回忆提示');pending.resolve('先区分观点与证据的作用。');await until(()=>!document.querySelector('[data-tutor=stop]'));
  check('successful-concept-hint-recorded',state().foundations.drafts.claim.assisted);
  nav('today');click('[data-action=recitation-list]');click('[data-action=recitation-open][data-id=shishuo]');nav('tutor');pending=null;await send('默写提示');pending.resolve('先回忆这一句的句式与关键实词。');await until(()=>!document.querySelector('[data-tutor=stop]'));
  check('successful-recitation-hint-recorded',state().recitations.drafts.shishuo.assisted);
  nav('tree');detail=await openLesson(li);click('[data-tb-ask="'+li.id+'"]');await wait(120);
  report={status:failures.length?'FAIL':'PASS',app:await TutorTransport.appInfo(),checks:checks.length,failures,results:checks,cloudRequests:0,width:innerWidth,horizontalOverflow:document.documentElement.scrollWidth>innerWidth+1};
 }catch(e){report={status:'FAIL',error:e.stack,checks:checks.length,failures,results:checks};}
 finally{
  ChineseTutorModel.run=savedRun;TutorTransport.request=savedRequest;
  for(const k of Object.keys(localStorage))if(!(k in original))localStorage.removeItem(k);
  for(const[k,v]of Object.entries(original))localStorage.setItem(k,v);
  report.testStorageRestored=Object.keys(localStorage).length===Object.keys(original).length&&Object.entries(original).every(([k,v])=>localStorage.getItem(k)===v);
  if(!report.testStorageRestored)report.status='FAIL';
  window.qaResult=JSON.stringify(report);
 }
})();
