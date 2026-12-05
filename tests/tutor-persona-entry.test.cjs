const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..');
const apps=[['math','Math'],['physics','Physics'],['biology','Biology'],['chinese','Chinese'],['english','English'],['english-vocab','Vocab'],['chemistry','']];

function harness(subject,prefix){
 const folder=subject==='chemistry'?'chemistry-app/互动复习':subject+'-app',listeners={},store=new Map();
 let markup='',renders=0,failSave=false,resolveRequest;
 const calls=[],draft={value:'未发送的问题'},settingsDraft={value:'未保存的模型配置'},name={},avatar={},tabAvatar={},note={};
 const picker={classList:{contains:c=>c==='tutor-personas-compact'},set outerHTML(value){this.html=value;}};
 const page={addEventListener(type,fn){(listeners[type]||=[]).push(fn);},querySelector(selector){return {
  '.tutor-persona-name':name,'.tutor-avatar img':avatar,'.tutor-tab-avatar':tabAvatar,
  '.tutor-personas':picker,'.tutor-personas-note':note,'#tutor-question':draft,
  '#tutor-settings input[name=name]':settingsDraft
 }[selector]||null;}};
 const ctx=vm.createContext({URL,URLSearchParams,AbortController,TextEncoder,location:{search:'?test=1'},
  document:{...page,getElementById:()=>page},page,section:'tutor',esc:value=>String(value??''),
  show(_,html){markup=html;renders++;},
  localStorage:{getItem(key){return store.get(key)??(key.includes('profiles.v1')?JSON.stringify({active:'local',profiles:[{id:'local',name:'测试模型',model:'test',baseUrl:'http://localhost:1/v1',noAuth:true,protocol:'responses'}]}):null);},setItem(k,v){if(failSave)throw Error('storage full');store.set(k,v);}},
  TutorSettings:{fields:()=>'',bind(){}},TutorRender:{render:t=>t,bind(){}},TutorTransport:{cliAvailable:async()=>false},
  [prefix+'TutorModel']:{run(profile){calls.push(profile);return new Promise(resolve=>{resolveRequest=resolve;});}}
 });
 for(const file of ['tutor-personas.js','tutor.js'])vm.runInContext(fs.readFileSync(path.join(root,folder,file),'utf8'),ctx);
 const tutor=vm.runInContext(prefix+'Tutor',ctx);
 const render=()=>{markup=tutor.view();renders++;};
 if(subject==='chemistry')tutor.open();else{tutor.mount(page,render,()=>{});tutor.open();render();}
 return {markup:()=>markup,renders:()=>renders,name,avatar,tabAvatar,draft,settingsDraft,note,calls,store,picker,
  async click(id){const target={dataset:{tutor:'persona',persona:id},closest:()=>picker};for(const fn of listeners.click||[])await fn({target:{closest:()=>target}});},
  input(value){draft.value=value;for(const fn of listeners.input||[])fn({target:{id:'tutor-question',value}});},
  submit(){return Promise.all((listeners.submit||[]).map(fn=>fn({target:{id:'tutor-compose'},preventDefault(){}})));},
  finish(){resolveRequest('完成');},failSave(){failSave=true;}
 };
}
for(const[subject,prefix]of apps){
 test(subject+': both personas are immediately available in chat; changing one keeps drafts and updates both avatars',async()=>{
  const h=harness(subject,prefix),before=h.renders();
  assert.match(h.markup(),/tutor-personas-compact/);assert.match(h.markup(),/>麻辣女教师</);assert.match(h.markup(),/>温雅男助教</);
  h.input('请保留这段草稿');await h.click('spicy');
  assert.equal(h.name.textContent,'麻辣一针见血女教师');assert.match(h.avatar.src,/tutor-avatar-female\.png$/);
  assert.equal(h.avatar.src,h.tabAvatar.src);assert(fs.existsSync(path.join(root,subject==='chemistry'?'chemistry-app/互动复习':subject+'-app',h.avatar.src)));
  assert.equal(h.draft.value,'请保留这段草稿');assert.equal(h.settingsDraft.value,'未保存的模型配置');assert.equal(h.renders(),before);
  assert.match(h.picker.html,/tutor-personas-compact/);assert([...h.store.values()].includes('spicy'));
 });
 test(subject+': active answers keep their selected persona and re-enable switching when finished',async()=>{
  const h=harness(subject,prefix);await h.click('spicy');h.input('解释这一步');const pending=h.submit();
  assert.equal(h.calls[0].persona,'spicy');assert.match(h.markup(),/data-persona="gentle"[^>]*disabled/);
  await h.click('gentle');assert.equal(h.name.textContent,'麻辣一针见血女教师');
  h.finish();await pending;await new Promise(resolve=>setImmediate(resolve));
  assert.doesNotMatch(h.markup(),/data-persona="gentle"[^>]*disabled/);await h.click('gentle');assert.equal(h.name.textContent,'温雅耐心男助教');
 });
 test(subject+': failed persistence reports the error without changing the visible persona',async()=>{
  const h=harness(subject,prefix);await h.click('gentle');h.failSave();await h.click('spicy');
  assert.equal(h.name.textContent,'温雅耐心男助教');assert.match(h.note.textContent,/无法保存人格选择/);
 });
}
