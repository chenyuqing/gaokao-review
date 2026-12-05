const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const rootPath = path.resolve(__dirname, '..');
const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aEj8AAAAASUVORK5CYII=';
function harness(subject) {
  const prefix = subject === 'biology' ? 'Biology' : 'Chinese';
  const store = new Map([['gaokao.' + subject + '.tutor.profiles.v1.test.images', JSON.stringify({active: 'a', profiles:
    ['a', 'b'].map(id => ({id, name: id, baseUrl: 'https://' + id + '.example/v1', model: 'image-model', keyRef: id}))})]]);
  const handlers = {};
  const page = {querySelector: () => null, addEventListener: (type, fn) => (handlers[type] ||= []).push(fn)};
  let resolve, reject, signal, renders = 0, markup = '';
  const ctx = vm.createContext({URL, URLSearchParams, AbortController, DOMException, atob, setTimeout, clearTimeout,
    location: {search: '?test=1'}, document: {getElementById: () => page},
    localStorage: {getItem: key => store.get(key), setItem: (key, value) => store.set(key, value)},
    TutorTransport: {cliAvailable: async () => false, request: (_, __, s) => {signal = s; return new Promise((ok, no) => {resolve = ok; reject = no; s.addEventListener('abort', () => no(Error('stopped')));});}},
    TutorPersonas: {load: () => 'gentle', avatar: () => '', get: () => ({name: '助教'}), picker: () => ''},
    TutorSettings: {fields: () => '', bind(){}}, TutorRender: {render: text => text, bind(){}}});
  for (const file of ['tutor-images.js', 'tutor.js']) vm.runInContext(fs.readFileSync(path.join(rootPath, subject + '-app', file), 'utf8'), ctx);
  const tutor = vm.runInContext(prefix + 'Tutor', ctx);
  tutor.mount(page, () => {renders++; markup = tutor.view();}, () => {});
  return {tutor, renders: () => renders, markup: () => markup, signal: () => signal,
    async image(action) {const target = {dataset: {imageAction: action}, closest: () => null}; for (const fn of handlers.click) await fn({target: {closest: selector => selector === '[data-image-action]' ? target : null}});},
    input(value) {for (const fn of handlers.input) fn({target: {id: 'tutor-question', value}});},
    changeImageGroup(value) {for (const fn of handlers.change) fn({target: {name: 'imageProfile', value}});},
    resolve: () => resolve({raw: JSON.stringify({data: [{b64_json: png}]})}), reject: () => reject(Error('service down'))};
}
for (const subject of ['biology', 'chinese']) {
  for (const outcome of ['success', 'failure', 'cancel']) test(subject + ': image ' + outcome + ' does not reconstruct open settings', async () => {
    const h = harness(subject); h.input('画一个学习示意图'); const pending = h.image('generate');
    await h.tutor.showSettings(); const renders = h.renders(); assert.match(h.markup(), /id="tutor-settings"/);
    if (outcome === 'success') h.resolve();
    else if (outcome === 'failure') h.reject();
    else await h.image('stop');
    await pending; assert.equal(h.renders(), renders);
    // Explicit group selection still refreshes the form with that group's settings.
    h.changeImageGroup('b'); assert.equal(h.renders(), renders + 1); assert.match(h.markup(), /name="imageBase"[^>]+value="https:\/\/b.example\/v1"/);
    h.tutor.handleBack(); assert.match(h.markup(), outcome === 'success' ? /generated-image/ : outcome === 'failure' ? /service down/ : /已停止/);
  });
}
