const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
const apps={math:'math-app',physics:'physics-app',biology:'biology-app',chinese:'chinese-app',english:'english-app',vocab:'english-vocab-app',chemistry:'chemistry-app/互动复习'};
const load=p=>require(path.join(root,p));
const content=Object.fromEntries(['math','physics','biology','chinese','english'].map(s=>[s,load(apps[s]+'/'+(s==='math'?'learning-content':'content')+'.js')]));
const signature=q=>JSON.stringify(Object.fromEntries(['id','options','answer','reasons','reasonAnswer','version'].filter(k=>k in q).map(k=>[k,q[k]])));
test('old question answer positions and versions are unchanged, preserving stored attempts and drafts',()=>{
 for(const file of ['pre-textbook-answer-keys.json','pre-textbook-expansion-answer-keys.json']){
 const baseline=load('tests/fixtures/'+file);for(const [s,keys]of Object.entries(baseline)){const c=content[s],qs=Object.fromEntries((c.nodes?c.nodes.flatMap(n=>n.checks):c.questions).map(q=>[q.id,q]));for(const[id,hash]of Object.entries(keys)){assert(qs[id],s+':'+id);assert.equal(crypto.createHash('sha256').update(signature(qs[id])).digest('hex'),hash,s+':'+id);}}}
});
test('previously broad links now open dedicated lessons with explicit scope for unfinished material',()=>{
 const find=(s,title)=>load(apps[s]+'/textbook-data.js').chapters.flatMap(c=>c.topics).find(t=>t.title===title);
 for(const[s,title,ids]of [
  ['math','球的切接',['sphere-contact']],['math','拓展：柯西不等式',['cauchy']],['math','拓展：斐波那契数列',['fibonacci']],
  ['physics','变轨与双星',['orbit-transfer','binary-stars']],['biology','生态工程',['ecological-engineering']],['biology','拓展：光呼吸与不同碳固定途径',['photorespiration-pathways']]
 ]){const t=find(s,title);assert.deepEqual(t.links.map(l=>l.id),ids);assert(t.coverageNote.length>15);}
 assert.equal(find('physics','天体运动与相对论简介').lesson.id,'physics-topic-relativity');
 assert.equal(find('biology','DNA粗提取、PCR与电泳').lesson.id,'biology-topic-dna-extraction');
 const G=load('shared/textbook-guide.js'),d=structuredClone(load('physics-app/textbook-data.js'));
 d.chapters[0].topics[0].coverageNote='<img src=x onerror=alert(1)>范围测试';
 const html=G.results(d,'范围测试');assert.match(html,/找到 1 项/);assert.match(html,/本条学习范围/);assert(!html.includes('<img'));assert.match(html,/&lt;img/);
});
test('new sphere, inequality and recurrence answers have independent geometric or enumerated witnesses',()=>{
 const answer=id=>{const q=content.math.byCheck[id];return q.options[q.answer];};
 // Compare the distances from the centre to all eight cuboid vertices.
 const lengths=[];for(const x of [-1,1])for(const y of [-2,2])for(const z of [-2,2])lengths.push(Math.hypot(x,y,z));
 assert(lengths.every(r=>r===3));assert.equal(answer('sphere-contact-check'),'3');
 // A regular tetrahedron with these coordinates has edge 2√6, circumradius 3 and face distance 1.
 const vertices=[[1,1,1],[1,-1,-1],[-1,1,-1],[-1,-1,1]].map(v=>v.map(x=>x*Math.sqrt(3)));
 for(let i=0;i<4;i++){assert(Math.abs(Math.hypot(...vertices[i])-3)<1e-12);for(let j=i+1;j<4;j++)assert(Math.abs(Math.hypot(...vertices[i].map((x,k)=>x-vertices[j][k]))-2*Math.sqrt(6))<1e-12);}
 const [A,B,C]=vertices.slice(1),u=B.map((x,k)=>x-A[k]),v=C.map((x,k)=>x-A[k]);
 const normal=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
 const faceDistance=Math.abs(normal.reduce((sum,n,k)=>sum+n*A[k],0))/Math.hypot(...normal);
 assert(Math.abs(faceDistance-1)<1e-12);assert.equal(answer('sphere-contact-transfer'),'3与1');
 for(let i=0;i<=360;i++){const t=i*Math.PI/180;assert(3*Math.cos(t)+4*Math.sin(t)<=5+1e-12);}
 assert.equal(3*(3/5)+4*(4/5),5);assert.equal(answer('cauchy-check'),'5');
 for(let x=.01;x<5;x+=.01)assert(1/x+4/(5-x)>=9/5-1e-12);
 assert(Math.abs(1/(5/3)+4/(10/3)-9/5)<1e-12);assert.equal(answer('cauchy-transfer'),'9/5');
 let ways=0;for(let length=1;length<=5;length++)for(let mask=0;mask<2**length;mask++){
  const steps=Array.from({length},(_,i)=>1+((mask>>i)&1));if(steps.reduce((a,b)=>a+b,0)===5)ways++;
 }
 assert.equal(ways,8);assert.equal(answer('fibonacci-transfer'),String(ways));assert.equal(answer('fibonacci-check'),'13');
});
test('binary-star and orbit comparisons satisfy both force equations and energy signs',()=>{
 const close=(a,b)=>assert(Math.abs(a-b)<1e-9);
 for(const [m1,m2]of [[2,1],[3,5],[4,4]]){
  const G=1,d=6,r1=m2*d/(m1+m2),r2=m1*d/(m1+m2),omega2=G*(m1+m2)/d**3,F=G*m1*m2/d**2;
  close(r1+r2,d);close(m1*r1,m2*r2);close(F,m1*omega2*r1);close(F,m2*omega2*r2);
 }
 const mu=32,r1=2,r2=8,v1=Math.sqrt(mu/r1),v2=Math.sqrt(mu/r2),T=r=>2*Math.PI*Math.sqrt(r**3/mu);
 close(v2/v1,.5);close(T(r2)/T(r1),8);assert(-mu/(2*r2)>-mu/(2*r1));
 // At the old radius, an impulsive prograde burn adds kinetic energy before altitude changes.
 const burnV=1.1*v1;assert(burnV<Math.sqrt(2*mu/r1));assert(burnV**2/r1>mu/r1**2);
 const correct=id=>{const q=content.physics.byQuestion[id];return q.options[q.answer];};
 assert.equal(correct('binary-stars-basic'),'a、2a');assert.equal(correct('binary-stars-transfer'),'周期相同');assert.equal(correct('orbit-transfer-transfer'),'1/2、8');
});
test('book indices cover the photographed top-level structure without fabricating missing word lists',()=>{
 const b=load('biology-app/textbook-data.js'),p=load('physics-app/textbook-data.js'),c=load('chemistry-app/互动复习/textbook-data.js'),m=load('math-app/textbook-data.js'),e=load('english-app/textbook-data.js'),z=load('chinese-app/textbook-data.js'),v=load('english-vocab-app/textbook-data.js');
 assert.equal(b.chapters.length,10);assert.equal(b.chapters.flatMap(c=>c.topics).filter(t=>/^第\d+讲/.test(t.title)).length,53);assert.equal(p.chapters.length,16);assert.equal(c.chapters.length,14);assert.equal(m.chapters.length,11);assert.equal(e.chapters.slice(0,7).flatMap(c=>c.topics).length,36);assert.equal(z.chapters.length,5);assert.equal(z.chapters.flatMap(c=>c.topics).filter(t=>!t.title.includes('古诗')).length,28);assert.equal(v.chapters.flatMap(c=>c.topics).length,36);assert(v.chapters.every(c=>c.topics.every(t=>t.links.length===0)));assert.match(v.limitations,/不代表这36个教材单元/);
});
test('every directory link resolves to shipped content and every photo reference is reviewed',()=>{
 const manifest=load('docs/textbook/source-manifest.json'),sources=new Map(manifest.files.map(f=>[f.path,f]));
 assert.equal(sources.size,manifest.count);assert.equal(manifest.files.length,manifest.count);
 if(fs.existsSync(path.join(root,'contents-textbook')))for(const[name,entry]of sources){
  const bytes=fs.readFileSync(path.join(root,name));assert.equal(bytes.length,entry.bytes,name);
  assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),entry.sha256,name);
 }
 const box={};vm.createContext(box);vm.runInContext(read(apps.chemistry+'/cards.js')+';globalThis.data=cards;',box);const chemistry=new Set(box.data.map(c=>c.id));
 for(const[s,app]of Object.entries(apps)){const d=load(app+'/textbook-data.js');for(const c of d.chapters)for(const t of c.topics){assert(sources.has(path.posix.join(d.sourceDirectory,t.image||c.image)));assert(t.page===null||Number.isInteger(t.page)&&t.page>0);for(const l of t.links){assert(l.label);if(s==='chemistry')assert(chemistry.has(l.id));else assert((content[s]?.nodes||content[s]?.grammar||[]).some(n=>n.id===l.id),s+':'+l.id);}}}
});
test('rendered catalogue has accessible search, correctly escaped text and native study actions',()=>{
 const G=load('shared/textbook-guide.js');for(const[s,app]of Object.entries(apps)){const d=load(app+'/textbook-data.js'),html=G.render(d);assert.match(html,/type="search"/);assert.match(html,/data-tb-results/);if(s!=='vocab')assert.match(html,/class="tb-link"/);assert(!html.includes('undefined'));}
 const d=structuredClone(load('biology-app/textbook-data.js'));d.title='<script>bad</script>';assert(!G.render(d).includes('<script>'));assert.match(G.results(d,'第14讲'),/找到 1 项/);assert.match(G.results(d,'不存在的章目XYZ'),/没有匹配项/);
});
test('catalogue does not write mastery or local storage; reading uses existing app exposure paths',()=>{const code=read('shared/textbook-guide.js');assert(!/localStorage|\.submit\(/.test(code));for(const s of ['biology','chinese']){const P=load(s+'-app/progress.js'),F=load(s+'-app/foundations.js'),state=P.fresh(),id=s==='biology'?'mitosis':'drama';F.expose(state,id,1000);assert.equal(P.status(state,id,1000).attempts,0);assert.equal(F.status(state,id,1000).attempts,0);assert.equal(F.status(state,id,1000).read,true);}});
test('new mathematical answers match independently enumerated or computed results',()=>{
 const c=content.math,answer=id=>{const q=c.byCheck[id];return q.options[q.answer];};assert.equal(answer('binomial-check'),String(6*4));assert.equal(answer('binomial-transfer'),'6');assert.equal(answer('tangent-transfer'),String([-1,1].filter(t=>-t*t===-1).length));assert.equal(answer('solid-metric-check'),String(12*3/3));assert.equal(answer('total-probability-transfer'),'3/8');assert.equal((3/4)*(1/4)+(1/4)*(3/4),3/8);assert.equal(answer('normal-distribution-check'),((1-.6826)/2).toFixed(4));
});
test('new diagnostic exercises require a valid answer and a valid explanation',()=>{for(const s of ['biology','chinese','physics']){const c=content[s],P=load(s+'-app/progress.js'),old=load('tests/fixtures/pre-textbook-answer-keys.json')[s];for(const n of c.nodes.filter(n=>!old[n.checks[0].id])){const state=P.fresh();for(const mode of ['basic','transfer']){const d=P.draft(state,n.id,mode),q=c.byQuestion[d.questionId];d.answer=q.answer;assert.throws(()=>P.submit(state,n.id,mode,1000));d.reason=q.reasonAnswer;P.submit(state,n.id,mode,1000);assert.equal(P.status(state,n.id,1000).lastCorrect,true);}}}});
test('all seven index pages load the guide before app startup, and offline bundles include it',()=>{
 for(const[s,app]of Object.entries(apps)){const html=read(app+'/index.html');for(const f of ['textbook-data.js','textbook-guide.js','textbook-guide.css']){assert(html.includes(f));assert.equal(load(app+'/textbook-guide.js').results(load(app+'/textbook-data.js'),''),load('shared/textbook-guide.js').results(load(app+'/textbook-data.js'),''),s+': shared catalogue output without optional study hooks');if(s!=='chemistry')assert(read(app+'/sw.js').includes('"'+f+'"'),s+':'+f);}assert(html.indexOf('src="textbook-guide.js"')<html.indexOf('src="app.js'));}
 for(const p of ['math-app/mobile/android/stage-web.py','math-app/mobile/ios/Scripts/copy-web.sh'])for(const f of ['textbook-data.js','textbook-guide.js','textbook-guide.css'])assert(read(p).includes(f));
});
test('chemistry reveals every card, including textbook cards without a legacy teaching unit',()=>{
 const box={topicNames:Object.fromEntries(Array.from({length:11},(_,i)=>[String(i+1).padStart(2,'0'),'topic']))};
 vm.createContext(box);
 vm.runInContext(read(apps.chemistry+'/cards.js')+'\n'+read(apps.chemistry+'/syllabus.js')+'\n'+`
 const esc=s=>String(s),revealedCards=new Set(),ratedCards=new Set(),records={},labels=['忘了','模糊','记得'];
 const ChemChecks={cardExposure(){},link(){return '';}};
 const ChemStudy={cardLinks(id){return '<span data-study-card="'+id+'"></span>';}};
 const sourceLinks=()=>'',activityLinks=()=>'',pastPapers=topic=>'paper:'+topic,resources=html=>html;
 const buttons=(items,key)=>items.map((label,i)=>'<button data-'+key+'="'+i+'">'+label+'</button>').join('');
 const show=(section,html)=>{globalThis.rendered={section,html};};
 let queue=[],index=0,origin='home';
 `,box);
 const app=read(apps.chemistry+'/app.js');
 vm.runInContext(app.slice(app.indexOf('function review(revealed){'),app.indexOf('function continueRound()')),box);
 vm.runInContext('globalThis.allCards=cards;',box);
 for(const card of box.allCards){
  box.cardId=card.id;
  vm.runInContext('queue=[cards.find(c=>c.id===cardId)];review(true);',box);
  assert.equal(box.rendered.section,'answer',card.id);
  assert.match(box.rendered.html,/data-rate="0"/,card.id);
  assert(box.rendered.html.includes('data-study-card="'+card.id+'"'),card.id+': study links remain available');
  if(card.id.startsWith('tb-')){assert(box.rendered.html.includes(card.a),card.id);assert(!box.rendered.html.includes('paper:'),card.id);}
  else assert.match(box.rendered.html,/paper:\d{2}/,card.id);
 }
});
