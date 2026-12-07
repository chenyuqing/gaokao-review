const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..');
function harness(){
 const listeners={},visible=[],document={querySelectorAll:()=>visible.filter(el=>el.open),addEventListener:(t,fn)=>(listeners[t]||=[]).push(fn)};
 const ctx=vm.createContext({document});
 for(const name of ['textbook-data','textbook-guide'])vm.runInContext(fs.readFileSync(path.join(root,'chinese-app',name+'.js'),'utf8'),ctx);
 const G=ctx.TextbookGuide,lessons=ctx.TextbookData.chapters.flatMap(c=>c.topics).flatMap(G.topicLessons),calls=[];
 G.setTutor(context=>calls.push(context));
 const dispatch=(type,target)=>{for(const fn of listeners[type]||[])fn({target,preventDefault(){}});};
 function detail(lesson){
  const guide={tagName:'DETAILS',open:true,dataset:{},parentElement:null},chapter={tagName:'DETAILS',open:true,dataset:{},parentElement:guide};
  const el={tagName:'DETAILS',open:true,dataset:{tbLesson:lesson.id},parentElement:chapter,matches:s=>s==='[data-tb-lesson]'};
  visible.push(el);dispatch('toggle',el);return {el,guide,chapter};
 }
 function choice(lesson,el,index,value){
  const form={dataset:{tbQuiz:lesson.id},querySelectorAll:()=>[],querySelector:()=>({textContent:''})};
  dispatch('change',{dataset:{tbQuestion:String(index)},value:String(value),matches:s=>s==='[data-tb-question]',closest:s=>s==='[data-tb-quiz]'?form:el});
 }
 function grade(lesson,values){dispatch('submit',{dataset:{tbQuiz:lesson.id},matches:s=>s==='[data-tb-quiz]',querySelector:s=>{const i=Number(s.match(/question="(\d+)"/)[1]);return {value:String(values[i])};}});}
 return {G,lessons,calls,dispatch,detail,choice,grade};
}
test('textbook context carries the selected work, instruction and student choices without answer keys',()=>{
 const h=harness(),l=h.lessons.find(l=>l.workTitle==='离骚'),{el}=h.detail(l);
 h.choice(l,el,0,1);const ctx=h.G.currentContext();
 assert.equal(ctx.title,l.title);assert.ok(ctx.text.includes('教材篇目：离骚'));
 assert.ok(ctx.text.includes(l.sections[0].body));assert.ok(ctx.text.includes('学生选择：B. '+l.checks[0].options[1]));
 assert.ok(ctx.text.includes('尚未选择'));assert.ok(ctx.text.includes('尚未核对'));
 for(const q of l.checks)assert.ok(!ctx.text.includes(q.explanation));
 h.grade(l,l.checks.map(q=>q.answer));for(const q of l.checks)assert.ok(h.G.currentContext().text.includes(q.explanation));
 h.choice(l,el,0,0);assert.ok(!h.G.currentContext().text.includes(l.checks[0].explanation));
});
test('multiple expanded works use the most recent interaction; hidden and filtered works are excluded',()=>{
 const h=harness(),a=h.lessons[0],b=h.lessons[1],first=h.detail(a),second=h.detail(b);
 assert.equal(h.G.currentContext(),null);
 h.choice(a,first.el,0,0);assert.equal(h.G.currentContext().title,a.title);
 h.dispatch('click',{closest:s=>s==='[data-tb-lesson]'?second.el:null});assert.equal(h.G.currentContext().title,b.title);
 second.chapter.open=false;assert.equal(h.G.currentContext().title,a.title);
 first.guide.open=false;assert.equal(h.G.currentContext(),null);
});
test('explicit ask button selects its own work and preserves expanded state for return',()=>{
 const h=harness(),a=h.lessons[0],b=h.lessons[1],first=h.detail(a);h.detail(b);
 const button={dataset:{tbAsk:a.id}};
 h.dispatch('click',{closest:s=>s==='[data-tb-lesson]'?first.el:s==='[data-tb-ask]'?button:null});
 assert.equal(h.calls.length,1);assert.equal(h.calls[0].title,a.title);
 assert.match(h.G.lessonView(a),/data-tb-lesson="[^"]+" open/);
 assert.ok(h.G.lessonView(a).includes('data-tb-ask="'+a.id+'"'));
 first.el.open=false;h.dispatch('toggle',first.el);assert.ok(!h.G.lessonView(a).includes('" open>'));
});
test('the shared source and Chinese bundled catalogue stay identical',()=>{
 assert.equal(fs.readFileSync(path.join(root,'shared/textbook-guide.js'),'utf8'),fs.readFileSync(path.join(root,'chinese-app/textbook-guide.js'),'utf8'));
});
