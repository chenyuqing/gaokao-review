const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),G=require('../shared/textbook-guide.js');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const lessons=fs.readdirSync(path.join(root,'curriculum/textbook/lessons')).filter(f=>f.endsWith('.json')).flatMap(f=>JSON.parse(read('curriculum/textbook/lessons/'+f)));
const byId=Object.fromEntries(lessons.map(l=>[l.id,l]));
test('all 36 formerly empty English units have distinct original reading and two meaningful checks in both apps',()=>{
 const texts=new Set();
 for(const app of ['english-app','english-vocab-app']){
  const data=require('../'+app+'/textbook-data.js');
  const topics=data.chapters.slice(0,7).flatMap(c=>c.topics);assert.equal(topics.length,36);
  for(const topic of topics){
   assert(topic.lesson,topic.title);const l=topic.lesson;assert(l.title.startsWith(topic.title));
   assert.equal(l.checks.length,2);assert.match(l.scope,/原创.*不是教材原文/);
   const passage=l.sections.find(s=>s.lang==='en');assert(passage.body.split(/\s+/).length>=55,topic.title);
   assert(l.sections.some(s=>s.title==='关键词与搭配'&&s.body.includes('；')));
   texts.add(passage.body);
   for(const q of l.checks){assert.equal(q.options.length,4);assert(q.explanation.length>20);}
  }
  assert.equal(G.coverage(data).missing,0);
 }
 assert.equal(texts.size,36);
});
test('all new lessons are reachable from catalogue entries and render text and feedback controls without exposing answers',()=>{
 assert.equal(lessons.length,143);assert.equal(new Set(lessons.map(l=>l.id)).size,143);
 const linked=new Set();
 for(const subject of ['math','physics','biology','chemistry','chinese','english']){
  const folder=subject==='chemistry'?'chemistry-app/互动复习':subject+'-app';const data=require('../'+folder+'/textbook-data.js');
  for(const topic of data.chapters.flatMap(c=>c.topics).filter(t=>t.lesson)){
   const l=topic.lesson;linked.add(l.id);const markup=G.lessonView(l);
   assert(markup.includes(l.sections[0].title));assert(markup.includes('data-tb-quiz="'+l.id+'"'));
   assert.equal((markup.match(/<fieldset>/g)||[]).length,l.checks.length);
   assert(!markup.includes('正确选项'));assert(!markup.includes('undefined'));
  }
 }
 assert.deepEqual([...linked].sort(),Object.keys(byId).sort());
});
test('grading rejects incomplete and out-of-range submissions and reports each wrong answer independently',()=>{
 for(const lesson of lessons){
  const correct=lesson.checks.map(q=>q.answer);assert(G.grade(lesson,correct).every(x=>x.correct));
  assert.throws(()=>G.grade(lesson,[]));
  for(let i=0;i<correct.length;i++)for(const invalid of [null,99,String(correct[i])]){
   const choices=[...correct];choices[i]=invalid;assert.throws(()=>G.grade(lesson,choices));
  }
  const changed=[...correct];changed[0]=(correct[0]+1)%lesson.checks[0].options.length;
  const result=G.grade(lesson,changed);assert.equal(result[0].correct,false);assert(result.slice(1).every(r=>r.correct));
 }
});
test('new math and physics answers agree with independent numerical and geometric witnesses',()=>{
 const selected=(id,index)=>{const q=byId[id].checks[index];return q.options[q.answer];};
 const close=(a,b)=>assert(Math.abs(a-b)<1e-8);
 for(let x=.05;x<5;x+=.05){assert(1+1/x>0);assert.equal(x+Math.log(x)<1,x<1);}
 assert.equal(selected('math-topic-isomorphic',0),'2');
 const u=[Math.sqrt(3)/2,0,.5],v=[.5,Math.sqrt(3)/2,0];close(u.reduce((s,x,i)=>s+x*v[i],0),Math.sqrt(3)/4);
 assert.equal(selected('math-topic-three-cosines',0),'√3/4');
 for(let k=0;k<40;k++){const t=k*Math.PI/20,x=5/3+4/3*Math.cos(t),y=4/3*Math.sin(t);close(Math.hypot(x+1,y)/Math.hypot(x-1,y),2);}
 assert.equal(selected('math-topic-apollonius',0),'(5/3,0)，4/3');
 for(let k=0;k<40;k++){const t=k*Math.PI/20,x=5*Math.cos(t),y=3*Math.sin(t);close(Math.hypot(x-4,y)/Math.abs(x-25/4),4/5);}
 assert.equal(selected('math-topic-conic-directrix',0),'4/5，x=25/4');
 const gamma=1/Math.sqrt(1-.6**2);close(4*gamma,5);close(5/gamma,4);assert.equal(selected('physics-topic-relativity',0),'5秒');
 close(Math.hypot(1+Math.cos(Math.PI/3),Math.sin(Math.PI/3)),Math.sqrt(3));assert.equal(selected('physics-topic-three-stars',1),'8倍');
 close((100*1+200*2)/3,500/3);assert.equal(selected('physics-topic-linked-gas',1),'166.7 kPa');
 close(1+4*.5/2,2);assert.equal(selected('physics-topic-variable-gas',1),'2');
});
test('sulfuric-acid reaction conserves atoms and does not count all sulfur as reduced',()=>{
 const atoms={Cu:{Cu:1},H2SO4:{H:2,S:1,O:4},CuSO4:{Cu:1,S:1,O:4},SO2:{S:1,O:2},H2O:{H:2,O:1}};
 const side=xs=>{const out={};for(const[n,k]of xs)for(const[e,c]of Object.entries(atoms[n]))out[e]=(out[e]||0)+k*c;return out;};
 const left=side([['Cu',1],['H2SO4',2]]),right=side([['CuSO4',1],['SO2',1],['H2O',2]]);
 assert.deepEqual(left,right);assert.equal(left.S,2);assert.match(byId['chemistry-topic-sulfuric-acid'].checks[1].options[3],/其中1 mol硫进入SO₂/);
});
test('unknown Chinese recitation list stays explicit instead of inventing required textbook works',()=>{
 const d=require('../chinese-app/textbook-data.js'),missing=d.chapters.flatMap(c=>c.topics).filter(t=>!t.lesson&&!t.links.length);
 assert.equal(missing.length,1);assert.match(missing[0].title,/照片未列篇目/);assert.equal(missing[0].works.length,0);
});
test('lesson content is escaped; self-check never writes existing mastery or persistent learning state',()=>{
 const l=structuredClone(lessons[0]);l.title='<script>bad()</script>';l.sections[0].body='<img src=x onerror=bad()>';
 const html=G.lessonView(l);assert(!html.includes('<script>'));assert(!html.includes('<img'));assert(html.includes('&lt;img'));
 const code=read('shared/textbook-guide.js');assert(!/localStorage|indexedDB|\.submit\(/.test(code));
 assert.match(code,/saved\.graded=false/);assert.match(html,/不计入知识树掌握度/);
});

test('all 75 writing entries teach the named structure or skill with explanations and distinct self-checks',()=>{
 const data=require('../english-app/textbook-data.js');
 const topics=data.chapters.slice(8).flatMap(c=>c.topics);assert.equal(topics.length,75);
 for(const t of topics){const l=t.lesson;assert(l,t.title);assert(l.title.startsWith(t.title));
  assert.equal(l.checks.length,2);assert(l.sections.some(s=>s.title==='例句与拆解'));
  assert(l.sections.some(s=>s.title==='常见误用'));
  for(const q of l.checks){assert(new Set(q.options).size===q.options.length);assert(q.explanation.length>15);assert(!/第[一二三]句|第[一二三]个错误句/.test(q.explanation),'Explanation must not depend on option order');}
 }
 const only=byId['en-writing-27'];assert(!only.checks[1].options.includes('Only she did know the answer.'));
 const cleft=byId['en-writing-23'];assert(!cleft.checks[1].options.includes('It was in the library where I met him.'));
});
