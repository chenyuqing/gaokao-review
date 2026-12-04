const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const listeners={};const ctx={self:{registration:{scope:'http://127.0.0.1:8802/'},location:{origin:'http://127.0.0.1:8802'},addEventListener:(n,fn)=>listeners[n]=fn},URL,Request};
vm.createContext(ctx);vm.runInContext(fs.readFileSync(require.resolve('../sw.js'),'utf8')+';globalThis.inspect={range:byteRange,FILES,URLS};',ctx);
test('range parser supports start/end, open end and suffix while rejecting invalid ranges',()=>{
 const range=ctx.inspect.range;
 assert.equal(JSON.stringify(range('bytes=0-31',100)),'{"start":0,"end":31}');
 assert.equal(JSON.stringify(range('bytes=-10',100)),'{"start":90,"end":99}');
 assert.equal(JSON.stringify(range('bytes=95-',100)),'{"start":95,"end":99}');
 for(const h of ['bytes=-0','bytes=-','bytes=100-','bytes=9-3','bytes=0-1,4-5','bytes=abc-'])assert.equal(range(h,100),null);
});
test('offline pack is complete and excludes private config, build products and remote requests',()=>{
 const path=require('node:path');for(const name of ctx.inspect.FILES)assert.ok(fs.existsSync(path.join(__dirname,'..',name)));
 assert.equal(ctx.inspect.FILES.filter(f=>f.endsWith('.m4a')).length,3677);
 assert.ok(ctx.inspect.FILES.includes('tutor.js'));assert.ok(ctx.inspect.FILES.includes('licenses/ECDICT-MIT.txt'));
 assert.ok(!ctx.inspect.FILES.some(f=>/api\/|\.apk$|mobile\/|tests\//.test(f)));
});
test('service worker leaves model POST requests entirely outside cache handling',()=>{
 let handled=false;listeners.fetch({request:{method:'POST',url:'http://127.0.0.1:8802/api/local-gateway'},respondWith:()=>{handled=true;}});assert.equal(handled,false);
});
test('a new offline revision reloads every asset instead of reusing stale HTTP cache',async()=>{
 const requests=[];let installed;
 ctx.caches={open:async()=>({addAll:async batch=>requests.push(...batch)})};
 ctx.self.skipWaiting=async()=>{};
 listeners.install({waitUntil:p=>{installed=p;}});await installed;
 assert.equal(requests.length,ctx.inspect.FILES.length);
 assert.ok(requests.every(r=>r.cache==='reload'));
 assert.ok(requests.some(r=>r.url==='http://127.0.0.1:8802/model.js'));
});
test('offline reload serves the cached shell when navigation has a hash route',async()=>{
 const cached={body:'offline app shell'},matches=[];
 ctx.caches={open:async()=>({match:async url=>{matches.push(url);return cached;}})};
 for(const route of ['#home','#session','#tutor']){
  let response;
  listeners.fetch({request:{method:'GET',url:'http://127.0.0.1:8802/'+route,headers:{get:()=>null}},respondWith:p=>{response=p;}});
  assert.ok(response,'navigation must be handled offline');
  assert.equal(await response,cached);
 }
 assert.deepEqual(matches,Array(3).fill('http://127.0.0.1:8802/'));
});
