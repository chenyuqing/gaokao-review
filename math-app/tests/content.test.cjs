const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const context={window:{}};vm.runInNewContext(fs.readFileSync(require.resolve('../content.js'),'utf8'),context);const C=context.window.MathAppContent;
const katex=require('../vendor/katex-0.19.1/katex.min.js');
const tex=String.raw,correct=q=>q.options.find(o=>o.correct).label;
test('ten lessons connect to thirty unique questions and complete original self-test',()=>{
 assert.equal(C.lessons.length,10);assert.equal(C.questions.length,30);assert.equal(new Set(C.questions.map(q=>q.id)).size,30);
 for(const l of C.lessons){assert.equal(l.questionIds.length,3);assert.ok(C.chapters.some(c=>c.id===l.chapterId));for(const id of l.questionIds)assert.ok(C.questions.some(q=>q.id===id&&q.lessonId===l.id));for(const id of l.relatedIds)assert.ok(C.lessons.some(l=>l.id===id));}
 for(const q of C.questions){assert.equal(q.options.filter(o=>o.correct).length,1);assert.equal(new Set(q.options.map(o=>o.label)).size,4);assert.match(q.source,/原创.*非高考真题/);assert.ok(q.steps.length>=2);}
 assert.equal(C.papers[0].questionIds.length,10);assert.equal(new Set(C.papers[0].questionIds.map(id=>C.questions.find(q=>q.id===id).chapterId)).size,10);
});
test('all course and question formulas render strictly without missing KaTeX commands',()=>{
 const formulas=C.questions.flatMap(q=>[q.prompt,...q.options.map(o=>o.label),...q.steps.map(s=>s.tex)]).concat(C.lessons.flatMap(l=>[...l.formulas.map(f=>f.tex),l.worked.prompt,...l.worked.steps.map(s=>s.tex)]));
 for(const formula of formulas)assert.doesNotThrow(()=>katex.renderToString(formula,{throwOnError:true,trust:false}),formula);
});
test('finite-set choices remain distinct when order and repeated elements are ignored',()=>{
 for(const q of C.questions){
  const sets=q.options.map(o=>o.label.match(/^\\\{([\d, -]+)\\\}$/)).filter(Boolean).map(m=>[...new Set(m[1].split(',').map(Number))].sort((a,b)=>a-b).join(','));
  assert.equal(new Set(sets).size,sets.length,q.id);
 }
});
test('independent mathematical checks cover every answer',()=>{
 const set=v=>tex`\{${v.join(',')}\}`,norm=v=>Math.sqrt(v.reduce((n,x)=>n+x*x,0)),mean=v=>v.reduce((a,b)=>a+b,0)/v.length;
 const variance=v=>mean(v.map(x=>(x-mean(v))**2));
 const U=Array.from({length:8},(_,i)=>i+1),A=[2,4,6,8];
 const expected=[set(U.filter(x=>!A.includes(x))),tex`(1,3)`,set([...new Set([1,2,4,2,3])].sort()),
 String(Math.min(...[0,1,2].map(x=>x*x-2*x))),String(Math.min(...[0,1].map(x=>(x-3)**2+2))),String(Math.max(...[0,2,3].map(x=>-x*x+4*x+1))),
 tex`(-1,1)`,String(2*2),tex`f'(0)=0,\quad\text{不是极值点}`,
 tex`\pi`,String(2*(-1)+1),String(Math.round(Math.sin(Math.PI/6)+Math.cos(Math.PI/3))),
 String(1*3+2*(-1)),String(-2*1),String(norm([3,4])),String(2+5*3),String(Array.from({length:10},(_,i)=>2*(i+1)-1).reduce((a,b)=>a+b,0)),String((19-7)/(7-3)),
 tex`2\sqrt3`,String(norm([4-1,4-0,2-2])),String(norm([1,2,2])),String(Math.sqrt(9)),tex`(-2,1)`,tex`(3,4)`,String(mean([2,4,6,8])),String(variance([1,3])),String(variance([1,5].map(x=>x+3))),tex`\frac12`,tex`\frac12`,tex`\frac34`];
 C.questions.forEach((q,i)=>assert.equal(correct(q),expected[i],q.id));
 // Verify sign intervals, derivative-at-zero logic, special angle period, and sample spaces directly.
 assert.ok([-2,2].every(x=>3*x*x-3>0));assert.ok([-.5,0,.5].every(x=>3*x*x-3<0));
 assert.ok([-1,1].every(x=>3*x*x>0));assert.equal(3*0*0,0);
 assert.ok(Math.abs(3*Math.sin(2*.4)-3*Math.sin(2*(.4+Math.PI)))<1e-10);
 assert.equal(3**2+4**2,25);assert.ok([[1,2],[5,5],[0,4]].every(([x,y])=>x*x+y*y!==25));
 const coins=['HH','HT','TH','TT'];assert.equal(coins.filter(x=>[...x].filter(c=>c==='H').length===1).length/4,.5);assert.equal(coins.filter(x=>x.includes('H')).length/4,.75);
 assert.equal([1,2,3,4,5,6].filter(x=>x%2===0).length/6,.5);
});
