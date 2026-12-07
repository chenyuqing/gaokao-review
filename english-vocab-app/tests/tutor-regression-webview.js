// Controlled transport; no external model requests or real credentials.
(async()=>{
  const $=s=>document.querySelector(s),sleep=ms=>new Promise(r=>setTimeout(r,ms));
  const backup=Object.fromEntries(Object.keys(localStorage).map(k=>[k,localStorage.getItem(k)])),request=TutorTransport.request;
  const out={status:'PASS',checks:[],findings:[],transport:'controlled responses; no external model requests'};
  let pendingImage,mode='ok',calls=[];
  function check(name,ok,detail){out.checks.push({name,ok:!!ok,detail});if(!ok)throw Error(name);}
  function input(sel,value){const e=$(sel);if(!e)throw Error('Missing '+sel);e.value=value;e.dispatchEvent(new Event('input',{bubbles:true}));}
  async function click(sel){const e=$(sel);if(!e)throw Error('Missing '+sel);e.click();await sleep(250);}
  async function nativeScreenshot(name){window.qaNativeRequest={id:'tutor-'+name,type:'state',screenshot:name+'.png'};for(let i=0;i<160;i++){await sleep(50);if(window.qaNativeReply?.id==='tutor-'+name){window.qaNativeRequest=null;return;}}throw Error('native timeout');}
  try{
    TutorTransport.request=async(p,b,signal)=>{calls.push({protocol:p.protocol,model:p.model,body:b});if(p.protocol==='images')return new Promise((resolve,reject)=>{pendingImage={resolve,reject};signal.addEventListener('abort',()=>reject(Error('cancelled')),{once:true});});if(mode==='error')throw Error('HTTP 429 controlled test');return {format:'json',raw:JSON.stringify({status:'completed',output_text:'ability 表示能力。此句是审查用模拟回复。'})};};
    location.hash='tutor';await sleep(350);await click('[data-tutor=settings]');await sleep(200);
    input('#tutor-settings [name=name]','审查临时对话');input('#tutor-settings [name=baseUrl]','http://127.0.0.1:1/v1');input('#tutor-settings [name=manualModel]','review-fixture');
    $('#tutor-settings').requestSubmit();await sleep(400);
    check('local-text-profile-save',!!$('#tutor-compose'));
    input('#tutor-question','请说明 ability');$('#tutor-compose').requestSubmit();await sleep(350);
    check('controlled-text-answer-visible',$('.tutor-bubble.assistant')?.textContent.includes('ability 表示能力'));
    mode='error';input('#tutor-question','再举一个例子');$('#tutor-compose').requestSubmit();await sleep(350);
    check('failed-request-shows-retry',!!$('[data-tutor=retry]')&&$('.tutor-status').textContent.includes('429'));
    const failedBody=JSON.stringify(calls.at(-1).body);mode='ok';await click('[data-tutor=retry]');
    check('retry-preserves-request',failedBody===JSON.stringify(calls.at(-1).body));
    check('retry-does-not-duplicate-user-turn',document.querySelectorAll('.tutor-bubble.user').length===2);
    await click('[data-tutor=settings]');await sleep(150);
    input('[name=imageName]','审查临时生图');input('[name=imageBase]','http://127.0.0.1:1/v1');input('[name=imageModel]','review-image-fixture');
    $('#tutor-image-settings').requestSubmit();await sleep(350);await click('[data-tutor=chat]');
    input('#tutor-question','画一个 book 记忆图');await click('[data-image-action=generate]');
    check('image-generation-started',!!pendingImage&&!!$('[data-image-action=stop]'));
    await click('[data-tutor=settings]');await sleep(150);input('#tutor-settings [name=name]','尚未保存的对话组改名');
    const before=$('#tutor-settings [name=name]').value;
    pendingImage.reject(Error('controlled image service failure'));await sleep(450);
    const after=$('#tutor-settings [name=name]')?.value;
    check('background-generation-preserves-form',before===after);
    out.settingsDraft={before,after,trigger:'image request fails while editing text model settings'};
    await nativeScreenshot('image-failure-kept-settings');
    await click('[data-tutor=chat]');input('#tutor-question','再画一张 book 记忆图');await click('[data-image-action=generate]');
    await click('[data-tutor=settings]');
    const fields={name:'成功返回时保留的组名',baseUrl:'http://127.0.0.1:2/v1',manualModel:'unsaved-model',key:'fixture-only-not-a-secret'};
    for(const [name,value] of Object.entries(fields))input('#tutor-settings [name='+name+']',value);
    input('[name=imageName]','未保存的生图组名');
    const canvas=document.createElement('canvas');canvas.width=2;canvas.height=2;canvas.getContext('2d').fillRect(0,0,2,2);
    pendingImage.resolve({format:'json',raw:JSON.stringify({data:[{b64_json:canvas.toDataURL('image/png').split(',')[1]}]})});await sleep(500);
    check('image-success-preserves-all-text-config-fields',Object.entries(fields).every(([name,value])=>$('#tutor-settings [name='+name+']').value===value));
    check('image-success-preserves-image-config-draft',$('[name=imageName]').value==='未保存的生图组名');
    await nativeScreenshot('image-success-kept-settings');
    await click('[data-tutor=chat]');
    check('completed-image-visible-after-leaving-settings',!!document.querySelector('.tutor-bubble.assistant img'));
  }catch(e){out.status='FAIL';out.error=e.message;out.stack=e.stack;}
  finally{
    TutorTransport.request=request;location.hash='home';await sleep(250);for(const k of Object.keys(localStorage))localStorage.removeItem(k);for(const [k,v] of Object.entries(backup))localStorage.setItem(k,v);
    window.dispatchEvent(new StorageEvent('storage',{key:VocabModel.KEY,newValue:backup[VocabModel.KEY]||null}));await sleep(200);
    out.restored=JSON.stringify(Object.fromEntries(Object.keys(localStorage).sort().map(k=>[k,localStorage.getItem(k)])))===JSON.stringify(Object.fromEntries(Object.keys(backup).sort().map(k=>[k,backup[k]])));
    window.qaResult=JSON.stringify(out);
  }
})();
