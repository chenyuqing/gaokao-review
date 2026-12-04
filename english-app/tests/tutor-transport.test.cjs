const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),{webcrypto}=require('node:crypto');
function bridge(){
 const posted=[],timers=new Map();let next=0,cleared=0;
 const ctx={crypto:webcrypto,URL,AbortSignal,window:{webkit:{messageHandlers:{tutor:{postMessage:m=>posted.push(m)}}}},
  setTimeout:fn=>{timers.set(++next,fn);return next;},clearTimeout:id=>{timers.delete(id);cleared++;}};
 vm.runInNewContext(fs.readFileSync(require.resolve('../tutor-transport.js'),'utf8')+';globalThis.T=TutorTransport',ctx);
 return {...ctx,posted,timers,cleared:()=>cleared};
}
test('native CLI timeout cancels inference, explains timeout and ignores a late response',async()=>{
 const b=bridge(),promise=b.T.request({protocol:'codex_cli'},{},new AbortController().signal);
 const rejected=assert.rejects(promise,/超时/),request=b.posted[0];
 [...b.timers.values()][0]();await rejected;
 assert.equal(b.posted[1].op,'cancel');assert.equal(b.posted[1].target,request.id);assert.equal(b.timers.size,0);
 b.window.tutorNativeEvent({id:request.id,result:{raw:'late'}});assert.equal(b.cleared(),1);
});
test('manual stop cancels exactly once and releases the pending request',async()=>{
 const b=bridge(),signal=new AbortController(),promise=b.T.request({protocol:'codex_cli'},{},signal.signal);
 const rejected=assert.rejects(promise,/已停止/);signal.abort();await rejected;
 assert.equal(b.posted.length,2);assert.equal(b.timers.size,0);
});
test('completed native request releases timeout and abort handlers',async()=>{
 const b=bridge(),signal=new AbortController(),promise=b.T.request({protocol:'codex_cli'},{},signal.signal);
 b.window.tutorNativeEvent({id:b.posted[0].id,result:{raw:'answer',format:'cli'}});
 assert.equal((await promise).raw,'answer');signal.abort();
 assert.equal(b.posted.length,1);assert.equal(b.timers.size,0);
});
