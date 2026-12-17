// For LivebookStudio --smoke-js with the built-in English book.
const result = window.__smokeScriptResult = {ok:false};
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const check = (condition, label) => { if (!condition) throw Error(label); };
try {
  const doc = document.getElementById('sample-frame').contentDocument;
  const el = s => doc.querySelector(s);
  const label = () => document.getElementById('tutor-context-label').textContent;
  const seek = t => {
    el('#seek').value = t;
    el('#seek').dispatchEvent(new Event('input'));
  };
  const select = el('#unitSelect');
  select.value = '6';
  select.dispatchEvent(new Event('change', {bubbles:true}));
  await wait(500);
  seek(38);
  check(!el('#film').hidden && el('#captions').textContent.includes('sugar'), 'Plant film');
  el('#play').click();
  await wait(900);
  result.voice = el('#narration').currentTime;
  check(!el('#narration').paused && result.voice>38, 'Plant narration');
  el('#play').click();
  el('#toLesson').click();
  document.getElementById('btn-sample-tutor').click();
  await wait(450);
  result.plant = label();
  check(result.plant.includes('Within a plant') && doc.querySelectorAll('.pin').length===5,'Plant map');
  el('[data-book="104"]').click();
  await wait(350);
  result.tea = label();
  check(result.tea.includes('cup of tea') && doc.querySelectorAll('.pin').length===3,'Tea map');
  el('#source').click();
  await wait(400);
  result.spread = label();
  check(result.spread.includes('104–105'),'Tea spread');
  doc.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true}));
  await wait(400);
  result.next = label();
  result.blanks = doc.querySelectorAll('.unit-blank').length;
  check(result.next.includes('106–107') && result.blanks===8,'Contrast table');
  document.getElementById('tutor-collapse').click();
  el('#toFilm').click();
  await wait(400);
  seek(56.9);
  result.caption = el('#captions').textContent;
  check(!el('#film').hidden && result.caption.includes('biscuits'),'Tea film');
  result.ok=true;
} catch (e) {
  result.error=String(e);
}
