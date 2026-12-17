// Run with --smoke-book-id=chinese and the isolated WKWebView test store.
const result=window.__smokeScriptResult={ok:false};
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const check=(ok,what)=>{if(!ok)throw Error(what)};
const frame=document.querySelector('#sample-frame');
const doc=frame.contentDocument;
const find=s=>doc.querySelector(s);
const action=(id,key='park')=>find('[data-'+key+'="'+id+'"]').click();
try {
  action('toc','do');action('open:73,4','do');
  result.games=[...doc.querySelectorAll('.park-label strong')].map(b=>b.textContent);
  check(result.games.length===8,'Game menu');
  for(let i=0;i<8;i++){
    action('play:'+i);check(find('.park-board')?.offsetHeight>180 && find('#stage').dataset.title.includes(result.games[i]),'Game '+i);
    if(i===5)check(doc.querySelectorAll('.park-team button').length===6,'stroke panels');
    action('home');
  }
  action('settings');check(find('#park-book').value==='lesson','default scope');
  action('toggle');find('.park-pool input').click();action('apply');
  await wait(330);result.audio=find('#voice').currentTime;
  check(result.audio>0,'offline sound');
  const toys=[...doc.querySelectorAll('.park-doll')];
  toys.find(b=>b.textContent!=='对').click();check(find('.park-error'),'wrong answer');
  toys.find(b=>b.textContent==='对').click();await wait(1200);
  check(find('.park-prizes i'),'claw');action('next');check(find('.retry-word'),'retry');
  action('home');action('play:3');action('accept');action('food:1');check(find('.park-cake i'),'cake');
  action('home');action('play:7');
  const target=find('.park-syllable').textContent;
  check(['huā','niǎo'].includes(target),'rail lesson');
  const pieces=target.match(/^(sh|zh|ch|.)([iu])(.+)$/u);
  for(const part of pieces.slice(1)) [...doc.querySelectorAll('.park-part')].find(b=>b.textContent===part).click();
  action('depart');await wait(1050);check(find('.park-prizes i'),'train');
  action('home');action('lesson:1','do');action('play:4');
  check(find('#stage').dataset.context.includes('日月明'),'lesson change');
  action('home');action('lesson:2','do');action('settings');
  const game=find('#park-game');game.value='2';game.dispatchEvent(new Event('change',{bubbles:true}));
  action('toggle');doc.querySelectorAll('.park-pool input')[5].click();action('apply');
  result.words=[...doc.querySelectorAll('.park-shelf b')].map(el=>el.textContent);
  check(result.words.join(' ')==='橡皮 尺子 作业本 笔袋 铅笔 转笔刀','page 76 shelf');
  action('card:5');check(find('.park-text').getAttribute('aria-label')==='转笔刀 zhuàn bǐ dāo','page 76 pinyin');
  action('page');await wait(420);result.page=find('.park-sheet img')?.naturalWidth;
  check(result.page>1000&&find('.park-sheet mark')?.offsetWidth>20,'original page');
  action('back');action('accept');action('next');check(find('.park-summary').textContent.includes('第 76 页'),'summary');
  action('home');action('lesson:0','do');
  result.viewport=[frame.clientWidth,frame.clientHeight];result.content=[doc.documentElement.scrollWidth,doc.documentElement.scrollHeight];
  check(result.content[0]<=result.viewport[0],'overflow');result.ok=true;
} catch(e){result.error=String(e);result.stack=e.stack;}
