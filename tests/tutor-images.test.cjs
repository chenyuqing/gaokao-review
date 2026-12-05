const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {webcrypto}=require('node:crypto');
const apps=['chemistry-app/互动复习','math-app','english-app','english-vocab-app','physics-app','biology-app','chinese-app'];
const png='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aEj8AAAAASUVORK5CYII=';
function harness(){
 const profile=(id)=>({id,name:id,model:'image-'+id,baseUrl:'https://'+id+'.example/v1',keyRef:id,protocol:'images'});
 const a=profile('a'),b=profile('b'),store=new Map([['test.images',JSON.stringify({profiles:[a,b],active:'a'})]]),handlers={},calls=[],messages=[];
 let draft='画一个细胞',persona='gentle',protocol='responses',textBusy=false,deferred;
 const ctx={URL,URLSearchParams,atob,Image:undefined,AbortController,DOMException,setTimeout,clearTimeout,location:{search:''},localStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)},TutorTransport:{request:(profile,body,signal)=>{calls.push({profile,body,signal});return new Promise((resolve,reject)=>{deferred={resolve,reject};signal.addEventListener('abort',()=>reject(Error('stopped')));});}}};
 vm.runInNewContext(fs.readFileSync('shared/tutor-images.js','utf8')+';globalThis.I=TutorImages',ctx);
 const ui=ctx.I.create({storage:'test',chatProtocol:()=>protocol,textBusy:()=>textBusy,draft:()=>draft,clearDraft:()=>{draft='';},context:()=>'',append:m=>messages.push(m),messages:()=>messages,persona:()=>persona,refresh:()=>{},settings:()=>{}});
 ui.bind({addEventListener:(name,fn)=>handlers[name]=fn});
 return {ctx,ui,calls,messages,store,handlers,setDraft:v=>draft=v,draft:()=>draft,setPersona:v=>persona=v,setProtocol:v=>protocol=v,setTextBusy:v=>textBusy=v,
 action:action=>handlers.click({target:{closest:()=>({dataset:{imageAction:action},closest:()=>null})}}),
 resolve:()=>deferred.resolve({raw:JSON.stringify({data:[{b64_json:png}]})}),reject:()=>deferred.reject(Error('service down'))};
}
test('images parse base64, download HTTPS without requesting model credentials, reject unsafe formats',async()=>{
 const h=harness();assert.equal((await h.ctx.I.parse(JSON.stringify({data:[{b64_json:png}]}))).startsWith('data:image/png;'),true);
 let downloaded;h.ctx.TutorTransport.downloadImage=async url=>{downloaded=url;return {base64:png};};
 await h.ctx.I.parse(JSON.stringify({data:[{url:'https://cdn.example/i.png'}]}));assert.equal(downloaded,'https://cdn.example/i.png');
 for(const value of [{data:[{url:'http://cdn.example/i.png'}]},{data:[{url:'https://secret@cdn.example/i.png'}]},{data:[]},{data:[{b64_json:btoa('<svg/>')}]}])await assert.rejects(h.ctx.I.parse(JSON.stringify(value)));
 assert.deepEqual(JSON.parse(JSON.stringify(h.ctx.I.body({model:'model'},'prompt'))),{model:'model',prompt:'prompt',n:1});
});
test('switch while generating preserves draft, endpoint snapshot and starting persona',async()=>{
 const h=harness(),run=h.action('generate');assert.equal(h.calls[0].profile.baseUrl,'https://a.example/v1');
 h.setDraft('下一张草稿');h.handlers.change({target:{id:'tutor-image-group',value:'b'}});h.setPersona('spicy');
 assert.equal(h.draft(),'下一张草稿');assert.equal(h.ui.busy(),true);h.resolve();await run;
 assert.equal(h.messages.length,2);assert.equal(h.messages[1].persona,'gentle');assert.equal(h.messages[1].generatedImage.endpoint,'https://a.example/v1');
 const next=h.action('generate');assert.equal(h.calls[1].profile.baseUrl,'https://b.example/v1');h.resolve();await next;
});
test('failed manual image directly reports an error, without retry controls or automatic retry',async()=>{
 const h=harness(),run=h.action('generate');h.reject();await run;
 assert.equal(h.calls.length,1);assert.equal(h.messages.length,2);assert.equal(h.messages[1].imageError,true);assert.match(h.messages[1].content,/service down/);assert.doesNotMatch(h.ui.controls(),/data-image-action="retry"/);
});
test('configured image groups are automatically available for all three chat protocols, with no switch',()=>{
 const h=harness();assert.equal(h.ui.snapshot().profile.id,'a');assert.doesNotMatch(h.ui.controls(),/image-auto|允许助教/);
 for(const protocol of ['responses','chat_completions','codex_cli']){h.setProtocol(protocol);assert.equal(h.ui.snapshot().profile.id,'a');}
 h.handlers.change({target:{id:'tutor-image-group',value:''}});assert.equal(h.ui.snapshot(),null);
});
test('assistant image keeps the sending profile and persona, without losing the next draft',async()=>{
 const h=harness(),captured=h.ui.snapshot();
 h.handlers.change({target:{id:'tutor-image-group',value:'b'}});h.setPersona('spicy');h.setTextBusy(true);h.setDraft('下一条问题');
 const run=h.ui.fromAssistant(captured,[{prompt:'两个同源染色体',explanation:'先区分同源与姐妹。'}],new AbortController().signal);
 assert.equal(h.calls[0].profile.baseUrl,'https://a.example/v1');assert.equal(h.calls[0].body.prompt,'两个同源染色体');h.resolve();await run;
 assert.equal(h.messages.length,1);assert.equal(h.messages[0].persona,'gentle');assert.equal(h.messages[0].content,'先区分同源与姐妹。');assert.equal(h.draft(),'下一条问题');
});
test('a batch has no image count cap, executes in order and preserves every result',async()=>{
 const h=harness(),requests=Array.from({length:35},(_,i)=>({prompt:'图'+i,explanation:'说明'+i}));
 const run=h.ui.fromAssistant(h.ui.snapshot(),requests,new AbortController().signal);
 for(let i=0;i<requests.length;i++){
  assert.equal(h.calls.length,i+1);assert.equal(h.calls[i].body.prompt,requests[i].prompt);h.resolve();await new Promise(resolve=>setImmediate(resolve));
 }
 await run;assert.equal(h.messages.length,35);assert.equal(h.ui.busy(),false);assert.equal(h.messages[34].content,'说明34');
});
test('a failed image stops the remaining batch, reports the error and keeps successful images',async()=>{
 const h=harness(),requests=[1,2,3].map(i=>({prompt:'图'+i,explanation:'说明'+i}));
 const run=h.ui.fromAssistant(h.ui.snapshot(),requests,new AbortController().signal);
 h.resolve();await new Promise(resolve=>setImmediate(resolve));h.reject();await run;
 assert.equal(h.calls.length,2);assert.equal(h.messages.length,2);assert.ok(h.messages[0].generatedImage);assert.equal(h.messages[1].imageError,true);assert.match(h.messages[1].content,/第2张图片生成失败/);assert.equal(h.ui.busy(),false);
});
test('stopping an assistant turn aborts its batch and does not start another image',async()=>{
 const h=harness(),parent=new AbortController();
 const run=h.ui.fromAssistant(h.ui.snapshot(),[1,2].map(i=>({prompt:'图'+i,explanation:'示意'})),parent.signal);
 parent.abort();await run;assert.equal(h.calls[0].signal.aborted,true);assert.equal(h.calls.length,1);assert.equal(h.ui.busy(),false);assert.match(h.messages[0].content,/已停止/);
 const stopped=new AbortController();stopped.abort();await h.ui.fromAssistant(h.ui.snapshot(),[{prompt:'不会发送'}],stopped.signal);assert.equal(h.calls.length,1);
});
for(const app of apps)test(app+': images/chat endpoints and credentials are independent',async()=>{
 const calls=[],ctx={crypto:webcrypto,URL,AbortSignal,window:{},setTimeout,clearTimeout,fetch:async(url,opts)=>{calls.push({url,opts});return new Response('{}',{headers:{'Content-Type':'application/json'}});}};
 vm.runInNewContext(fs.readFileSync(app+'/tutor-transport.js','utf8')+';globalThis.T=TutorTransport',ctx);
 const a={baseUrl:'https://a.example/v1',keyRef:'a',protocol:'responses'},b={baseUrl:'https://b.example/v1',keyRef:'b',protocol:'images'};
 await ctx.T.saveKey(a,'key-a');await ctx.T.saveKey(b,'key-b');await ctx.T.request(a,{},new AbortController().signal);await ctx.T.request(b,{prompt:'a cell'},new AbortController().signal);
 assert.equal(calls[0].url,'https://a.example/v1/responses');assert.equal(calls[0].opts.headers.Authorization,'Bearer key-a');
 assert.equal(calls[1].url,'https://b.example/v1/images/generations');assert.equal(calls[1].opts.headers.Authorization,'Bearer key-b');
 assert.equal(ctx.T.baseUrl(b.baseUrl+'/images/generations'),b.baseUrl);
 await assert.rejects(ctx.T.request({...b,keyRef:'a'},{},new AbortController().signal),/密钥/);
 assert.equal(fs.readFileSync(app+'/tutor-images.js','utf8'),fs.readFileSync('shared/tutor-images.js','utf8'));
});
