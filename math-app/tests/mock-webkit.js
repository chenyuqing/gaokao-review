const failures=[],checks=[];
const check=(name,ok)=>{checks.push(name);if(!ok)failures.push(name);};
const click=s=>{const el=document.querySelector(s);if(!el)throw Error('Missing '+s);el.click();};
const fit=label=>check(label,document.documentElement.scrollWidth<=innerWidth+1);
const originalRunner=MathTutor.taskRunner;
click('[data-route="today"]');click('[data-action="go-mock"]');
check('full-paper entry',document.querySelector('.mock-hero').textContent.includes('150'));fit('lobby fits');
click('[data-action="mock-builtin"]');
check('countdown starts',document.querySelector('#mock-countdown').textContent==='120:00');
check('exam hides navigation',getComputedStyle(document.getElementById('tabbar')).display==='none');
check('solutions hidden before submit',!document.querySelector('.mock-solution'));
for(const q of MathMockPaper.questions){
 click('[data-action="mock-index"][data-number="'+q.number+'"]');fit('question '+q.number+' fits');
 if(q.correct)for(const i of q.correct)click('[data-action="mock-option"][data-index="'+i+'"]');
 else {const el=document.getElementById('mock-answer');el.value=q.type==='fill'?q.accepted[0]:'测试作答：由题中条件列式，得到结果。';el.dispatchEvent(new Event('input',{bubbles:true}));check('typing keeps same element '+q.number,el===document.getElementById('mock-answer'));}
 check('no broken question formula '+q.number,!document.querySelector('.tutor-math-error'));
}
check('all answers saved',document.getElementById('mock-count').textContent.includes('已答 19'));
click('[data-action="mock-confirm"]');click('[data-action="mock-submit"]');
check('pending score explicit',document.querySelector('.mock-score').textContent.includes('待核分'));
for(let n=1;n<=19;n++){
 click('[data-action="mock-review-index"][data-number="'+n+'"]');
 fit('review '+n+' fits');check('methodology '+n,document.querySelectorAll('.mock-method h3').length===5);check('no broken solution formula '+n,!document.querySelector('.tutor-math-error'));
}
click('[data-action="mock-review-index"][data-number="15"]');
for(const e of document.querySelectorAll('#mock-self-grade select'))e.value='0';
document.getElementById('mock-self-grade').dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));
check('manual marks labeled',document.querySelector('.mock-marking').textContent.includes('手动核分'));
click('[data-action="mock-ask"]');check('tutor context',document.querySelector('.tutor-context').textContent.includes('模拟卷第15题'));
window.handleReviewBack();check('report returns',!!document.querySelector('.mock-solution'));
click('[data-action="mock-method"]');check('knowledge linked',document.getElementById('screen').dataset.route==='learning');
click('[data-route="today"]');click('[data-action="go-mock"]');click('[data-action="mock-lobby"]');
// Exercise generation and grading transport orchestration with explicit fixtures.
let calls=0;
MathTutor.taskRunner=()=>({model:'fixture',run:async(prompt,signal)=>{
 if(signal.aborted)throw Error('已停止');
 calls++;const numbers=MathMock.BATCHES[calls-1];
 return JSON.stringify({questions:MathMockPaper.questions.filter(q=>numbers.includes(q.number))});
}});
click('[data-action="mock-generate"]');
check('generation names active question groups',document.querySelector('.mock-progress').textContent.includes('第1、2、3、4题'));
check('generation displays elapsed time',!!document.getElementById('mock-generation-elapsed'));
fit('parallel generation progress fits');
for(let i=0;i<100&&(calls<7||document.querySelector('[data-action="mock-generate"]')?.disabled);i++)await new Promise(r=>setTimeout(r,10));
check('generation completed all batches',calls===7&&!!document.querySelector('[data-action="mock-start"]'));
check('ready start button precedes new generation',!!(document.querySelector('[data-action="mock-start"]').compareDocumentPosition(document.querySelector('.mock-hero'))&Node.DOCUMENT_POSITION_FOLLOWING));
check('ready start button visible without scrolling',document.querySelector('[data-action="mock-start"]').getBoundingClientRect().bottom<innerHeight-100);
const saved=JSON.parse(localStorage.getItem('gaokao-math-progress-v2'));check('generated paper persisted',saved.mock.ready?.questions.length===19);
MathTutor.taskRunner=originalRunner;
fit('ready paper fits');
return {width:innerWidth,checks:checks.length,failures};
