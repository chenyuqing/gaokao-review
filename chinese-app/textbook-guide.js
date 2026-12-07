/* Shared catalogue and original topic lessons. Self-checks never change subject mastery. */
(function(root,factory){const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;else root.TextbookGuide=api;})(globalThis,function(root){
'use strict';
const state={query:'',open:false,chapters:new Set(),lessons:new Set(),practice:new Map()};
let tutor=null,focusedLesson=null;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function link(subject,item){const id=esc(item.id),label=esc(item.label);let attrs='';
 if(['biology','chinese'].includes(subject))attrs=`data-action="lesson" data-id="${id}"`;
 else if(subject==='physics')attrs=`data-action="start" data-id="${id}"`;
 else if(subject==='math')attrs=`data-action="learn-open" data-id="${id}"`;
 else if(subject==='chemistry')attrs=`data-card="${id}"`;
 else if(subject==='english')attrs=`data-action="open-unit" data-kind="grammar" data-unit="${id}"`;
 return attrs?`<button type="button" class="tb-link" ${attrs}>${label} <span aria-hidden="true">↗</span></button>`:'';
}
function grade(lesson,choices){
 if(choices.length!==lesson.checks.length||lesson.checks.some((q,i)=>!Number.isInteger(choices[i])||choices[i]<0||choices[i]>=q.options.length))throw new Error('请先完成每一道题，再核对解析。');
 return lesson.checks.map((q,i)=>({correct:choices[i]===q.answer,answer:q.answer,explanation:q.explanation}));
}
function quiz(lesson){
 const saved=state.practice.get(lesson.id)||{choices:[],graded:false};
 const feedback=saved.graded?grade(lesson,saved.choices):null;
 return `<form data-tb-quiz="${esc(lesson.id)}" class="tb-quiz"><h4>本专题即时自测</h4><p class="tb-note">先作答，再看依据。此自测不计入知识树掌握度，刷新后可重新练习。</p>${lesson.checks.map((q,i)=>`<fieldset><legend>${i+1}. ${esc(q.prompt)}</legend>${q.options.map((option,j)=>`<label class="tb-choice"><input type="radio" name="${esc(lesson.id)}-q${i}" data-tb-question="${i}" value="${j}" ${saved.choices[i]===j?'checked':''}><span>${String.fromCharCode(65+j)}. ${esc(option)}</span></label>`).join('')}${feedback?`<div class="tb-feedback ${feedback[i].correct?'is-correct':'needs-review'}"><strong>${feedback[i].correct?'答对了':'需要订正'} · 正确选项 ${String.fromCharCode(65+q.answer)}</strong><p>${esc(q.explanation)}</p></div>`:''}</fieldset>`).join('')}<button type="submit" class="tb-check">${feedback?'再次核对':'核对答案与解析'}</button><p class="tb-result" role="status">${feedback?`本次 ${feedback.filter(r=>r.correct).length} / ${feedback.length} 题正确。请结合解析检查依据。`:''}</p></form>`;
}
function topicLessons(topic){return topic.lessons||(topic.lesson?[topic.lesson]:[]);}
function lessonView(lesson){return `<details class="tb-lesson" data-tb-lesson="${esc(lesson.id)}" ${state.lessons.has(lesson.id)?'open':''}><summary>${lesson.workTitle?'学习《'+esc(lesson.workTitle)+'》':'学习本专题'} · 讲解与 ${lesson.checks.length} 道自测</summary><article><h3>${esc(lesson.title)}</h3><p class="tb-scope">${esc(lesson.scope)}</p>${lesson.sections.map(s=>`<section><h4>${esc(s.title)}</h4><p ${s.lang==='en'?'lang="en"':''}>${esc(s.body)}</p></section>`).join('')}${quiz(lesson)}${tutor?`<button type="button" class="tb-link" data-tb-ask="${esc(lesson.id)}">请助教讲解${lesson.workTitle?'《'+esc(lesson.workTitle)+'》':'本专题'} ↗</button>`:''}</article></details>`;}
function coverage(data){const topics=data.chapters.flatMap(c=>c.topics);return {total:topics.length,direct:topics.filter(t=>topicLessons(t).length).length,related:topics.filter(t=>!topicLessons(t).length&&t.links.length).length,missing:topics.filter(t=>!topicLessons(t).length&&!t.links.length).length,lessonCount:new Set(topics.flatMap(topicLessons).map(l=>l.id)).size};}
function workCoverage(topic){if(!topic.lessons||!topic.works.length)return '';const covered=new Set(topic.lessons.map(l=>l.workTitle)),pending=topic.works.filter(w=>!covered.has(w));return `<p class="tb-note">本单元 ${topic.works.length-pending.length} / ${topic.works.length} 篇已有入门讲解与自测${pending.length?'；待补篇目：'+pending.map(esc).join('、'):'；各篇内容范围见课内说明'}。</p>`;}
function results(data,query){const needle=query.trim().toLocaleLowerCase();let count=0;
 const html=data.chapters.map(c=>{const all=[c.title,c.page].join(' ').toLocaleLowerCase().includes(needle);
 const topics=c.topics.filter(t=>!needle||all||[t.title,t.page,t.coverageNote,...t.works,...t.links.map(x=>x.label),...topicLessons(t).flatMap(l=>[l.title,l.workTitle,l.scope,...l.sections.flatMap(s=>[s.title,s.body])])].join(' ').toLocaleLowerCase().includes(needle));
 if(!topics.length)return '';count+=topics.length;
 return `<details class="tb-chapter" data-tb-chapter="${esc(c.id)}" ${needle||state.chapters.has(c.id)?'open':''}><summary><strong>${esc(c.title)}</strong>${c.page?'<small>第 '+c.page+' 页</small>':''}</summary>${c.note?'<p class="tb-note">'+esc(c.note)+'</p>':''}<ol>${topics.map(t=>`<li><div class="tb-topic-title"><strong>${esc(t.title)}</strong>${t.page?'<small>p. '+t.page+'</small>':''}</div>${t.works.length?'<p class="tb-works">'+t.works.map(esc).join(' · ')+'</p>':''}${t.coverageNote?'<p class="tb-scope"><strong>本条学习范围</strong>'+esc(t.coverageNote)+'</p>':''}${workCoverage(t)}${topicLessons(t).map(lessonView).join('')}${t.links.length?'<p class="tb-related">'+(topicLessons(t).length?'继续练相关基础':'相关基础内容 · 不等于本条完整专讲')+'</p><div class="tb-links">'+t.links.map(x=>link(data.subject,x)).join('')+'</div>':topicLessons(t).length?'':'<p class="tb-note">本条具体篇目或词表尚未提供，暂不能编造对应课程。</p>'}<small class="tb-source">目录照片：${esc(t.image||c.image)}</small></li>`).join('')}</ol></details>`;
 }).join('');
 return `<p class="tb-count" role="status">${needle?'找到':'共'} ${count} 项目录主题</p>${html||'<p class="tb-note">没有匹配项，试试篇名、概念或页码。</p>'}`;
}
function render(data=root.TextbookData){if(!data)return '';const c=coverage(data);return `<section class="tb-guide" aria-label="复习书目录"><details data-tb-guide ${state.open?'open':''}><summary><span><strong>按我的复习书查知识点</strong><small>${esc(data.title)}</small></span></summary><p class="tb-note">${esc(data.basis)}</p><p class="tb-note">${esc(data.limitations)}</p><p class="tb-coverage">${c.direct} 项含页内讲解与自测${c.lessonCount!==c.direct?'（共 '+c.lessonCount+' 课）':''} · ${c.related} 项可进入相关课程${c.missing?' · '+c.missing+' 项待补充来源':''}</p><p class="tb-note">目录可展开专题或篇目讲解与自测；单元内尚未补课的作品会单独列出。“相关基础内容”只表示学习关联。阅读目录和即时自测不会标记为掌握，原知识树练习沿用原有记录。</p><label class="tb-search-label">查章节、篇名或页码<input type="search" data-tb-search placeholder="输入关键词或页码" value="${esc(state.query)}"></label><div data-tb-results>${results(data,state.query)}</div></details></section>`;}
function findLesson(id){return root.TextbookData?.chapters.flatMap(c=>c.topics).flatMap(topicLessons).find(l=>l.id===id);}
function lessonContext(id){
 const lesson=findLesson(id);if(!lesson)return null;
 const saved=state.practice.get(id)||{choices:[],graded:false};
 return {title:lesson.title,text:[
  '教材篇目：'+(lesson.workTitle||lesson.title),'学习范围：'+lesson.scope,
  ...lesson.sections.map(s=>s.title+'：'+s.body),
  ...lesson.checks.map((q,i)=>['自测'+(i+1)+'：'+q.prompt,
   ...q.options.map((option,j)=>String.fromCharCode(65+j)+'. '+option),
   '学生选择：'+(Number.isInteger(saved.choices[i])?String.fromCharCode(65+saved.choices[i])+'. '+q.options[saved.choices[i]]:'尚未选择'),
   saved.graded?'已核对。正确选项：'+String.fromCharCode(65+q.answer)+'；解析：'+q.explanation:'尚未核对，请分层提示，不直接给出答案。'].join('\n'))
 ].join('\n\n')};
}
function currentContext(){
 const visible=Array.from(root.document?.querySelectorAll('[data-tb-lesson][open]')||[]).filter(el=>{
  for(let parent=el.parentElement;parent;parent=parent.parentElement)if(parent.tagName==='DETAILS'&&!parent.open)return false;
  return true;
 });
 const selected=visible.find(el=>el.dataset.tbLesson===focusedLesson)||(visible.length===1?visible[0]:null);
 return selected?lessonContext(selected.dataset.tbLesson):null;
}
function setTutor(handler){tutor=handler;}
if(root.document){
 root.document.addEventListener('click',e=>{
  const lesson=e.target.closest('[data-tb-lesson]');if(lesson)focusedLesson=lesson.dataset.tbLesson;
  const button=e.target.closest('[data-tb-ask]');if(button&&tutor){const ctx=lessonContext(button.dataset.tbAsk);if(ctx)tutor(ctx);}
 });
 root.document.addEventListener('change',e=>{const lesson=e.target.closest('[data-tb-lesson]');if(lesson)focusedLesson=lesson.dataset.tbLesson;});
 root.document.addEventListener('input',e=>{if(!e.target.matches('[data-tb-search]'))return;state.query=e.target.value;e.target.closest('.tb-guide').querySelector('[data-tb-results]').innerHTML=results(root.TextbookData,state.query);});
 root.document.addEventListener('change',e=>{if(!e.target.matches('[data-tb-question]'))return;const form=e.target.closest('[data-tb-quiz]'),id=form.dataset.tbQuiz;const saved=state.practice.get(id)||{choices:[],graded:false};saved.choices[Number(e.target.dataset.tbQuestion)]=Number(e.target.value);saved.graded=false;state.practice.set(id,saved);form.querySelectorAll('.tb-feedback').forEach(el=>el.remove());form.querySelector('.tb-result').textContent='已修改选项，请重新核对。';form.querySelector('.tb-check').textContent='核对答案与解析';});
 root.document.addEventListener('submit',e=>{if(!e.target.matches('[data-tb-quiz]'))return;e.preventDefault();const form=e.target,lesson=findLesson(form.dataset.tbQuiz);if(!lesson)return;const choices=lesson.checks.map((_,i)=>{const selected=form.querySelector(`input[data-tb-question="${i}"]:checked`);return selected?Number(selected.value):null;});try{grade(lesson,choices);state.practice.set(lesson.id,{choices,graded:true});form.outerHTML=quiz(lesson);}catch(error){form.querySelector('.tb-result').textContent=error.message;}});
 root.document.addEventListener('toggle',e=>{if(e.target.matches('[data-tb-guide]'))state.open=e.target.open;if(e.target.matches('[data-tb-chapter]')&&!state.query.trim()){const id=e.target.dataset.tbChapter;if(e.target.open)state.chapters.add(id);else state.chapters.delete(id);}if(e.target.matches('[data-tb-lesson]')){const id=e.target.dataset.tbLesson;if(e.target.open)state.lessons.add(id);else state.lessons.delete(id);}},true);
}
return {render,results,link,coverage,grade,lessonView,topicLessons,setTutor,currentContext,lessonContext};
});
