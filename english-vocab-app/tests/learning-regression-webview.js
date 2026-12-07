// Run in the signed Android app with RuntimeProbe; synthetic records are restored in finally.
(async()=>{
  const M=VocabModel,W=VOCAB_WORDS,$=s=>document.querySelector(s),sleep=ms=>new Promise(r=>setTimeout(r,ms));
  const backup=Object.fromEntries(Object.keys(localStorage).map(k=>[k,localStorage.getItem(k)])),realNow=Date.now;
  const result={status:'PASS',checks:[],findings:[],screens:[]};
  let seq=0;
  function check(name,ok,detail){result.checks.push({name,ok:!!ok,...(detail===undefined?{}:{detail})});if(!ok)throw Error(name);}
  const read=()=>JSON.parse(localStorage.getItem(M.KEY));
  async function route(name){location.hash=name;await sleep(320);}
  async function set(s){await route('home');const raw=JSON.stringify(s);localStorage.setItem(M.KEY,raw);window.dispatchEvent(new StorageEvent('storage',{key:M.KEY,newValue:raw}));await sleep(150);}
  async function click(sel){const e=$(sel);if(!e)throw Error('Missing '+sel);e.click();await sleep(250);}
  async function native(type,extra={}){const id=String(++seq);window.qaNativeRequest={id,type,...extra};for(let i=0;i<160;i++){await sleep(50);if(window.qaNativeReply?.id===id){window.qaNativeRequest=null;return window.qaNativeReply;}}throw Error('native timeout '+type);}
  async function screen(name){await native('state',{screenshot:name+'.png'});result.screens.push(name+'.png');}
  function spell(word){[...document.querySelectorAll('.spelling-letter')].forEach((e,i)=>{e.value=[...word].filter(c=>/[a-z]/i.test(c))[i];e.dispatchEvent(new InputEvent('input',{bubbles:true,inputType:'insertText',data:e.value}));});$('#spell-form').requestSubmit();}
  try{
    await set(M.fresh());await click('[data-action=start][data-mode=learn]');
    check('new-card-start',read().session.mode==='learn'&&read().session.ids.length===20);
    const first=read().session.ids[0],word=W.find(w=>w.id===first);
    await click('[data-action=reveal]');check('reveal-meaning',$('.meaning-panel').textContent.includes(word.translation.split('\n')[0]));
    await click('[data-action=grade][data-result=again]');
    check('forgotten-card-scheduled',read().records[first].lapses===1&&read().records[first].due>realNow());
    await route('review');await click('[data-action=weak]');
    const count=$('.result-heading').textContent.trim(),beforeRoute=location.hash;
    check('forgotten-word-listed-as-weak',!!$('[data-action=detail][data-id="'+first+'"]'));
    await click('[data-action=start][data-scope=weakWords]');
    const weak={name:'weak-list-starts-spelling',word:word.word,list:count,route:location.hash,toast:$('#toast').textContent,spellingPending:M.skill(read().records[first],'spell').pending};
    check('weak-collection-starts',location.hash==='#session'&&read().session.scope==='weakWords'&&read().session.ids.includes(first));
    check('weak-collection-labeled',document.querySelector('.session-header strong').textContent.includes('易错词'));
    result.weakCollection=weak;await screen('weak-collection-started');

    await set(M.fresh());await click('[data-action=start][data-mode=spell]');
    const spellWord=W.find(w=>w.id===read().session.ids[0]);
    spell(spellWord.word);await sleep(100);
    check('spelling-correct-feedback',read().session.feedback.result===true);
    check('spelling-answer-preserved',read().events.at(-1).answer===spellWord.word);
    await route('home');await click('[data-action=start][data-mode=listen]');
    check('separate-spelling-progress',read().pausedSessions.spell.feedback.result===true);
    const audio=$('#pronunciation');let audioEvents=[];['loadedmetadata','playing','ended','error'].forEach(x=>audio.addEventListener(x,()=>audioEvents.push(x),{once:true}));
    $('[data-action=play]').scrollIntoView({block:'center',behavior:'instant'});await sleep(350);
    const audioRect=$('[data-action=play]').getBoundingClientRect();await native('web-tap',{x:audioRect.x+audioRect.width/2,y:audioRect.y+audioRect.height/2});await sleep(1600);
    check('offline-audio-decoded-and-played',audio.readyState>=2&&audioEvents.includes('playing'),{events:audioEvents,duration:audio.duration,toast:$('#toast').textContent,src:audio.currentSrc,error:audio.error?.code});
    const listenId=read().session.ids[0];await click('[data-action=choice][data-id="'+listenId+'"]');
    check('listening-correct-feedback',read().session.feedback.result===true);
    check('recent-spelling-feedback-marks-listening-exposure',read().events.at(-1).hintUsed===true);
    await route('home');await click('[data-action=resume][data-mode=spell]');
    check('resume-spelling-feedback',read().session.feedback.result===true&&read().session.ids[0]===spellWord.id);
    await click('[data-action=next]');check('advance-clears-feedback',read().session.index===1&&!read().session.feedback);

    // An old tutor context remains in this running WebView while time passes.
    const base=realNow(),old=base-2*M.DAY;Date.now=()=>old;
    let s=M.fresh();M.start(s,W,'spell',old);s.session.ids=[spellWord.id];M.grade(s,false,old,'xxxx');s.session=null;
    await set(s);await click('[data-action=start][data-mode=spell]');await click('[data-action=ask-word]');
    check('first-tutor-entry-marks-hint',read().session.hintUsed===true);
    const initialExposure=read().records[spellWord.id].exposureAt.spell;
    Date.now=()=>base;
    // End the old attempt, equivalent to the user ending it before the next day's practice.
    s=read();s.session=null;s.pausedSessions={};await set(s);await click('[data-action=start][data-mode=spell]');
    check('delayed-attempt-starts-without-hint',read().session.hintUsed===false);
    await route('home');await click('a.nav-item[href="#tutor"]');
    const visible=$('.tutor-context strong')?.textContent;
    check('old-answer-visible-in-tutor',visible?.includes(spellWord.word),visible);
    await screen('tutor-old-answer');
    const rereadExposure=read().records[spellWord.id].exposureAt.spell;
    await route('home');await click('[data-action=resume][data-mode=spell]');spell(spellWord.word);await sleep(120);
    const after=read(),event=after.events.at(-1),skill=M.skill(after.records[spellWord.id],'spell');
    const tutor={name:'tutor-reread-counted-assisted',word:spellWord.word,visibleContext:visible,initialExposure,rereadExposure,now:base,event:{result:event.result,hintUsed:event.hintUsed},skill};
    check('reread-exposure-updated',rereadExposure===base&&rereadExposure>initialExposure);
    check('reread-keeps-weak-flag',event.hintUsed===true&&skill.pending&&skill.streak===0);
    result.tutorReread=tutor;await screen('tutor-reread-scored');
    Date.now=realNow;

    // Starred practice should include the words the user explicitly collected.
    s=M.fresh();s.records[W[0].id]={...M.record(),seen:1,stage:1,starred:true};s.records[W[1].id]={...M.record(),starred:true};
    await set(s);await route('library');await click('[data-action=filter][data-value=starred]');
    check('two-starred-words-visible',document.querySelectorAll('.word-row').length===2);
    await click('[data-action=start][data-scope=starred]');
    const star={name:'starred-unseen-word-included',listed:[W[0].word,W[1].word],queued:read().session.ids.map(id=>W.find(w=>w.id===id).word)};
    check('unseen-starred-word-included',read().session.ids.length===2&&read().session.ids.includes(W[1].id));
    result.starredCollection=star;await screen('starred-full-queue');
  }catch(e){result.status='FAIL';result.error=e.message;result.stack=e.stack;}
  finally{
    Date.now=realNow;await route('home');$('#word-dialog').close();
    for(const key of Object.keys(localStorage))localStorage.removeItem(key);
    for(const [key,value] of Object.entries(backup))localStorage.setItem(key,value);
    window.dispatchEvent(new StorageEvent('storage',{key:M.KEY,newValue:backup[M.KEY]||null}));await sleep(150);
    result.restored=JSON.stringify(Object.fromEntries(Object.keys(localStorage).sort().map(k=>[k,localStorage.getItem(k)])))===JSON.stringify(Object.fromEntries(Object.keys(backup).sort().map(k=>[k,backup[k]])));
    window.qaResult=JSON.stringify(result);
  }
})();
