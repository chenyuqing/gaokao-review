const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const {webcrypto} = require('node:crypto');
const root = path.resolve(__dirname, '..'), DAY = 86400000;
const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aEj8AAAAASUVORK5CYII=';
const flush = async () => { for (let i = 0; i < 8; i++) await Promise.resolve(); };
// Real application, tutor, image and progress modules; only DOM and network are adapters.
function harness(configured = true) {
  const nodes = new Map(), listeners = {}, store = new Map(), textCalls = [], imageCalls = [];
  let now = Date.UTC(2026, 11, 7);
  const profile = {id:'test', name:'Test', baseUrl:'https://example.test/v1', model:'test', protocol:'responses'};
  for (const suffix of ['', '.images']) store.set('gaokao.chinese.tutor.profiles.v1.test' + suffix,
    JSON.stringify({active:configured?'test':null, profiles:configured?[profile]:[]}));
  const element = id => ({id, handlers:{}, open:false, dataset:{}, classList:{add(){}, remove(){}},
    addEventListener(t, fn){(this.handlers[t] ||= []).push(fn);}, querySelector(){return null;}, scrollIntoView(){},
    close(value){this.open=false;this.returnValue=value;}, innerHTML:''});
  const document = {hidden:false, body:{dataset:{}}, getElementById(id){if(!nodes.has(id))nodes.set(id,element(id));return nodes.get(id);},
    querySelector(){return null;}, addEventListener(t,fn){(listeners[t] ||= []).push(fn);}, createElement:()=>element('')};
  const deferred = (calls, signal, request) => new Promise((resolve,reject)=>calls.push({resolve,reject,signal,request}));
  const ctx = vm.createContext({URL,URLSearchParams,AbortController,DOMException,atob,crypto:webcrypto,document,
    location:{search:'?test=1',protocol:'file:'},navigator:{},Date:class extends Date{static now(){return now;}},
    localStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)},
    setTimeout:(fn,ms)=>ms>=300000?setTimeout(fn,ms):0,clearTimeout,setInterval:()=>0,scrollTo(){},
    TutorTransport:{native:true,cliAvailable:async()=>false,request:(p,b,s)=>deferred(imageCalls,s,{p,b})},
    ChineseTutorModel:{run:(p,m,c,s)=>deferred(textCalls,s,{p,m,c})},
    TutorPersonas:{load:()=> 'gentle',avatar:()=>'',get:()=>({name:'助教'}),picker:()=>''},
    TutorSettings:{fields:()=>'',bind(){}},TutorRender:{render:t=>t,bind(){}}});
  ctx.window=ctx;
  for(const name of ['content','foundations','recitation','progress','formulas','writing','foundation-ui','tutor-images','tutor','app'])
    vm.runInContext(fs.readFileSync(path.join(root,'chinese-app',name+'.js'),'utf8'),ctx);
  const screen=nodes.get('screen'), get=name=>vm.runInContext('Chinese'+name,ctx);
  async function click(kind,data){
    const target={dataset:data,closest:()=>null};
    const event={target:{closest:selector=>selector===kind?target:null}};
    for(const fn of screen.handlers.click||[])await fn(event);
    for(const fn of listeners.click||[])await fn(event);
    await flush();
  }
  return {ctx,document,screen,get,textCalls,imageCalls,
    state:()=>JSON.parse(store.get('gaokao.chinese.progress.v1.test')),
    advance:()=>{now+=2*DAY;},
    async app(action,data={}){await click('button',{action,...data});},
    async tutor(action){await click('[data-tutor]',{tutor:action});},
    async image(action){return click('[data-image-action]',{imageAction:action});},
    input(id,value){for(const fn of screen.handlers.input||[])fn({target:{id,value}});},
    async send(value='给我一点提示'){
      this.input('tutor-question',value);
      for(const fn of screen.handlers.submit||[])await fn({target:{id:'tutor-compose'},preventDefault(){}});
      await flush();
    },
    async reply(value='先找中心判断，再核对材料依据。'){textCalls.at(-1).resolve(value);await flush();},
    async fail(){textCalls.at(-1).reject(Error('service down'));await flush();},
    async imageReply(){imageCalls.at(-1).resolve({raw:JSON.stringify({data:[{b64_json:png}]})});await flush();},
    async imageFail(){imageCalls.at(-1).reject(Error('image down'));await flush();},
    resume(){document.hidden=false;for(const fn of listeners.visibilitychange)fn();}
  };
}
async function node(h,id='claim'){await h.app('node',{id});}
const exposures = h => h.state().events.filter(e=>e.type==='exposure');

test('opening the tutor without a model preserves an independent correct method answer',async()=>{
  const h=harness(false);await node(h);const q=h.get('Content').byQuestion['claim-basic'];
  await h.app('choose',{field:'answer',index:q.answer});await h.app('choose',{field:'reason',index:q.reasonAnswer});
  await h.app('ask');await h.send();assert.match(h.screen.innerHTML,/id="tutor-settings"/);
  await h.tutor('chat');await h.tutor('back');await h.app('submit');
  assert.equal(h.state().events.find(e=>e.type==='answer').hint,false);
  assert.equal(h.get('Progress').status(h.state(),'claim').independent,1);
});
for(const route of ['node','lesson','writing','recite'])test('opening tutor alone preserves '+route+' draft',async()=>{
  const h=harness();
  if(route==='node')await node(h);
  if(route==='lesson')await h.app('lesson',{id:'claim',mode:'recall'});
  if(route==='writing')await h.app('writing-open',{id:'argument'});
  if(route==='recite')await h.app('recitation-open',{id:'quanxue'});
  await h.app('ask');await h.send('   ');await h.tutor('back');
  assert.equal(exposures(h).length,0);assert.equal(h.state().foundations.events.length,0);
  assert.equal(h.state().recitations.events.length,0);
});
for(const outcome of ['failure','cancel','empty'])test(outcome+' text response never exposes a hint',async()=>{
  const h=harness();await node(h);await h.app('ask');await h.send();
  if(outcome==='failure')await h.fail();
  else if(outcome==='cancel'){await h.tutor('stop');assert.equal(h.textCalls[0].signal.aborted,true);await h.reply();}
  else await h.reply('  ');
  assert.equal(exposures(h).length,0);assert.equal(h.state().drafts['claim:basic'].hint,false);
});
test('delayed response and retry retain the original target after navigation',async()=>{
  for(const retry of [false,true]){
    const h=harness();await node(h);await h.app('ask');await h.send();if(retry)await h.fail();
    const other=h.get('Content').nodes[1].id;await node(h,other);
    if(retry){await h.app('ask');await h.tutor('retry');}
    await h.reply();
    if(!retry){assert.equal(exposures(h).length,0);await h.app('ask');}
    assert.ok(exposures(h).length);assert.ok(exposures(h).every(e=>e.nodeId==='claim'));
    assert.equal(h.state().drafts['claim:basic'].hint,true);
    assert.equal(h.state().drafts[other+':basic'].hint,false);
  }
});
for(const route of ['lesson','recite'])test('successful '+route+' answer marks its own retrieval draft',async()=>{
  const h=harness();if(route==='lesson')await h.app('lesson',{id:'claim',mode:'recall'});else await h.app('recitation-open',{id:'quanxue'});
  await h.app('ask');await h.send();await h.reply();
  assert.equal(route==='lesson'?h.state().foundations.drafts.claim.assisted:h.state().recitations.drafts.quanxue.assisted,true);
});
test('background answers wait for visibility and revisiting old answers refreshes exposure',async()=>{
  const h=harness();await node(h);await h.app('ask');await h.send();h.document.hidden=true;await h.reply();
  assert.equal(exposures(h).length,0);h.resume();assert.equal(exposures(h).length,1);
  h.advance();h.resume();assert.equal(exposures(h).length,2);
  await h.tutor('back');await h.app('ask');assert.equal(exposures(h).length,3);
});
test('opening settings does not expose previous replies while model availability is checked',async()=>{
  const h=harness();await node(h);await h.app('ask');await h.send();await h.reply();
  await h.tutor('back');h.advance();const before=exposures(h).length;
  await h.app('model-settings');assert.match(h.screen.innerHTML,/id="tutor-settings"/);
  assert.equal(exposures(h).length,before);
  await h.tutor('chat');assert.equal(exposures(h).length,before+1);
});
test('settings entry during a background text request still renders the active tutor route',async()=>{
  const h=harness();await node(h);await h.app('ask');await h.send();await h.app('route',{route:'settings'});
  await h.app('model-settings');assert.equal(h.document.body.dataset.route,'tutor');assert.match(h.screen.innerHTML,/data-tutor="stop"/);
  await h.reply();assert.equal(h.state().drafts['claim:basic'].hint,true);
});
for(const outcome of ['success','failure','cancel'])test('manual image '+outcome+' records only visible successful hints',async()=>{
  const h=harness();await node(h);await h.app('ask');h.input('tutor-question','画出论证结构');
  const pending=h.image('generate');await flush();await h.tutor('settings');const before=exposures(h).length;
  if(outcome==='success')await h.imageReply();
  else if(outcome==='failure')await h.imageFail();
  else {await h.image('stop');await h.imageReply();}
  await pending;assert.equal(exposures(h).length,before);assert.match(h.screen.innerHTML,/id="tutor-settings"/);
  await h.tutor('chat');assert.equal(h.state().drafts['claim:basic'].hint,outcome==='success');
});
test('automatic image reply keeps the text request target when another question opens',async()=>{
  const h=harness();await node(h);await h.app('ask');await h.send();
  const other=h.get('Content').nodes[1].id;await node(h,other);await h.app('ask');
  await h.reply({imageRequests:[{prompt:'论证结构',explanation:'先看论点与材料的关系。'}]});await h.imageReply();
  assert.equal(h.state().drafts['claim:basic'].hint,true);assert.equal(h.state().drafts[other+':basic'].hint,false);
});
test('native back follows recitation detail, list, home and preserves draft and result',async()=>{
  const h=harness();await h.app('recitation-open',{id:'quanxue'});h.input('recite-answer','锲而不舍');
  h.ctx.handleReviewBack();assert.equal(h.state().view.route,'recite');assert.equal(h.state().recitationId,null);
  assert.equal(h.state().recitations.drafts.quanxue.answer,'锲而不舍');
  h.ctx.handleReviewBack();assert.equal(h.state().view.route,'today');assert.equal(h.ctx.handleReviewBack(),false);
  await h.app('recitation-open',{id:'quanxue'});await h.app('recitation-submit');const saved=JSON.stringify(h.state().recitations);
  await h.app('ask');h.ctx.handleReviewBack();assert.equal(h.state().recitationId,'quanxue');
  h.ctx.handleReviewBack();assert.equal(h.state().recitationId,null);assert.equal(JSON.stringify(h.state().recitations),saved);
});
