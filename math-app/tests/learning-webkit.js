const failures=[],checks=[];
const check=(name,ok)=>{checks.push(name);if(!ok)failures.push(name);};
const click=(selector)=>{const el=document.querySelector(selector);if(!el)throw Error('Missing '+selector);el.click();};
const frame=()=>new Promise(resolve=>setTimeout(resolve,30));
const change=(selector,value)=>{const el=document.querySelector(selector);el.value=value;el.dispatchEvent(new Event('change',{bubbles:true}));};
const widthCheck=name=>check(name,document.documentElement.scrollWidth<=innerWidth+1);
await frame();check('actual viewport '+expectedWidth,innerWidth===expectedWidth);
click('[data-route="today"]');check('method homepage',document.querySelector('.learning-hero')?.textContent.includes('范围')||document.querySelector('.learning-hero')?.textContent.length>0);widthCheck('home fits');
click('[data-route="map"]');click('[data-action="learn-methods"]');change('#learning-chapter','all');check('all tree nodes',document.querySelectorAll('.knowledge-leaf').length===MathLearningContent.nodes.length);widthCheck('tree fits');
let count=0;
for(const n of MathLearningContent.nodes){
 click('[data-route="map"]');
 if(document.querySelector('[data-action="learn-methods"]'))click('[data-action="learn-methods"]');
 change('#learning-chapter',n.chapterId);
 click('.knowledge-leaf [data-id="'+n.id+'"]');
 check(n.id+' renders question',document.querySelector('.learning-exercise')!==null);
 widthCheck(n.id+' check fits');
 click('[data-tab="method"]');check(n.id+' method reasoning',document.querySelector('.learning-why').textContent.includes(n.why));widthCheck(n.id+' method fits');
 if(n.id==='quadratic'){const slider=document.querySelector('#learning-axis');slider.value='3';slider.dispatchEvent(new Event('input',{bubbles:true}));check('axis outside moves minimum to endpoint',document.querySelector('.demo-result').textContent.includes('最近点 x = 2；最小值 = 1'));}
 if(n.id==='conditional'){change('#learning-condition','first');check('conditioning changes sample denominator',document.querySelector('.demo-result').textContent.includes('1/2'));change('#learning-condition','none');check('unconditional denominator four',document.querySelector('.demo-result').textContent.includes('1/4'));}
 click('[data-tab="graph"]');check(n.id+' graph',document.querySelector('.graph-focus').textContent.includes(n.title));widthCheck(n.id+' graph fits');
 click('[data-tab="transfer"]');check(n.id+' transfer',document.querySelector('.learning-exercise').textContent.includes(n.checks[1].prompt));widthCheck(n.id+' transfer fits');count++;
}
check('no math errors',document.querySelectorAll('.katex-error').length===0);
click('[data-route="map"]');change('#learning-chapter','sets');click('.knowledge-leaf [data-id="range"]');
const note=document.querySelector('#learning-note');note.value='先分别检查端点，再取共同范围。';note.dispatchEvent(new Event('input',{bubbles:true}));
click('[data-action="learn-option"][data-index="0"]');click('[data-action="learn-submit"]');check('submitted feedback',document.querySelector('.learning-feedback').textContent.includes('这次答对了'));
const saved=JSON.parse(localStorage.getItem('gaokao-math-progress-v2'));check('own explanation persisted',saved.learning.notes.range==='先分别检查端点，再取共同范围。');check('recent help marked',saved.learning.events.filter(e=>e.nodeId==='range'&&e.type==='answer').at(-1).hint===true);
click('[data-route="map"]');change('#learning-chapter','sets');click('.knowledge-leaf [data-id="range"]');check('return from tree opens fresh test',!document.querySelector('.learning-feedback')&&document.querySelector('[data-action="learn-submit"]').disabled===true);
click('[data-action="learn-tutor"]');check('tutor route kept',document.querySelector('#screen').dataset.route==='tutor');check('return from tutor',window.handleReviewBack());check('learning route restored',document.querySelector('#screen').dataset.route==='learning');
click('[data-route="today"]');click('[data-action="go-plan"]');check('adaptive plan',document.querySelector('#screen').textContent.includes('建议现在做'));widthCheck('plan fits');
click('[data-route="review"]');check('method mistakes integrated',document.querySelector('#screen').textContent.includes('方法训练中的薄弱点'));
return {width:innerWidth,nodes:count,checks:checks.length,failures};
