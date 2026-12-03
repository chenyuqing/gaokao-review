// Run offline with node --test chemistry-app/tests/tutor.cjs.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function tutor(request) {
  const ctx = vm.createContext({TutorTransport: {request}});
  for (const file of ['cards', 'courseware', 'tutor-personas', 'tutor-model']) {
    const source = fs.readFileSync(path.join(__dirname, '../互动复习', file + '.js'), 'utf8');
    vm.runInContext(source, ctx);
  }
  return vm.runInContext('const byId=new Map(cards.map(card => [card.id,card])); TutorModel', ctx);
}

const profile = {protocol:'codex_cli', model:'fixture'};
const call = {id:'call1', type:'function', function:{name:'read_card', arguments:'{"id":"01-01"}'}};
const cliReply = (content, calls = []) => ({format:'cli', raw:JSON.stringify({content, tool_calls:calls})});
const ask = (model, cache, signal = new AbortController().signal) =>
  model.run(profile, [{role:'user',content:'引用课件'}], '', cache, signal);

test('人格选择持久保存，异常值回退且两个头像均已随包提供', () => {
  const store = new Map(), ctx = vm.createContext({localStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)}});
  const file = path.join(__dirname, '../互动复习/tutor-personas.js');
  const load = () => vm.runInContext(fs.readFileSync(file, 'utf8') + ';TutorPersonas', vm.createContext({localStorage:ctx.localStorage}));
  const personas = load();
  assert.equal(personas.load('chem'), 'gentle');
  personas.save('chem', 'spicy');
  assert.equal(load().load('chem'), 'spicy');
  store.set('chem', '<script>invalid</script>');
  assert.equal(load().load('chem'), 'gentle');
  assert.notEqual(personas.avatar('spicy', 'chemistry'), personas.avatar('gentle', 'chemistry'));
  for (const id of ['spicy', 'gentle']) assert.ok(fs.existsSync(path.join(__dirname, '../互动复习', personas.avatar(id, 'chemistry'))));
});

for (const protocol of ['responses', 'chat_completions', 'codex_cli']) {
  test(protocol + ' 每次提问只发送当前选择的人格，并保留题目上下文', async () => {
    for (const persona of ['spicy', 'gentle']) {
      const model = tutor(async (p, body) => {
        const system = body.instructions || body.messages[0].content;
        assert.match(system, /化学助教/);
        assert.match(system, persona === 'spicy' ? /麻辣一针见血女教师/ : /温雅耐心男助教/);
        assert.doesNotMatch(system, persona === 'spicy' ? /温雅耐心男助教/ : /麻辣一针见血女教师/);
        const turns = body.input || body.messages.slice(1);
        assert.match(turns[0].content, /本题已知条件/);
        assert.deepEqual(Object.keys(turns[1]).sort(), ['content', 'role']);
        if (protocol === 'responses') return {format:'json',raw:JSON.stringify({status:'completed',output:[{type:'message',content:[{type:'output_text',text:'回答'}]}]})};
        if (protocol === 'chat_completions') return {format:'json',raw:JSON.stringify({choices:[{finish_reason:'stop',message:{content:'回答'}}]})};
        return cliReply('回答');
      });
      const turns = [{role:'user',content:'为什么？',context:'本题已知条件'},{role:'assistant',content:'历史回答',persona:'spicy'}];
      assert.equal(await model.run({...profile,protocol,persona},turns,'',new Map(),new AbortController().signal), '回答');
    }
  });
}

test('知识卡工具追问沿用本次人格与来源', async () => {
  const bodies = [];
  const model = tutor(async (p, body) => {
    bodies.push(JSON.parse(JSON.stringify(body)));
    return bodies.length === 1 ? cliReply('', [call]) : cliReply('回答');
  });
  await model.run({...profile,persona:'spicy'},[{role:'user',content:'查氧化物分类'}],'',new Map(),new AbortController().signal);
  assert.equal(bodies.length, 2);
  assert.equal(bodies[0].messages[0].content, bodies[1].messages[0].content);
  assert.match(bodies[1].messages[0].content, /麻辣一针见血女教师/);
  assert.equal(bodies[1].messages.at(-1).role, 'tool');
  assert.equal(JSON.parse(bodies[1].messages.at(-1).content).ppt[0].pages, '12–14');
});

test('未完成的事件流不能触发知识卡工具', async () => {
  const fragment = {choices:[{index:0, delta:{tool_calls:[{...call,index:0}]}, finish_reason:'tool_calls'}]};
  const raw = 'data: ' + JSON.stringify(fragment) + '\n\n';
  const model = tutor(async () => ({format:'sse', raw}));
  const cache = new Map();
  await assert.rejects(ask(model, cache), /中断/);
  assert.equal(cache.size, 0);
  assert.equal(model.parseReply(raw+'data: [DONE]\n\n', 'sse', 'chat_completions').tool_calls.length, 1);
  assert.throws(() => model.parseReply('data: {"type":"response.incomplete"}\n\n', 'sse', 'responses'));
});

test('整批校验成功后才执行，取消时丢弃已到达的工具请求', async () => {
  const cache = new Map();
  const illegal = {...call, id:'call2', function:{name:'shell', arguments:'{}'}};
  await assert.rejects(ask(tutor(async () => cliReply('', [call, illegal])), cache), /未知工具/);
  const stop = new AbortController();
  await assert.rejects(ask(tutor(async () => { stop.abort(); return cliReply('', [call]) }), cache, stop.signal), /已停止/);
  assert.equal(cache.size, 0);
});

test('中断后重试复用知识卡结果并带回准确页码', async () => {
  let writes = 0, round = 0;
  class Cache extends Map { set(k, v) { writes++; return super.set(k, v) } }
  const cache = new Cache();
  const model = tutor(async (p, body) => {
    round++;
    if (round === 1 || round === 3) return cliReply('', [call]);
    if (round === 2) throw Error('连接中断');
    const card = JSON.parse(body.messages.at(-1).content);
    assert.equal(card.ppt[0].pages, '12–14');
    return cliReply(card.name);
  });
  await assert.rejects(ask(model, cache), /中断/);
  assert.equal(await ask(model, cache), '氧化物分类');
  assert.equal(writes, 1);
});

function cardContext(id, revealed=false) {
  const ctx=vm.createContext({document:{addEventListener(){}}});
  for(const file of ['cards','courseware','activities','syllabus','tutor-context']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname,'../互动复习',file+'.js'),'utf8'),ctx);
  }
  ctx.id=id;ctx.revealed=revealed;
  return vm.runInContext('TutorContext.card(cards.find(card=>card.id===id),revealed)',ctx);
}

test('01-01 疑问携带完整题干、参考解析和准确课件页，不依赖页面是否展开答案', () => {
  for(const revealed of [false,true]) {
    const context=cardContext('01-01',revealed);
    assert.match(context.title,/选择题.*01-01.*氧化物分类/);
    assert.match(context.question,/CO 和 Al₂O₃/);
    assert.match(context.text,/CO 是不成盐氧化物/);
    assert.match(context.text,/Al₂O₃ 是两性氧化物/);
    assert.match(context.text,/12–14 页/);
    assert.match(context.text,/易错提醒/);
  }
});

for(const protocol of ['responses','chat_completions','codex_cli']) {
  test(protocol+' 将各条提问的上下文带入实际请求，切换题目不覆盖旧消息', async () => {
    const first=cardContext('01-01'),second=cardContext('01-02');
    const messages=[{role:'user',content:'为什么？',context:first.text,contextTitle:first.title},
      {role:'assistant',content:'这是上一题的讲解'},
      {role:'user',content:'这题呢？',context:second.text,contextTitle:second.title}];
    const model=tutor(async (p,body) => {
      const turns=protocol==='responses'?body.input:body.messages.slice(1);
      assert.match(turns[0].content,/01-01.*氧化物分类/);
      assert.match(turns[2].content,/01-02.*胶体的判据/);
      assert.match(turns[2].content,/20 nm/);
      assert.doesNotMatch(turns[2].content,/CO 和 Al₂O₃/);
      for(const turn of turns)assert.deepEqual(Object.keys(turn).sort(),['content','role']);
      if(protocol==='responses')return {format:'json',raw:JSON.stringify({status:'completed',output:[{type:'message',content:[{type:'output_text',text:'完成'}]}]})};
      if(protocol==='chat_completions')return {format:'json',raw:JSON.stringify({choices:[{finish_reason:'stop',message:{role:'assistant',content:'完成'}}]})};
      return cliReply('完成');
    });
    assert.equal(await model.run({...profile,protocol},messages,second.text,new Map(),new AbortController().signal),'完成');
    assert.equal(messages[0].content,'为什么？');
  });
}
