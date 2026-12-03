const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const script=fs.readFileSync(path.join(__dirname,'../sw.js'),'utf8');

function worker({fetch,stored,writeError=false}){
 const handlers={},items=new Map(stored?[['http://local/book-text-index.js',new Response(stored)]]:[]);
 const cache={match:async r=>items.get(r.url)?.clone(),put:async(r,v)=>{if(writeError)throw Error('quota');items.set(r.url,v.clone());}};
 const self={location:{origin:'http://local'},registration:{scope:'http://local/'},addEventListener:(name,fn)=>handlers[name]=fn};
 vm.runInNewContext(script,{self,caches:{open:async()=>cache},fetch,URL,Response});
 return {read:()=>{let response;handlers.fetch({request:new Request('http://local/book-text-index.js'),respondWith:p=>response=p});return response;},items};
}

test('online reading receives a newer index and stores it for offline use',async()=>{
 let online=true;
 const w=worker({stored:'old index',fetch:async()=>{if(!online)throw Error('offline');return new Response('new index');}});
 assert.equal(await (await w.read()).text(),'new index');
 online=false;
 assert.equal(await (await w.read()).text(),'new index');
});
test('index update failure keeps a usable offline index',async()=>{
 for(const fetch of [async()=>{throw Error('offline');},async()=>new Response('unavailable',{status:503})]){
  const w=worker({stored:'saved index',fetch});
  assert.equal(await (await w.read()).text(),'saved index');
 }
});
test('cache storage failure does not discard an available fresh index',async()=>{
 const w=worker({stored:'old index',writeError:true,fetch:async()=>new Response('new index')});
 assert.equal(await (await w.read()).text(),'new index');
});
