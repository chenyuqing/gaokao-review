// Verify visibility, response ownership, and background resume in the signed Android app.
(async()=>{
 const M=VocabModel,W=VOCAB_WORDS,$=s=>document.querySelector(s),sleep=ms=>new Promise(r=>setTimeout(r,ms));
 const backup=Object.fromEntries(Object.keys(localStorage).map(k=>[k,localStorage.getItem(k)])),realNow=Date.now,request=TutorTransport.request;
 const out={status:'PASS',checks:[]};let now=realNow(),pending,seq=0;Date.now=()=>now;
 const read=()=>JSON.parse(localStorage.getItem(M.KEY));
 const check=(name,ok,detail)=>{out.checks.push({name,ok:!!ok,detail});if(!ok)throw Error(name);};
 async function route(r){location.hash=r;await sleep(300);}
 async function click(s){const e=$(s);if(!e)throw Error('Missing '+s);e.click();await sleep(250);}
 function input(s,value){const e=$(s);e.value=value;e.dispatchEvent(new Event('input',{bubbles:true}));}
 async function native(type){const id='expose-'+(++seq);window.qaNativeRequest={id,type};for(let i=0;i<160;i++){await sleep(50);if(window.qaNativeReply?.id===id){window.qaNativeRequest=null;if(window.qaNativeReply.error)throw Error(window.qaNativeReply.error);return window.qaNativeReply;}}throw Error('native timeout');}
 async function show(e){e.scrollIntoView({block:'center',behavior:'instant'});await sleep(350);}
 try{
  const s=M.fresh();for(const w of W.slice(0,2)){M.start(s,[w],'spell',now-2*M.DAY);M.grade(s,false,now-2*M.DAY,'x');s.session=null;}
  await route('home');const raw=JSON.stringify(s);localStorage.setItem(M.KEY,raw);window.dispatchEvent(new StorageEvent('storage',{key:M.KEY,newValue:raw}));
  await click('[data-action=start][data-mode=spell]');const a=read().session.ids[0],b=W.find(w=>w.id!==a).id;
  await click('[data-action=ask-word]');await show($('.tutor-context strong'));
  check('context-answer-exposure-recorded',read().records[a].exposureAt.spell===now);
  await click('[data-tutor=settings]');input('[name=name]','临时可见性测试');input('[name=baseUrl]','http://127.0.0.1:1/v1');input('[name=manualModel]','review-fixture');$('#tutor-settings').requestSubmit();await sleep(350);
  TutorTransport.request=async()=>new Promise((resolve,reject)=>{pending={resolve,reject};});
  input('#tutor-question','请解释当前词');$('#tutor-compose').requestSubmit();await sleep(250);
  check('text-request-pending',!!pending);
  await native('home');await sleep(1200);check('app-really-hidden',document.hidden);
  now+=2*M.DAY;pending.resolve({format:'json',raw:JSON.stringify({status:'completed',output_text:'这是 '+W.find(w=>w.id===a).word+' 的词义解释。'})});await sleep(400);
  check('hidden-reply-does-not-update-exposure',read().records[a].exposureAt.spell===now-2*M.DAY);
  await native('resume');await sleep(900);check('app-really-resumed',!document.hidden);await show($('.tutor-bubble.assistant'));
  check('native-resume-exposes-visible-reply',read().records[a].exposureAt.spell===now);
  await click('[data-tutor=settings]');const atSettings=read().records[a].exposureAt.spell;
  now+=2*M.DAY;await native('home');await sleep(1000);await native('resume');await sleep(800);
  check('settings-resume-does-not-expose-hidden-chat',read().records[a].exposureAt.spell===atSettings);
  await click('[data-tutor=chat]');await show($('.tutor-bubble.assistant'));
  check('returning-from-settings-refreshes-exposure',read().records[a].exposureAt.spell===now);
  input('#tutor-question','继续解释旧词');$('#tutor-compose').requestSubmit();await sleep(250);
  await route('home');VocabTutor.open({wordId:b,title:W.find(w=>w.id===b).word,text:'另一个词的上下文'},'home');
  now+=2*M.DAY;pending.resolve({format:'json',raw:JSON.stringify({status:'completed',output_text:'旧词 '+W.find(w=>w.id===a).word+' 的延迟回复。'})});await sleep(300);
  check('reply-on-another-page-does-not-expose',read().records[a].exposureAt.spell===now-2*M.DAY);
  await route('tutor');const reply=[...document.querySelectorAll('.tutor-bubble.assistant')].at(-1);await show(reply);
  check('delayed-reply-keeps-original-word',reply.dataset.exposureId===a&&reply.dataset.exposureId!==b);
  check('old-word-reply-refreshes-original-exposure',read().records[a].exposureAt.spell===now);
  await route('home');await click('[data-action=resume][data-mode=spell]');
  const word=W.find(w=>w.id===a).word;for(const [i,c] of [...word].entries()){const e=$('[data-spell-index="'+i+'"]');e.value=c;e.dispatchEvent(new InputEvent('input',{bubbles:true,data:c,inputType:'insertText'}));}$('#spell-form').requestSubmit();await sleep(150);
  check('revisited-reply-cannot-clear-weakness',read().events.at(-1).hintUsed&&M.skill(read().records[a],'spell').pending&&M.skill(read().records[a],'spell').streak===0);
 }catch(e){out.status='FAIL';out.error=e.message;out.stack=e.stack;}
 finally{
  if(document.hidden){await native('resume');await sleep(800);}Date.now=realNow;TutorTransport.request=request;await route('home');
  for(const k of Object.keys(localStorage))localStorage.removeItem(k);for(const [k,v] of Object.entries(backup))localStorage.setItem(k,v);window.dispatchEvent(new StorageEvent('storage',{key:M.KEY,newValue:backup[M.KEY]||null}));await sleep(200);
  out.restored=JSON.stringify(Object.fromEntries(Object.keys(localStorage).sort().map(k=>[k,localStorage.getItem(k)])))===JSON.stringify(Object.fromEntries(Object.keys(backup).sort().map(k=>[k,backup[k]])));window.qaResult=JSON.stringify(out);
 }
})();
