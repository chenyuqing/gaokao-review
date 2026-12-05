const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const apps=[['chemistry-app/互动复习','TutorModel'],['math-app','MathTutorModel'],['english-app','EnglishTutorModel'],['english-vocab-app','VocabTutorModel'],['physics-app','PhysicsTutorModel'],['biology-app','BiologyTutorModel'],['chinese-app','ChineseTutorModel']];
const args={prompt:'两条同源染色体，一蓝一金。',explanation:'同源先分，姐妹后分。'};
const imageCall={id:'call_image',type:'function',function:{name:'generate_learning_images',arguments:JSON.stringify({images:[args]})}};
const response=(calls=[imageCall])=>({status:'completed',output:calls.map(c=>({type:'function_call',call_id:c.id,name:c.function.name,arguments:c.function.arguments}))});
const completion=(calls=[imageCall])=>({choices:[{index:0,finish_reason:'tool_calls',message:{role:'assistant',content:null,tool_calls:calls}}]});
const frame=value=>'data: '+JSON.stringify(value)+'\n\n';
function harness(){const ctx={URL,URLSearchParams,atob,AbortController,DOMException,setTimeout,clearTimeout,TextEncoder};vm.runInNewContext(fs.readFileSync('shared/tutor-images.js','utf8')+';globalThis.I=TutorImages',ctx);return ctx;}
test('chemistry reports mixed lookup/image calls directly without dispatching tools or retrying',async()=>{
 for(const protocol of ['responses','chat_completions','codex_cli']){
  const ctx=harness();let requests=0;
  const mixed=[{id:'lookup',type:'function',function:{name:'search_cards',arguments:'{"query":"甲烷"}'}},imageCall];
  ctx.TutorTransport={request:async()=>{requests++;return {format:protocol==='codex_cli'?'cli':'json',raw:JSON.stringify(protocol==='responses'?response(mixed):protocol==='codex_cli'?{tool_calls:mixed}:completion(mixed))};}};
  vm.runInNewContext(fs.readFileSync('chemistry-app/互动复习/tutor-personas.js','utf8')+'\n'+fs.readFileSync('chemistry-app/互动复习/tutor-model.js','utf8')+';globalThis.M=TutorModel',ctx);
  await assert.rejects(ctx.M.run({protocol,model:'text'},[{role:'user',content:'查阅知识卡后画图'}],'',new Map(),new AbortController().signal,true),/尚未读取查卡结果/);
  assert.equal(requests,1);
 }
});
test('chemistry returns lookup results to the model before accepting a subsequent image plan',async()=>{
 for(const protocol of ['responses','chat_completions','codex_cli']){
  const ctx=harness(),bodies=[];
  ctx.cards=[{id:'methane',name:'甲烷',q:'甲烷的空间结构',group:'有机'}];
  ctx.TutorTransport={request:async(profile,body)=>{bodies.push(JSON.parse(JSON.stringify(body)));const calls=bodies.length===1?[{id:'lookup',type:'function',function:{name:'search_cards',arguments:'{"query":"甲烷"}'}}]:[imageCall];return {format:protocol==='codex_cli'?'cli':'json',raw:JSON.stringify(protocol==='responses'?response(calls):protocol==='codex_cli'?{tool_calls:calls}:completion(calls))};}};
  vm.runInNewContext(fs.readFileSync('chemistry-app/互动复习/tutor-personas.js','utf8')+'\n'+fs.readFileSync('chemistry-app/互动复习/tutor-model.js','utf8')+';globalThis.M=TutorModel',ctx);
  const result=await ctx.M.run({protocol,model:'text'},[{role:'user',content:'查阅知识卡后画图'}],'',new Map(),new AbortController().signal,true);
  assert.equal(result.imageRequests.length,1);assert.equal(bodies.length,2);
  const lookup=protocol==='responses'?bodies[1].input.find(item=>item.type==='function_call_output'):bodies[1].messages.find(item=>item.role==='tool');
  assert.deepEqual(JSON.parse(lookup.output||lookup.content),[{id:'methane',name:'甲烷'}]);
 }
});
test('configured image tool keeps chemistry tools and never gets image endpoint credentials',()=>{
 const {I}=harness(),existing={type:'function',function:{name:'search_cards'}},body={model:'chat',messages:[],tools:[existing]};
 const withImage=I.toolBody(body,'chat_completions');assert.equal(withImage.tools.length,2);assert.equal(withImage.tools[0],existing);assert.equal(body.tools.length,1);
 const fn=withImage.tools[1].function;assert.equal(fn.name,'generate_learning_images');assert.equal(fn.strict,true);assert.equal('maxItems' in fn.parameters.properties.images,false);
 assert.deepEqual(Object.keys(fn.parameters.properties),['images']);assert.equal(JSON.stringify(withImage).includes('baseUrl'),false);
 assert.equal(I.toolBody(body,'codex_cli').tools[1].function.name,'generate_learning_images');assert.equal(I.toolBody(body,'responses').tools[1].name,'generate_learning_images');
});
test('completed Responses and Chat calls become one validated image request',()=>{
 const {I}=harness();for(const [protocol,obj] of [['responses',response()],['chat_completions',completion()]]){
  assert.deepEqual(JSON.parse(JSON.stringify(I.toolReply({format:'json',raw:JSON.stringify(obj)},protocol))),{imageRequests:[args],otherCalls:[]});
 }
});
test('streamed function arguments are assembled only after a completed response',()=>{
 const {I}=harness(),argumentsText=JSON.stringify({images:[args]}),split=argumentsText.indexOf('，');
 const raw=frame({choices:[{index:0,delta:{tool_calls:[{index:0,id:'call_image',type:'function',function:{name:'generate_learning_images',arguments:argumentsText.slice(0,split)}}]}}]})+
 frame({choices:[{index:0,delta:{tool_calls:[{index:0,function:{arguments:argumentsText.slice(split)}}]}}]})+
 frame({choices:[{index:0,delta:{},finish_reason:'tool_calls'}]})+'data: [DONE]\n\n';
 assert.equal(I.toolReply({format:'sse',raw},'chat_completions').imageRequests[0].prompt,args.prompt);
 assert.equal(I.toolReply({format:'sse',raw:frame({type:'response.completed',response:response()})},'responses').imageRequests[0].prompt,args.prompt);
 assert.throws(()=>I.toolReply({format:'sse',raw:raw.replace('data: [DONE]\n\n','')},'chat_completions'),/中断/);
 assert.throws(()=>I.toolReply({format:'sse',raw:frame({type:'response.output_item.done',item:response().output[0]})},'responses'),/中断/);
});
test('truncated, duplicate, malformed and oversized image calls never reach image generation',()=>{
 const {I}=harness();
 const invalid=[
  {...response(),status:'incomplete'},response([imageCall,imageCall]),
  response([{...imageCall,id:''}]),
  response([{...imageCall,function:{...imageCall.function,arguments:'not JSON'}}]),
  ...[{prompt:'',explanation:'说明'},{prompt:'x',explanation:'说明',baseUrl:'https://elsewhere.example'},{prompt:'x'.repeat(8001),explanation:'说明'},{prompt:'x',explanation:'x'.repeat(2001)}].map(a=>response([{...imageCall,function:{...imageCall.function,arguments:JSON.stringify({images:[a]})}}]))
 ];
 for(const object of invalid)assert.throws(()=>I.toolReply({format:'json',raw:JSON.stringify(object)},'responses'));
 const stopped=completion();stopped.choices[0].finish_reason='length';assert.throws(()=>I.toolReply({format:'json',raw:JSON.stringify(stopped)},'chat_completions'));
 const mixed=response([imageCall,{id:'lookup',function:{name:'search_cards',arguments:'{"query":"键"}'}}]);assert.equal(I.toolReply({format:'json',raw:JSON.stringify(mixed)},'responses').otherCalls.length,1);
});
test('image lists and multiple calls are not capped in Responses, Chat or CLI',()=>{
 const {I}=harness(),images=Array.from({length:35},(_,i)=>({...args,prompt:'图'+i}));
 const calls=Array.from({length:12},(_,i)=>({...imageCall,id:'image_'+i,function:{...imageCall.function,arguments:JSON.stringify({images})}}));
 for(const [protocol,format,object] of [['responses','json',response(calls)],['chat_completions','json',completion(calls)],['codex_cli','cli',{content:'',tool_calls:calls}]]){
  const parsed=I.toolReply({format,raw:JSON.stringify(object)},protocol);
  assert.equal(parsed.imageRequests.length,420);assert.equal(parsed.imageRequests.at(-1).prompt,'图34');
 }
});
test('ordinary replies and existing chemistry card calls remain on their original path',()=>{
 const {I}=harness();
 assert.equal(I.toolReply({format:'json',raw:JSON.stringify({status:'completed',output:[{type:'message',content:[{type:'output_text',text:'直接解释'}]}]})},'responses'),null);
 assert.equal(I.toolReply({format:'json',raw:JSON.stringify(response([{id:'lookup',function:{name:'search_cards',arguments:'{"query":"键"}'}}]))},'responses'),null);
 assert.equal(I.toolReply({format:'cli',raw:'{}'},'codex_cli'),null);
});
for(const [app,model] of apps)test(app+': image tools integrate with both chat protocols and stay off for normal requests',async()=>{
 const ctx=harness(),calls=[];let reply;
 ctx.TutorTransport={request:async(profile,body)=>{calls.push(body);return reply;}};
 vm.runInNewContext(fs.readFileSync(app+'/tutor-personas.js','utf8')+'\n'+fs.readFileSync(app+'/tutor-model.js','utf8')+';globalThis.M='+model,ctx);
 const signal=new AbortController().signal,turns=[{role:'user',content:'画一张示意图'}];
 const run=(profile,enabled)=>model==='TutorModel'?ctx.M.run(profile,turns,'',new Map(),signal,enabled):ctx.M.run(profile,turns,'',signal,enabled);
 for(const protocol of ['responses','chat_completions','codex_cli']){
  reply={format:protocol==='codex_cli'?'cli':'json',raw:JSON.stringify(protocol==='responses'?response():protocol==='codex_cli'?{content:'',tool_calls:[imageCall]}:completion())};
  assert.equal((await run({protocol,model:'text-model'},true)).imageRequests[0].prompt,args.prompt);
  const body=calls.at(-1),tool=body.tools.find(t=>(t.name||t.function?.name)==='generate_learning_images');assert.ok(tool);
  reply={format:protocol==='codex_cli'?'cli':'json',raw:JSON.stringify(protocol==='codex_cli'?{content:'正常解释',tool_calls:[]}:protocol==='responses'?{status:'completed',output:[{type:'message',content:[{type:'output_text',text:'正常解释'}]}]}:{choices:[{finish_reason:'stop',message:{content:'正常解释'}}]})};
  assert.equal(await run({protocol,model:'text-model'},false),'正常解释');assert.equal((calls.at(-1).tools||[]).some(t=>(t.name||t.function?.name)==='generate_learning_images'),false);
 }
});
