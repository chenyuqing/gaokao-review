const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {webcrypto} = require('node:crypto');
const root = path.resolve(__dirname, '..');
const DAY = 86400000, T = Date.UTC(2026, 11, 5);
// Real app handlers and progress modules; the DOM adapter counts page replacements.
function harness(subject) {
  const prefix = subject === 'biology' ? 'Biology' : 'Chinese';
  const folder = path.join(root, subject + '-app');
  const nodes = new Map(), listeners = {}, store = new Map();
  let now = T, renders = 0, modal = null;
  function element(id) {
    const handlers = {};
    return {id, handlers, open: false, dataset: {}, classList: {add(){}, remove(){}},
      addEventListener(type, fn) {(handlers[type] ||= []).push(fn);},
      querySelector() {return null;}, scrollIntoView(){},
      close(value) {this.open = false; this.returnValue = value;},
      set innerHTML(value) {this.html = value; if (id === 'screen') renders++;}, get innerHTML() {return this.html;}};
  }
  const document = {hidden: false, body: {dataset: {}},
    getElementById(id) {if (!nodes.has(id)) nodes.set(id, element(id)); return nodes.get(id);},
    querySelector(selector) {return selector === 'dialog.image-lightbox[open]' && modal?.open ? modal : null;},
    addEventListener(type, fn) {(listeners[type] ||= []).push(fn);}, createElement: () => element('')};
  const ctx = vm.createContext({console, crypto: webcrypto, URLSearchParams, document,
    Date: class extends Date {static now() {return now;}},
    location: {search: '?test=1', protocol: 'file:'}, navigator: {},
    localStorage: {getItem: key => store.get(key), setItem: (key, value) => store.set(key, value)},
    setTimeout: () => 0, clearTimeout(){}, setInterval: () => 0, scrollTo(){},
    TutorTransport: {native: true}});
  ctx.window = ctx;
  for (const name of ['content', ...(subject === 'biology' ? ['study-data', 'study-model'] : []), 'foundations', ...(subject === 'chinese' ? ['recitation'] : []), 'progress', 'formulas', 'writing', 'foundation-ui']) {
    vm.runInContext(fs.readFileSync(path.join(folder, name + '.js'), 'utf8'), ctx);
  }
  if (subject === 'biology') vm.runInContext(fs.readFileSync(path.join(folder, 'study-ui.js'), 'utf8'), ctx);
  let goBack;
  ctx[prefix + 'Tutor'] = {avatar: () => '', mount: (_, __, back) => {goBack = back;}, view: () => '',
    open: (_, route) => {ctx.tutorReturn = route;}, returnRoute: () => ctx.tutorReturn, handleBack: () => goBack()};
  ctx.BiologyLabs = {handle: () => false, click: () => false, stop(){}, mount(){}, list: () => '', view: () => ''};
  vm.runInContext(fs.readFileSync(path.join(folder, 'app.js'), 'utf8'), ctx);
  const get = name => vm.runInContext(prefix + name, ctx);
  const screen = nodes.get('screen');
  return {ctx, document, nodes, get, screen,
    state: () => JSON.parse(store.get('gaokao.' + subject + '.progress.v1.test')),
    advance: () => {now += 2 * DAY;}, renders: () => renders,
    async click(action, data = {}) {const button = {dataset: {action, ...data}}; for (const f of listeners.click) await f({target: {closest: () => button}});},
    input(id, value) {for (const f of screen.handlers.input) f({target: {id, value}});},
    resume() {document.hidden = false; for (const f of listeners.visibilitychange) f();},
    methodOpen() {for (const f of screen.handlers.toggle) f({target: {id: 'method-panel', open: true}});},
    imageModal() {modal = element('image'); modal.open = true; return modal;}
  };
}
async function answer(h) {
  const s = h.state(), q = h.get('Content').byQuestion[s.drafts[s.view.nodeId + ':' + s.view.mode].questionId];
  await h.click('choose', {field: 'answer', index: q.answer});
  await h.click('choose', {field: 'reason', index: q.reasonAnswer});
  await h.click('submit');
}
for (const subject of ['biology', 'chinese']) {
  const id = subject === 'biology' ? 'meiosis' : 'claim';
  test(subject + ': stale answer resume and explicit redo cannot award delayed mastery', async () => {
    for (const foreground of [true, false]) {
      const h = harness(subject); await h.click('node', {id}); await answer(h);
      const original = h.state().events.find(e => e.type === 'answer');
      h.advance(); if (foreground) h.resume(); await h.click('again'); await answer(h);
      const s = h.state(), status = h.get('Progress').status(s, id, T + 2 * DAY);
      assert.equal(status.lastHinted, true); assert.equal(status.delayed, 0); assert.equal(status.stage, 0);
      assert.deepEqual(s.events.find(e => e.id === original.id), original);
    }
  });
  test(subject + ': untouched method and concept drafts survive resume without exposure or page replacement', async () => {
    const h = harness(subject); await h.click('node', {id}); h.input('work', '未看答案的独立思路');
    let renders = h.renders(); h.advance(); h.resume();
    assert.equal(h.renders(), renders); assert.equal(h.state().drafts[id + ':basic'].work, '未看答案的独立思路');
    assert.equal(h.state().events.length, 0); await answer(h); assert.equal(h.state().events.find(e => e.type === 'answer').hint, false);
    await h.click('lesson', {id, mode: 'recall'}); h.input('concept-answer', '未看参考的概念解释');
    renders = h.renders(); h.advance(); h.resume();
    assert.equal(h.renders(), renders); assert.equal(h.state().foundations.drafts[id].assisted, false);
    assert.equal(h.state().foundations.events.length, 0); assert.equal(h.state().foundations.drafts[id].answer, '未看参考的概念解释');
  });
  test(subject + ': reopened writing reference marks a new transfer draft as assisted', async () => {
    const h = harness(subject); await h.click('node', {id}); await answer(h);
    await h.click('writing'); h.input('writing-original', '独立原稿'); await h.click('writing-reveal');
    await h.click('node', {id, mode: 'transfer'}); await answer(h);
    h.advance(); await h.click('node', {id, mode: 'transfer'});
    assert.equal(h.state().drafts[id + ':transfer'].hint, false);
    await h.click('writing'); await h.click('node', {id, mode: 'transfer'}); await answer(h);
    assert.equal(h.get('Progress').status(h.state(), id, T + 2 * DAY).lastHinted, true);
  });
  test(subject + ': foreground exposure covers open methods, explanations and writing without rebuilding the page', async () => {
    for (const route of ['method', 'lesson', 'writing']) {
      const h = harness(subject); await h.click('node', {id});
      if (route === 'method') {
        // The adapter only needs the insert-before hint target for this native toggle event.
        h.screen.querySelector = selector => selector === '.question-actions' ? {before(){}} : null;
        h.methodOpen();
      }
      if (route === 'lesson') await h.click('lesson', {id});
      if (route === 'writing') {await h.click('writing'); h.input('writing-original', '原稿'); await h.click('writing-reveal'); h.input('writing-revision', '正在修改');}
      const renders = h.renders(); h.advance(); h.resume();
      assert.equal(h.renders(), renders); assert.equal(h.state().events.at(-1).at, T + 2 * DAY);
      if (route === 'lesson') assert.equal(h.state().foundations.events.at(-1).at, T + 2 * DAY);
      if (route === 'writing') assert.equal(h.state().writing[id].revision, '正在修改');
    }
  });
  test(subject + ': resumed concept feedback preserves sealed original but its redo is assisted', async () => {
    const h = harness(subject); await h.click('lesson', {id, mode: 'recall'});
    h.input('concept-answer', '独立回忆原稿'); await h.click('recall-reveal');
    h.advance(); h.resume(); await h.click('recall-grade', {grade: 'good'});
    const original = h.state().foundations.events.find(e => e.type === 'answer');
    assert.equal(original.assisted, false); assert.equal(original.at, T);
    await h.click('recall-again'); h.input('concept-answer', '反馈后订正'); await h.click('recall-reveal'); await h.click('recall-grade', {grade: 'good'});
    const answers = h.state().foundations.events.filter(e => e.type === 'answer');
    assert.equal(answers[1].assisted, true); assert.equal(h.get('Foundations').status(h.state(), id, T + 2 * DAY).independent, 1);
  });
  test(subject + ': Android back closes image first, preserves confirmation cancellation and then returns', async () => {
    const h = harness(subject); await h.click('node', {id}); await h.click('ask');
    assert.equal(h.state().view.route, 'tutor'); const modal = h.imageModal();
    assert.equal(h.ctx.handleReviewBack(), true); assert.equal(modal.open, false); assert.equal(h.state().view.route, 'tutor');
    const confirm = h.nodes.get('confirm-dialog'); confirm.open = true;
    h.ctx.handleReviewBack(); assert.equal(confirm.returnValue, 'cancel'); assert.equal(h.state().view.route, 'tutor');
    h.ctx.handleReviewBack(); assert.equal(h.state().view.route, 'node');
  });
}
test('chinese: recitation foreground and explicit redo remain corrections after two days', async () => {
  for (const foreground of [true, false]) {
    const h = harness('chinese'), item = h.get('Recitation').items[0];
    await h.click('recitation-open', {id: item.id}); h.input('recite-answer', item.text); await h.click('recitation-submit');
    h.advance(); if (foreground) h.resume(); await h.click('recitation-again'); h.input('recite-answer', item.text); await h.click('recitation-submit');
    const s = h.state(), status = h.get('Recitation').status(s, item.id, T + 2 * DAY);
    assert.equal(s.recitations.events.filter(e => e.type === 'answer').at(-1).assisted, true);
    assert.equal(status.independent, 1); assert.equal(status.stage, 0);
  }
});
for (const subject of ['biology', 'chinese']) {
  const id = subject === 'biology' ? 'meiosis' : 'claim';
  test(subject + ': genuine next-day retrieval still advances the schedule', async () => {
    const h = harness(subject); await h.click('node', {id}); await answer(h);
    await h.click('route', {route: 'today'}); h.advance(); h.resume();
    await h.click('node', {id, mode: 'transfer'}); await answer(h);
    const status = h.get('Progress').status(h.state(), id, T + 2 * DAY);
    assert.equal(status.lastHinted, false); assert.equal(status.delayed, 1); assert.equal(status.stage, 1);
  });
  test(subject + ': unrevealed writing resume never adds a hint or loses the original', async () => {
    const h = harness(subject); await h.click('node', {id}); await h.click('writing'); h.input('writing-original', '未看参考的表达');
    const renders = h.renders(); h.advance(); h.resume();
    assert.equal(h.state().events.length, 0); assert.equal(h.state().writing[id].original, '未看参考的表达'); assert.equal(h.renders(), renders);
  });
  test(subject + ': a sealed concept original survives export/import before delayed self-assessment', () => {
    const h = harness(subject), P = h.get('Progress'), F = h.get('Foundations'), s = P.fresh();
    F.draft(s, id, T).answer = '我独立回忆的原稿'; F.reveal(s, id, T); F.expose(s, id, T);
    const restored = P.normalize(JSON.parse(JSON.stringify(s)));
    F.expose(restored, id, T + 2 * DAY); const event = F.submit(restored, id, 'good', T + 2 * DAY);
    assert.equal(event.assisted, false); assert.equal(event.at, T); assert.equal(event.answer, '我独立回忆的原稿');
    assert.equal(F.status(restored, id, T + 2 * DAY).independent, 1);
  });
}
test('chinese: an unfinished recitation resumes without hints or rebuilding input', async () => {
  const h = harness('chinese'), item = h.get('Recitation').items[0];
  await h.click('recitation-open', {id: item.id}); h.input('recite-answer', '还在默写');
  const renders = h.renders(); h.advance(); h.resume();
  assert.equal(h.renders(), renders); assert.equal(h.state().recitations.events.length, 0);
  assert.equal(h.state().recitations.drafts[item.id].answer, '还在默写'); assert.equal(h.state().recitations.drafts[item.id].assisted, false);
});
