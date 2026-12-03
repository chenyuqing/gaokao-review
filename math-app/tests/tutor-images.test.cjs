const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const requests=[],context={TutorTransport:{native:true,pageImage:async src=>{requests.push(src);return {dataUrl:'data:image/webp;base64,'+Buffer.from(src).toString('base64')};}},TextEncoder};
vm.runInNewContext(fs.readFileSync(require.resolve('../tutor-personas.js'),'utf8')+'\n'+fs.readFileSync(require.resolve('../tutor-model.js'),'utf8')+';globalThis.M=MathTutorModel',context);const M=context.M,signal=new AbortController().signal;
const message=n=>({role:'user',content:'解释这道题',context:'书页 '+n,image:{src:'book/pages/'+String(n).padStart(3,'0')+'.webp'}});
test('Responses and Chat Completions attach the exact page alongside text',async()=>{
 for(const protocol of ['responses','chat_completions']){const m=message(7),b=await M.buildBody({protocol,model:'test'},[m],'集合',signal),turn=(b.input||b.messages.slice(1))[0];assert.equal(turn.content[0].type,protocol==='responses'?'input_text':'text');const part=turn.content[1];const data=protocol==='responses'?part.image_url:part.image_url.url;assert.equal(Buffer.from(data.split(',')[1],'base64').toString(),'book/pages/007.webp');assert.equal(part.type,protocol==='responses'?'input_image':'image_url');assert.match(turn.content[0].text,/书页 7/);}
});
test('image history retains the latest three snapshots and never substitutes current page',async()=>{
 const messages=[message(7),message(8),message(9),message(10)];messages[0].imageData='old';const body=await M.buildBody({protocol:'responses',model:'test'},messages,'书页10',signal);assert.equal(typeof body.input[0].content,'string');assert.match(body.input[0].content,/图片已省略/);assert.equal(messages[0].imageData,undefined);assert.equal(body.input.slice(1).filter(m=>m.content[1].type==='input_image').length,3);assert.match(body.input[1].content[1].image_url,/base64/);
});
test('text-only requests remain text and image failures stop sending',async()=>{
 const b=await M.buildBody({protocol:'responses',model:'test'},[{role:'user',content:'提问',context:'原题'}],'',signal);assert.equal(typeof b.input[0].content,'string');
 await assert.rejects(M.buildBody({protocol:'responses',model:'test'},[{...message(7),image:{src:'https://example.com/page'}}],'',signal),/路径无效/);
 const stop=new AbortController();stop.abort();await assert.rejects(M.buildBody({protocol:'responses',model:'test'},[message(7)],'',stop.signal),/已停止/);
});
test('replacement lecture images preserve the innovation source and reject path traversal',async()=>{
 const m={...message(107),image:{src:'book/innovation/pages/107.webp'}};
 const b=await M.buildBody({protocol:'chat_completions',model:'group/steady-1'},[m],'创新版书页101',signal);
 assert.equal(Buffer.from(b.messages[1].content[1].image_url.url.split(',')[1],'base64').toString(),m.image.src);
 await assert.rejects(M.buildBody({protocol:'responses',model:'test'},[{...m,image:{src:'book/innovation/pages/../107.webp'}}],'',signal),/路径无效/);
});
test('changing a valid source never reuses image bytes cached for a different page',async()=>{
 const m=message(7);
 await M.buildBody({protocol:'responses',model:'test'},[m],'',signal);
 m.image={src:'book/innovation/pages/107.webp'};
 const body=await M.buildBody({protocol:'responses',model:'test'},[m],'',signal);
 assert.equal(Buffer.from(body.input[0].content[1].image_url.split(',')[1],'base64').toString(),m.image.src);
});
test('Codex CLI receives the exact page image and an empty application tool list',async()=>{
 const m=message(7),body=await M.buildBody({protocol:'codex_cli',model:'gpt-6.1-sol'},[m],'当前教材',signal);
 assert.equal(body.tools.length,0);
 assert.equal(body.messages[1].content[1].type,'image_url');
 assert.equal(Buffer.from(body.messages[1].content[1].image_url.url.split(',')[1],'base64').toString(),m.image.src);
 assert.match(body.messages[0].content,/数学助教/);
});
test('Codex CLI accepts a completed application reply and rejects empty or unrequested tool output',async()=>{
 const ctx={TextEncoder,TutorTransport:{request:async()=>({format:'cli',raw:JSON.stringify(ctx.reply)})}};
 vm.runInNewContext(fs.readFileSync(require.resolve('../tutor-personas.js'),'utf8')+'\n'+fs.readFileSync(require.resolve('../tutor-model.js'),'utf8')+';globalThis.M=MathTutorModel',ctx);
 const profile={protocol:'codex_cli',model:'gpt-6.1-sol'},turns=[{role:'user',content:'提问'}];
 ctx.reply={content:'完整回答',tool_calls:[]};
 assert.equal(await ctx.M.run(profile,turns,'',signal),'完整回答');
 for(const reply of [{content:'',tool_calls:[]},{content:'未批准工具',tool_calls:[{name:'shell'}]},{choices:[{message:{content:'旧格式'},finish_reason:'stop'}]}]){
  ctx.reply=reply;await assert.rejects(()=>ctx.M.run(profile,turns,'',signal),/完整回答/);
 }
});
