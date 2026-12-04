const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
function worker(){
 const handlers={},origin='https://english.test',source=fs.readFileSync(path.join(__dirname,'../sw.js'),'utf8');
 const data=fs.readFileSync(path.join(__dirname,'../assets/audio/listening-museum.m4a'));
 const ctx={URL,Response,fetch:()=>{throw Error('Unexpected network access')},caches:{open:async()=>({match:async()=>new Response(data,{headers:{'Content-Type':'audio/mp4'}})})},self:{location:{origin},registration:{scope:origin+'/'},addEventListener:(n,fn)=>handlers[n]=fn}};
 vm.runInNewContext(source+';globalThis.files=FILES',ctx);
 function request(url,range){let promise;handlers.fetch({request:new Request(url,{headers:range?{Range:range}:{}}),respondWith:p=>promise=p});return promise;}
 return {request,data,files:ctx.files,origin};
}
test('offline audio supports seeking and rejects invalid ranges without using network',async()=>{
 const w=worker(),url=w.origin+'/assets/audio/listening-museum.m4a';
 for(const [range,start,count] of [['bytes=0-31',0,32],['bytes=-12',w.data.length-12,12],['bytes=100-',100,w.data.length-100]]){
  const r=await w.request(url,range);assert.equal(r.status,206);assert.deepEqual(Buffer.from(await r.arrayBuffer()),w.data.subarray(start,start+count));
 }
 assert.equal((await w.request(url,'bytes=99999999-')).status,416);
 assert.equal((await w.request(url,'bytes=8-1')).status,416);
 assert.equal(w.request('https://model.test/v1/responses'),undefined);
});
test('offline manifest includes all playable media and no developer or credential files',()=>{
 const w=worker();assert.equal(w.files.filter(f=>f.endsWith('.m4a')).length,23);
 assert.ok(!w.files.some(f=>/^mobile\/|^tests\/|^scripts\/|\.env|\.key/.test(f)));
 for(const f of w.files)assert.ok(f==='./'||fs.existsSync(path.join(__dirname,'..',f)),f);
});
test('install refreshes every asset instead of mixing fresh shell with old HTTP cache',async()=>{
 const source=fs.readFileSync(path.join(__dirname,'../sw.js'),'utf8'),handlers={},captured=[];
 const ctx={URL,Request,self:{registration:{scope:'https://english.test/'},addEventListener:(name,fn)=>handlers[name]=fn,skipWaiting:()=>{}},caches:{open:async()=>({addAll:async requests=>captured.push(...requests)})}};
 vm.runInNewContext(source,ctx);let work;handlers.install({waitUntil:p=>work=p});await work;
 assert.ok(captured.some(r=>r.url==='https://english.test/content.js'));assert.ok(captured.every(r=>r.cache==='reload'));
});
