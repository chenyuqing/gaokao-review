const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
function model(result){
 const calls=[];
 const ctx={TextEncoder,AbortController,localStorage:{getItem:()=>null},TutorTransport:{request:async(p,b)=>{calls.push({p,b});return result;}}};
 vm.createContext(ctx);
 for(const name of ['tutor-personas.js','tutor-model.js'])vm.runInContext(fs.readFileSync(require.resolve('../'+name),'utf8'),ctx);
 vm.runInContext('globalThis.M=VocabTutorModel;globalThis.P=TutorPersonas',ctx);
 return {...ctx,calls};
}
test('Responses carries English instructions, current persona and each question context without unsupported parameters',async()=>{
 const m=model({raw:JSON.stringify({status:'completed',output:[{type:'message',content:[{type:'output_text',text:'Explain the sentence.'}]}]}),format:'json'});
 const p={protocol:'responses',model:'fixture',persona:'spicy',effort:'low'};
 assert.equal(await m.M.run(p,[{role:'user',content:'请解释',context:'The book that I borrowed'}],'阅读理解',new AbortController().signal),'Explain the sentence.');
 const b=m.calls[0].b;
 assert.match(b.instructions,/英语词汇助教/);assert.match(b.instructions,/女教师/);
 assert.match(b.input[0].content,/The book/);assert.equal(b.store,false);
 assert.equal(b.reasoning.effort,'low');assert.equal(b.temperature,undefined);assert.equal(b.messages,undefined);
});
test('Chat Completions and CLI use the intended envelopes and reject unfinished answers',async()=>{
 const chat=model({raw:JSON.stringify({choices:[{finish_reason:'length',message:{content:'Partial answer'}}]}),format:'json'});
 await assert.rejects(chat.M.run({protocol:'chat_completions'},[{role:'user',content:'Hi'}],'',new AbortController().signal),/中断/);
 assert.equal(chat.calls[0].b.messages[0].role,'system');
 const cli=model({raw:JSON.stringify({content:'A clear explanation.',tool_calls:[]}),format:'cli'});
 assert.equal(await cli.M.run({protocol:'codex_cli'},[{role:'user',content:'Hi'}],'',new AbortController().signal),'A clear explanation.');
 assert.equal(cli.calls[0].b.tools.length,0);
});
test('a disconnected Responses stream is not mistaken for a complete answer',async()=>{
 const m=model({raw:'data: {"type":"response.output_text.delta","delta":"Incomplete"}\n\n',format:'sse'});
 await assert.rejects(m.M.run({protocol:'responses'},[],'',new AbortController().signal),/中断/);
});
test('both English persona avatars point to bundled resources',()=>{
 const m=model();for(const id of ['spicy','gentle'])assert.ok(fs.existsSync(require('node:path').join(__dirname,'..',m.P.avatar(id))));
 assert.notEqual(m.P.avatar('spicy'),m.P.avatar('gentle'));
});
test('assistant Markdown escapes HTML and rejects executable links',()=>{
 const ctx={markdownit:require('../vendor/markdown-it-15.0.3/markdown-it.umd.min.js')};vm.createContext(ctx);
 vm.runInContext(fs.readFileSync(require.resolve('../tutor-render.js'),'utf8')+';globalThis.R=TutorRender',ctx);
 const html=ctx.R.render('<script>alert(1)</script>\n\n[x](javascript:alert(1))\n\n**Evidence**');
 assert.ok(!html.includes('<script>'));assert.ok(!html.includes('href="javascript:'));assert.ok(html.includes('<strong>Evidence</strong>'));
});
test('web transport reports HTTP 400 details and redacts keys',async()=>{
 const crypto=require('node:crypto').webcrypto;
 const ctx={window:{},crypto,URL,AbortSignal,TextEncoder,fetch:async()=>new Response(JSON.stringify({error:{message:'Unsupported input, Bearer sample-private-token',param:'input'}}),{status:400}),setTimeout,clearTimeout};
 vm.createContext(ctx);vm.runInContext(fs.readFileSync(require.resolve('../tutor-transport.js'),'utf8')+';globalThis.T=TutorTransport',ctx);
 const p={baseUrl:'https://example.test/v1',keyRef:'fixture',protocol:'responses'};await ctx.T.saveKey(p,'sample-private-token');
 await assert.rejects(ctx.T.request(p,{},new AbortController().signal),err=>err.message.includes('HTTP 400')&&err.message.includes('input')&&!err.message.includes('sample-private-token'));
});
