const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..');
const subjects=[['chinese','chinese-app','ChineseTutorModel','语文助教'],['biology','biology-app','BiologyTutorModel','生物助教'],['math','math-app','MathTutorModel','数学助教'],['chemistry','chemistry-app/互动复习','TutorModel','化学助教'],['physics','physics-app','PhysicsTutorModel','物理助教'],['english','english-app','EnglishTutorModel','英语助教'],['vocab','english-vocab-app','VocabTutorModel','英语词汇助教']];
const source=(folder,name)=>fs.readFileSync(path.join(root,folder,name),'utf8');
let reference;
for(const [id,folder,model,title] of subjects){
 test(`${id}: exactly two consistent personas, valid bundled avatars and persistent choice`,()=>{
  const store=new Map(),ctx={localStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)}};
  vm.runInNewContext(source(folder,'tutor-personas.js')+';globalThis.P=TutorPersonas',ctx);
  const definitions=JSON.stringify(['spicy','gentle'].map(x=>ctx.P.get(x)));
  if(reference)assert.equal(definitions,reference);else reference=definitions;
  const picker=ctx.P.picker('spicy',false);assert.equal((picker.match(/data-persona=/g)||[]).length,2);
  assert.match(picker,/麻辣一针见血女教师/);assert.match(picker,/温雅耐心男助教/);
  for(const persona of ['spicy','gentle']){
   assert.ok(fs.statSync(path.join(root,folder,ctx.P.avatar(persona,id))).size>1000);
   ctx.P.save(id,persona);const restored={localStorage:ctx.localStorage};vm.runInNewContext(source(folder,'tutor-personas.js')+';globalThis.P=TutorPersonas',restored);assert.equal(restored.P.load(id),persona);
  }
  assert.notEqual(ctx.P.avatar('spicy',id),ctx.P.avatar('gentle',id));
 });
 for(const protocol of ['responses','chat_completions','codex_cli'])test(`${id}: ${protocol} sends selected persona and current context`,async()=>{
  const bodies=[],ctx=vm.createContext({TextEncoder,TutorTransport:{request:async(profile,body)=>{
   bodies.push(body);
   if(protocol==='responses')return {format:'json',raw:JSON.stringify({status:'completed',output:[{type:'message',content:[{type:'output_text',text:'回答'}]}]})};
   if(id==='chemistry'&&protocol==='codex_cli')return {format:'cli',raw:JSON.stringify({content:'回答'})};
   return {format:'json',raw:JSON.stringify({choices:[{finish_reason:'stop',message:{content:'回答'}}]})};
  }}});
  vm.runInContext(source(folder,'tutor-personas.js')+'\n'+source(folder,'tutor-model.js')+`;globalThis.M=${model}`,ctx);
  for(const persona of ['spicy','gentle']){
   const args=[{protocol,persona,model:'test'},[{role:'user',content:'请解释条件',context:'题目条件'},{role:'assistant',content:'旧的讲解',persona:persona==='spicy'?'gentle':'spicy'}],'当前复习页'];
   if(id==='chemistry')args.push(new Map());args.push(new AbortController().signal);
   assert.equal(await ctx.M.run(...args),'回答');const b=bodies.at(-1),sys=b.instructions||b.messages[0].content;
   assert.ok(sys.includes(title));assert.match(sys,/当前复习页/);
   assert.ok(sys.includes(persona==='spicy'?'麻辣一针见血女教师':'温雅耐心男助教'));
   assert.ok(!sys.includes(persona==='spicy'?'温雅耐心男助教':'麻辣一针见血女教师'));
   const turns=b.input||b.messages.slice(1);assert.match(turns[0].content,/题目条件/);assert.deepEqual(Object.keys(turns[1]).sort(),['content','role']);
  }
 });
}
