(function(root){
'use strict';
function create({state,head,btn,section,esc,go,save,announce,refresh,openTutor,openMethod}){
 const M=root.MathMock,s=state.mock,types={single:'单项选择',multiple:'多项选择',fill:'填空',written:'解答题'};
 let generating=null,grading=null,error='',confirm=false,reportId=null,reviewNumber=1;
 let generationStarted=0,generationJobs=new Map();
 const markdown=t=>BookRender.render({markdown:String(t||'')});
 const running=()=>Boolean(s.active&&!s.active.submittedAt);
 const report=()=>s.history.find(a=>a.id===reportId)||s.history.at(-1);
 const update=()=>{save();refresh();};
 const date=t=>new Date(t).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false});
 const clock=t=>Math.floor(t/60).toString().padStart(2,'0')+':'+(t%60).toString().padStart(2,'0');
 const count=a=>a.paper.questions.filter(q=>M.answered(a,q)).length;
 const status=()=>error?`<div class="mock-error" role="alert">${esc(error)}${btn('mock-settings','检查模型设置','text-button')}</div>`:'';
 function generationDetails(){
  const labels={generating:'正在生成题目与解析',validating:'正在校验内容',repairing:'正在修正本组内容',failed:'本组未完成，进度已保留'};
  return `<p>本次已用 <span id="mock-generation-elapsed">${clock(Math.floor((Date.now()-generationStarted)/1000))}</span></p>`+
   [...generationJobs.values()].filter(j=>j.phase!=='complete').map(j=>`<p>第${j.numbers.join('、')}题 · ${labels[j.phase]}</p>`).join('');
 }
 function lobby(){
  const done=s.draft?.questions.length||0;
  return head('助教出卷 · 计时 · 评分 · 方法复盘','高考模拟卷','go-today')+
   (s.ready&&!generating?section('助教已出好的试卷',`<article class="mock-ready"><h3>${esc(s.ready.title)}</h3><p>已完成19/19题 · 150分 · 120分钟</p>${btn('mock-start','开始这套卷','primary-button')}<p class="fine-print">点击开始后才计时。AI原创题及答案可能有误；成绩用于复习参考。</p></article>`):'')+
   `<section class="mock-hero"><p class="eyebrow">一次完整练习，从审题到复盘</p><h2>把方法放进<br>一张试卷里</h2><div class="mock-facts"><span><strong>150</strong>分</span><span><strong>120</strong>分钟</span><span><strong>19</strong>题</span></div><p>8道单选 · 3道多选 · 3道填空 · 5道解答题</p>${btn('mock-generate',generating?'助教正在出卷…':done&&done<19?'继续生成这套试卷':'让助教出一套新卷','primary-button full-button',generating?'disabled':'')}${btn('mock-builtin','直接开始内置原创卷','secondary-button full-button',generating?'disabled':'')}<p class="fine-print">出卷使用你已配置的模型；生成完整试卷后再开始计时。内置卷可立即离线作答。</p></section>`+
   (generating||done&&done<19?`<section class="mock-progress" role="status"><strong>${generating?'正在生成并核对题目':'出卷进度已保存'} · ${done}/19</strong><progress max="19" value="${done}"></progress>${generating?generationDetails():''}<p>题干、参考解答、评分点和方法分析会一起保存。网络中断后可继续当前题组。</p>${generating?btn('mock-stop-generation','停止生成，保留进度','secondary-button'):''}</section>`:'')+status()+
   section('作答与评分说明',`<ol class="mock-rules"><li>计时从开始作答算起；锁屏、切换后台和重开应用均继续计时，到时自动交卷。</li><li>选择题按本卷答案本地判分。多选全对6分；不含错误项时，每个正确选项得6÷正确选项数分；选错得0分。</li><li>填空先核对已列写法，其他写法交助教判断等价性；解答题按步骤给AI参考分，也可对照评分点手动核分。</li><li>请在解答题文本框写关键过程，草稿可在纸上完成。交卷后答案锁定，再查看参考解答和方法。</li></ol><p class="fine-print">本卷为复习训练规格，不是官方试卷，不预测实际高考成绩。</p>`)+
   section('我的模拟记录',s.history.length?s.history.slice().reverse().map(a=>{const r=M.summary(a);return btn('mock-report',a.paper.title,'history-row',`data-id="${a.id}"`,`<span>${esc(a.paper.title)}<small>${date(a.submittedAt)}${r.pending?' · '+r.pending+'题待核分':''}</small></span><strong>${r.score}/${r.max}${r.pending?' 已判':''}</strong>`);}).join(''):'<p class="muted">交卷后，试卷、作答和方法复盘会保存在这里。</p>');
 }
 function exam(){
  const a=s.active,q=a.paper.questions[a.index],n=count(a),v=a.answers[q.number];
  const input=['single','multiple'].includes(q.type)?`<fieldset class="mock-options"><legend class="sr-only">${q.type==='single'?'选择一个答案':'选择所有正确答案'}</legend>${q.options.map((o,i)=>btn('mock-option',String(i),'mock-option'+(v?.includes(i)?' chosen':''),`data-index="${i}" aria-pressed="${v?.includes(i)||false}"`,`<span>${'ABCD'[i]}</span><div>${markdown(o)}</div>`)).join('')}</fieldset>`:
   `<label class="mock-answer-label" for="mock-answer">${q.type==='fill'?'填写答案':'写下关键步骤与结论'}</label><textarea id="mock-answer" data-number="${q.number}" rows="${q.type==='fill'?2:9}" maxlength="${q.type==='fill'?300:8000}" placeholder="${q.type==='fill'?'例如：1/2、√3，可直接输入数学文字':'分小问写过程。可用 x^2、sqrt(2)、ln(x) 等文字表示公式。'}">${esc(v||'')}</textarea>`;
  return `<header class="mock-exam-bar"><div><small>剩余时间</small><strong id="mock-countdown" role="timer">${clock(M.remaining(a))}</strong></div>${btn('mock-confirm','交卷','small-button')}</header><p class="mock-mode">${esc(a.paper.title)} · ${a.paper.source==='ai'?'助教原创':'内置原创'}</p><section class="mock-question"><div class="card-meta"><span>第 ${q.number}/19 题 · ${types[q.type]} · ${q.points}分</span>${btn('mock-flag',a.flags.includes(q.number)?'已标记':'标记','text-button',`aria-pressed="${a.flags.includes(q.number)}"`)}</div><div class="mock-stem">${markdown(q.stem)}</div>${q.type==='multiple'?'<p class="fine-print">有2或3个正确选项。选错0分；只选对部分按本卷规则给分。</p>':''}${input}<p id="mock-saved" class="fine-print">答案随输入保存。交卷前不显示解析。</p></section><div class="exam-pagination">${btn('mock-prev','上一题','secondary-button',a.index===0?'disabled':'')}${btn('mock-next','下一题','primary-button',a.index===18?'disabled':'')}</div>${section('答题卡',`<div class="answer-sheet mock-sheet">${a.paper.questions.map(t=>btn('mock-index',String(t.number),(M.answered(a,t)?'answered ':'')+(a.index===t.number-1?'current ':'')+(a.flags.includes(t.number)?'flagged':''),`data-number="${t.number}" aria-label="第${t.number}题，${M.answered(a,t)?'已答':'未答'}"`)).join('')}</div><p id="mock-count" class="fine-print">已答 ${n} 题 · 未答 ${19-n} 题</p>`)}${confirm?`<section class="confirm-panel" role="region" aria-label="模拟卷交卷确认"><h2>确认交卷？</h2><p>还有 ${19-n} 题未答。交卷后不能修改本次作答，未答计零分。</p><div>${btn('mock-submit','确认交卷')}${btn('mock-confirm','继续作答','secondary-button')}</div></section>`:''}`;
 }
 function answerText(a,q){const value=a.answers[q.number];return Array.isArray(value)?value.length?value.map(n=>'ABCD'[n]).join('、'):'未作答':value||'未作答';}
 function review(){
  const a=report();if(!a){reportId=null;return lobby();}
  const r=M.summary(a),q=a.paper.questions[reviewNumber-1]||a.paper.questions[0],g=a.grades[q.number];
  if(MathLearningContent.byId[q.nodeId]){MathLearning.exposure(state.learning,q.nodeId);save();}
  const kind={local:'本卷规则判分',pending:'待核分',ai:'AI参考评分',self:'手动核分'}[g.kind];
  const gradingThis=grading?.id===a.id;
  const rubric=q.type==='written'?q.rubric:[{id:'answer',points:q.points,description:'答案数学等价得满分，否则不得分。'}];
  return head('交卷后的答案与思考过程','模拟卷复盘','mock-lobby')+`<section class="mock-score"><p>${r.pending?'已判部分得分':r.self?'参考总分 · 含手动核分':r.ai?'AI参考总分':'本卷得分'}</p><strong>${r.score}<small> / ${r.max}</small></strong><p>${r.pending?'还有 '+r.pending+' 题待核分，暂不显示整卷总分。':'整卷满分150分，仅用于本次练习。'}</p><p class="fine-print">${esc(a.paper.title)} · 用时 ${Math.floor((a.submittedAt-a.startedAt)/60000)}分${a.autoSubmitted?' · 时间到自动交卷':''}</p></section>`+
   (r.pending?`<section class="mock-progress"><strong>${gradingThis?'助教正在逐步阅卷…':'继续完成阅卷'}</strong><p>保留每一步的得分依据；已完成的评分不会因重试而丢失。</p>${btn(gradingThis?'mock-stop-grade':'mock-grade',gradingThis?'停止阅卷，保留结果':'让助教继续阅卷','primary-button full-button',grading&&!gradingThis?'disabled':'')}<p class="fine-print">若暂时无法连接模型，可展开下面的手动核分。未判题不会直接计零分。</p></section>`:'')+status()+
   `<div class="answer-sheet mock-sheet mock-review-sheet" aria-label="选择题目复盘">${a.paper.questions.map(t=>{const grade=a.grades[t.number];return btn('mock-review-index',String(t.number),(q.number===t.number?'current ':'')+(grade.score===null?'pending':grade.score===t.points?'answered':'needs-work'),`data-number="${t.number}" aria-label="第${t.number}题，${grade.score===null?'待核分':grade.score+'分'}"`);}).join('')}</div>`+
   `<article class="mock-question"><div class="card-meta"><span>第${q.number}题 · ${types[q.type]} · ${q.points}分</span><strong>${g.score===null?'待核分':g.score+'分'}</strong></div><div class="mock-stem">${markdown(q.stem)}</div>${q.options?`<ol type="A" class="mock-review-options">${q.options.map(o=>`<li>${markdown(o)}</li>`).join('')}</ol>`:''}<h3>我的作答</h3><pre class="mock-student">${esc(answerText(a,q))}</pre><div class="mock-marking"><strong>${kind}</strong><p>${esc(g.reason)}</p>${g.steps?.length?g.steps.map(step=>`<p><strong>${esc(q.rubric?.find(t=>t.id===step.id)?.description||'答案')} · ${step.score}分</strong><br>${esc(step.reason)}${step.evidence?'<br>原答依据：'+esc(step.evidence):''}</p>`).join(''):''}</div><h3>参考答案</h3><div class="mock-reference">${markdown(q.answer)}</div><h3>完整解题过程</h3><div class="mock-solution">${markdown(q.solution)}</div>`+
   (q.rubric?`<h3>本卷评分点</h3><ol class="mock-rubric">${q.rubric.map(t=>`<li>${esc(t.description)} <strong>${t.points}分</strong></li>`).join('')}</ol>`:'')+
   `<section class="mock-method"><p class="eyebrow">方法论复盘</p>${[['signal','看到什么，想到这个方法'],['steps','下次怎样组织思路'],['why','为什么有效'],['pitfall','容易错在哪里'],['transfer','换一个条件怎样做']].map(([key,label])=>`<h3>${label}</h3><div>${markdown(q.method[key])}</div>`).join('')}${btn('mock-method','到知识树练这个方法','secondary-button full-button',`data-node="${esc(q.nodeId)}"`)}<p class="fine-print">已作答的失分题会进入学习计划中的方法复习，评分不会直接改变掌握状态；改分后任务随之更新。</p></section>`+
   (['fill','written'].includes(q.type)?`<details class="mock-self"><summary>对照评分点手动核分</summary><p>按自己实际写出的步骤核分，改分会标为“手动核分”。</p><form id="mock-self-grade" data-number="${q.number}">${rubric.map((t,i)=>`<label>${esc(t.description)}<select name="score-${i}" required aria-label="第${i+1}个评分点"><option value="">选择得分</option>${(q.type==='fill'?[0,q.points]:Array.from({length:t.points+1},(_,n)=>n)).map(n=>`<option value="${n}">${n} / ${t.points}分</option>`).join('')}</select></label>`).join('')}<button class="secondary-button" type="submit">保存核分</button></form></details>`:'')+`${btn('mock-ask','请助教讲清这道题','primary-button full-button')}</article>`+
   `<div class="exam-pagination">${btn('mock-review-prev','上一题','secondary-button',q.number===1?'disabled':'')}${btn('mock-review-next','下一题','primary-button',q.number===19?'disabled':'')}</div>`;
 }
 async function generate(){
  if(generating||running())return;error='';let task;
  try{task=MathTutor.taskRunner();}catch(e){error=e.message;refresh();return;}
  const controller=new AbortController();generating=controller;generationStarted=Date.now();generationJobs=new Map();
  if(!s.draft||s.draft.questions.length===19)s.draft={id:M.uid(),questions:[],model:task.model,createdAt:Date.now()};
  update();
  try{
   await M.generateRemaining(s.draft,task.run,MathLearningContent.nodes,controller.signal,{concurrency:task.concurrency,onStatus:job=>{generationJobs.set(job.numbers.join(','),job);if(job.phase==='complete')update();else refresh();}});
   if(!controller.signal.aborted&&s.draft.questions.length===19){s.ready=M.paper({...s.draft,title:'助教原创模拟卷 · '+date(s.draft.createdAt),source:'ai'});announce('19道题已生成，点击开始后才计时。');}
  }catch(e){error=controller.signal.aborted?'已停止，已生成的题目保留。':e.message;}
  finally{generating=null;update();}
 }
 async function grade(a=report()){
  if(!a?.submittedAt||grading||!M.pending(a).length)return;error='';let task;
  try{task=MathTutor.taskRunner();}catch(e){error=e.message;refresh();return;}
  const controller=new AbortController();grading={id:a.id,controller};update();
  try{
   const questions=M.pending(a);
   for(let i=0;i<questions.length;i+=3){
    const batch=questions.slice(i,i+3).filter(q=>a.grades[q.number].kind==='pending');if(!batch.length)continue;
    const raw=await task.run(M.gradingPrompt(a,batch),controller.signal);if(controller.signal.aborted)break;
    M.applyGrades(a,raw,batch.map(q=>q.number));update();
   }
  }catch(e){error=controller.signal.aborted?'阅卷已停止，评分进度已保存。':e.message;}
  finally{grading=null;update();}
 }
 function finish(auto=false){if(!running())return;const a=M.submit(s);reportId=a.id;s.showReport=true;reviewNumber=1;confirm=false;error='';update();if(auto)announce('模拟卷时间到，已自动交卷。');grade(a);}
 function action(t){
  const a=t.dataset.action;if(!a.startsWith('mock-'))return false;
  if(running()&&M.remaining(s.active)===0){finish(true);return true;}
  if(a==='mock-generate')generate();
  else if(a==='mock-stop-generation')generating?.abort();
  else if(a==='mock-settings')openTutor(true);
  else if(a==='mock-start'||a==='mock-builtin'){if(!generating){M.start(s,a==='mock-start'?s.ready:root.MathMockPaper);s.showReport=false;error='';confirm=false;update();window.scrollTo(0,0);}}
  else if(a==='mock-lobby'){s.showReport=false;error='';go('mock');}
  else if(a==='mock-option'&&running()){const current=s.active,q=current.paper.questions[current.index],i=Number(t.dataset.index),previous=current.answers[q.number]||[];M.setAnswer(current,q.number,q.type==='single'?[i]:previous.includes(i)?previous.filter(n=>n!==i):[...previous,i]);update();}
  else if(['mock-prev','mock-next','mock-index'].includes(a)&&running()){s.active.index=a==='mock-index'?Number(t.dataset.number)-1:s.active.index+(a==='mock-next'?1:-1);s.active.index=Math.max(0,Math.min(18,s.active.index));confirm=false;update();window.scrollTo(0,0);}
  else if(a==='mock-flag'&&running()){const n=s.active.index+1;s.active.flags=s.active.flags.includes(n)?s.active.flags.filter(i=>i!==n):[...s.active.flags,n];update();}
  else if(a==='mock-confirm'){confirm=!confirm;refresh();if(confirm)document.querySelector('.confirm-panel')?.scrollIntoView({block:'center',behavior:'smooth'});}
  else if(a==='mock-submit')finish();
  else if(a==='mock-open-review'){const saved=s.history.find(x=>x.id===t.dataset.id);if(!saved)return true;reportId=saved.id;s.showReport=true;reviewNumber=Math.max(1,Math.min(19,Number(t.dataset.number)||1));error='';save();go('mock');}
  else if(a==='mock-report'){reportId=t.dataset.id;s.showReport=true;reviewNumber=1;error='';update();window.scrollTo(0,0);}
  else if(a==='mock-review-index'||a==='mock-review-next'||a==='mock-review-prev'){reviewNumber=a==='mock-review-index'?Number(t.dataset.number):reviewNumber+(a==='mock-review-next'?1:-1);reviewNumber=Math.max(1,Math.min(19,reviewNumber));update();window.scrollTo(0,0);}
  else if(a==='mock-grade')grade();
  else if(a==='mock-stop-grade')grading?.controller.abort();
  else if(a==='mock-method')openMethod(t.dataset.node);
  else if(a==='mock-ask')openTutor();
  return true;
 }
 function input(t){if(t.id!=='mock-answer')return;if(running()&&M.remaining(s.active)===0){finish(true);return;}if(M.setAnswer(s.active,Number(t.dataset.number),t.value)){save();const counter=document.getElementById('mock-count');if(counter)counter.textContent=`已答 ${count(s.active)} 题 · 未答 ${19-count(s.active)} 题`;const cell=document.querySelector('.mock-sheet [data-number="'+t.dataset.number+'"]');cell?.classList.toggle('answered',Boolean(t.value.trim()));}}
 function form(f){if(f.id!=='mock-self-grade')return false;try{const values=[...f.querySelectorAll('select')].map(e=>e.value===''?NaN:Number(e.value));M.selfGrade(report(),Number(f.dataset.number),values);error='';update();announce('已保存手动核分。');}catch(e){error=e.message;refresh();}return true;}
 function tick(){if(generating){const elapsed=document.getElementById('mock-generation-elapsed');if(elapsed)elapsed.textContent=clock(Math.floor((Date.now()-generationStarted)/1000));}if(running()){if(M.remaining(s.active)===0){finish(true);return;}const timer=document.getElementById('mock-countdown');if(timer)timer.textContent=clock(M.remaining(s.active));}}
 function context(){const a=report(),q=a?.paper.questions[reviewNumber-1];return q&&s.showReport?{title:'模拟卷第'+q.number+'题 · 方法复盘',text:JSON.stringify({question:q,studentAnswer:a.answers[q.number]||'未作答',grading:a.grades[q.number]})}:{title:'高考模拟卷',text:'本应用原创训练卷：19题、150分、120分钟。可点击助教出卷，交卷后评分并进行方法复盘。'};}
 return {page:()=>running()?exam():s.showReport?review():lobby(),action,input,form,tick,running,context};
}
root.MathMockUI={create};
})(globalThis);
