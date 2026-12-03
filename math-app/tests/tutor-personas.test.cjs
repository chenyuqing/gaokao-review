const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const math = path.resolve(__dirname, '..'), chemistry = path.resolve(math, '../chemistry-app/互动复习');
const source = root => fs.readFileSync(path.join(root, 'tutor-personas.js'), 'utf8');

test('subject bundles share persona definitions and remember independent choices', () => {
  assert.equal(source(math), source(chemistry));
  const store = new Map(), ctx = {localStorage: {getItem: k => store.get(k), setItem: (k, v) => store.set(k, v)}};
  vm.runInNewContext(source(math) + ';globalThis.P=TutorPersonas', ctx);
  assert.equal(ctx.P.load('math'), 'gentle');
  ctx.P.save('math', 'spicy'); ctx.P.save('chemistry', 'gentle');
  const reloaded = {...ctx};
  vm.runInNewContext(source(math) + ';globalThis.P=TutorPersonas', reloaded);
  assert.equal(reloaded.P.load('math'), 'spicy');
  assert.equal(reloaded.P.load('chemistry'), 'gentle');
  store.set('math', '<script>invalid</script>');
  assert.equal(reloaded.P.load('math'), 'gentle');
  assert.doesNotMatch(reloaded.P.picker(store.get('math'), false), /<script>/);
});

test('female and male personas resolve distinct bundled avatars for both subjects', () => {
  const ctx = {};
  vm.runInNewContext(source(math) + ';globalThis.P=TutorPersonas', ctx);
  for (const subject of ['math','chemistry']) {
    assert.match(ctx.P.avatar('spicy', subject), /tutor-avatar-female\.png$/);
    assert.doesNotMatch(ctx.P.avatar('gentle', subject), /female/);
    assert.equal(ctx.P.avatar('invalid', subject), ctx.P.avatar('gentle', subject));
  }
});

for (const root of [math, chemistry]) for (const protocol of ['responses', 'chat_completions', 'codex_cli']) {
  test(path.basename(root) + ': ' + protocol + ' sends only the selected persona, keeping subject and question context', async () => {
    const bodies = [], isMath = root === math;
    const ctx = vm.createContext({TextEncoder, TutorTransport: {request: async (profile, body) => {
      bodies.push(body);
      if (protocol === 'responses') return {format:'json', raw:JSON.stringify({status:'completed', output:[{type:'message', content:[{type:'output_text', text:'回答'}]}]})};
      if (!isMath && protocol === 'codex_cli') return {format:'cli', raw:JSON.stringify({content:'回答'})};
      return {format:'json', raw:JSON.stringify({choices:[{finish_reason:'stop', message:{content:'回答'}}]})};
    }}});
    vm.runInContext(source(root) + '\n' + fs.readFileSync(path.join(root, 'tutor-model.js'), 'utf8') + ';globalThis.M=' + (isMath ? 'MathTutorModel' : 'TutorModel'), ctx);
    for (const persona of ['spicy', 'gentle']) {
      const profile = {protocol, persona, model:'test'};
      const turns = [{role:'user', content:'这一步为什么成立？', context:'本题已知条件'}, {role:'assistant', content:'此前的解释', persona:'spicy'}];
      const args = [profile, turns, '当前复习页'];
      if (!isMath) args.push(new Map());
      args.push(new AbortController().signal);
      assert.equal(await ctx.M.run(...args), '回答');
      const body = bodies.at(-1), system = body.instructions || body.messages[0].content;
      assert.match(system, isMath ? /数学助教/ : /化学助教/);
      assert.match(system, /当前复习页/);
      assert.match(system, persona === 'spicy' ? /麻辣一针见血女教师/ : /温雅耐心男助教/);
      assert.doesNotMatch(system, persona === 'spicy' ? /温雅耐心男助教/ : /麻辣一针见血女教师/);
      const requestTurns = body.input || body.messages.slice(1);
      assert.match(requestTurns[0].content, /本题已知条件/);
      assert.deepEqual(Object.keys(requestTurns[1]).sort(), ['content', 'role']);
    }
  });
}

test('chemistry tool follow-ups retain the chosen personality and returned source', async () => {
  const bodies = [], ctx = vm.createContext({cards:[], byId:new Map(), courseware:{}, TutorTransport:{request:async (profile, body) => {
    bodies.push(JSON.parse(JSON.stringify(body)));
    return {format:'cli', raw:JSON.stringify(bodies.length === 1 ? {content:'', tool_calls:[{id:'call1', type:'function', function:{name:'search_cards', arguments:'{"query":"氧化物"}'}}]} : {content:'回答'})};
  }}});
  vm.runInContext(source(chemistry) + '\n' + fs.readFileSync(path.join(chemistry, 'tutor-model.js'), 'utf8') + ';globalThis.M=TutorModel', ctx);
  await ctx.M.run({protocol:'codex_cli', model:'test', persona:'spicy'}, [{role:'user', content:'查一下氧化物'}], '', new Map(), new AbortController().signal);
  assert.equal(bodies.length, 2);
  assert.equal(bodies[0].messages[0].content, bodies[1].messages[0].content);
  assert.match(bodies[1].messages[0].content, /麻辣一针见血女教师/);
  assert.equal(bodies[1].messages.at(-1).role, 'tool');
});
