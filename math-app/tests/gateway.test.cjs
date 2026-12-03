const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),crypto=require('node:crypto');
for(const relative of ['..','../../chemistry-app/互动复习']){
 const title=relative==='..'?'mathematics':'chemistry';
 function transport(fetch=async()=>({ok:false}),native){
  const c={URL,crypto:crypto.webcrypto,Uint8Array,AbortSignal,AbortController,setTimeout,clearTimeout,fetch,window:native?{TutorNative:{postMessage:raw=>native(JSON.parse(raw),c)}}:{}};
  vm.runInNewContext(fs.readFileSync(path.resolve(__dirname,relative,'tutor-transport.js'),'utf8')+';globalThis.T=TutorTransport',c);return c;
 }
 test(title+': local HTTP is allowed, public HTTP and embedded credentials are rejected',()=>{
  const {T}=transport();for(const base of ['http://127.0.0.1:3425/v1','http://localhost:3000/v1','http://192.168.1.3:3425/v1','http://[::1]:8000/v1','http://[fd00::1]:3425/v1'])assert.equal(T.baseUrl(base),base);
  for(const base of ['http://example.com/v1','http://192.168.1.2.evil.com/v1','http://192.169.1.1/v1','https://key@example.com/v1','https://example.com/v1?key=x'])assert.throws(()=>T.baseUrl(base));
  assert.equal(T.baseUrl('http://127.0.0.1:3425/v1/models'),'http://127.0.0.1:3425/v1');
 });
 test(title+': no-key local model discovery and requests use the preview relay without bearer headers',async()=>{
  const calls=[];const {T}=transport(async(url,options={})=>{calls.push({url,options});if(url==='api/local-gateway'&&!options.method)return{ok:true,json:async()=>({localGateway:true,schema:1})};return{ok:true,text:async()=>JSON.stringify({data:[{id:'local/model'}]}),headers:{get:()=> 'application/json'}};});
  const profile={id:'p',keyRef:'r',baseUrl:'http://127.0.0.1:3425/v1',protocol:'chat_completions',noAuth:true};
  assert.equal((await T.listModels(profile,''))[0].id,'local/model');await T.request(profile,{messages:[]});
  const sent=calls.filter(c=>c.options.method==='POST');assert.equal(sent.length,2);for(const c of sent){assert.equal(c.url,'api/local-gateway');assert.equal(c.options.headers.Authorization,undefined);assert.equal(JSON.parse(c.options.body).key,'');}
 });
 test(title+': changing endpoint cannot reuse a saved key',async()=>{
  const {T}=transport();await T.saveKey({keyRef:'r',baseUrl:'https://example.com/v1'},'secret');await assert.rejects(()=>T.request({keyRef:'r',baseUrl:'https://other.example/v1',protocol:'responses'},{}),/重新输入/);
 });
 test(title+': native models use the bridge and preserve transient entered keys',async()=>{
  const sent=[];const c=transport(undefined,(m,ctx)=>{sent.push(m);queueMicrotask(()=>ctx.window.tutorNativeEvent({id:m.id,result:{raw:JSON.stringify({data:[{id:'native/model'}]})}}));});
  const models=await c.T.listModels({keyRef:'r',baseUrl:'http://192.168.1.2:3425/v1'},'entered');assert.equal(models[0].id,'native/model');assert.equal(sent[0].op,'models');assert.equal(sent[0].key,'entered');
 });
}
