const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const C=require('../learning-content'),L=require('../learning-model'),P=require('../progress'),katex=require('../vendor/katex-0.19.1/katex.min');
const time=new Date('2026-12-04T12:00:00+08:00').getTime(),D=L.DAY;
function answer(s,id,kind,correct,now,hint=false,effort='ok'){const d=L.draft(s,id,kind,true),q=C.byCheck[d.checkId];d.selected=correct?q.answer:(q.answer+1)%4;d.hint=hint;d.effort=effort;return L.submit(s,id,now);}
test('method tree covers ten chapters and all 80 source lectures; dependencies form a DAG',()=>{
 assert.equal(C.nodes.length,35);assert.equal(new Set(C.nodes.map(n=>n.id)).size,35);assert.equal(new Set(C.nodes.map(n=>n.chapterId)).size,10);
 const context={};vm.createContext(context);vm.runInContext(fs.readFileSync(require.resolve('../book.js'),'utf8')+';globalThis.B=MathBook',context);
 const lectures=context.B.units.filter(u=>u.volumeId==='main'&&u.kind==='lecture');assert.equal(lectures.length,80);
 for(const u of lectures)assert.ok(C.nodes.some(n=>n.bookIds.includes(u.id)),u.id);
 const visited=new Set(),active=new Set();function visit(id){assert.ok(C.byId[id],id);assert.ok(!active.has(id),'cycle at '+id);if(visited.has(id))return;active.add(id);C.byId[id].prerequisites.forEach(visit);active.delete(id);visited.add(id);}
 C.nodes.forEach(n=>{visit(n.id);for(const id of [...n.related,...n.prerequisites])assert.ok(C.byId[id],id);for(const id of n.bookIds)assert.ok(context.B.unit(id),id);assert.equal(n.steps.length,3);assert.ok(n.why&&n.boundary&&n.recall&&n.explain);});
});
test('all 70 original checks have unique choices and strict mathematical rendering',()=>{
 assert.equal(Object.keys(C.byCheck).length,70);
 for(const q of Object.values(C.byCheck)){assert.equal(q.options.length,4);assert.equal(new Set(q.options).size,4);assert.ok(q.answer>=0&&q.answer<4);assert.doesNotThrow(()=>katex.renderToString(q.formula,{throwOnError:true,strict:'error'}),q.id);assert.ok(!/[\u0000-\u0008\u000b-\u001f]/.test(q.formula),q.id);}
});
test('worked derivations render and parameter boundaries agree',()=>{
 for(const n of C.nodes.filter(n=>n.worked)){for(const tex of [n.worked.prompt,...n.worked.steps.map(s=>s[2])])assert.doesNotThrow(()=>katex.renderToString(tex,{throwOnError:true,strict:'error'}));}
 for(const a of [-2,0,.5,1,2,3]){const x=Math.max(0,Math.min(2,a));const formula=a<0?1:a<=2?1-a*a:5-4*a;assert.equal(x*x-2*a*x+1,formula);}
 for(let n=1;n<=12;n++)assert.equal(Array.from({length:n},(_,i)=>(i+1)*2**(i+1)).reduce((a,b)=>a+b,0),(n-1)*2**(n+1)+2);
});
test('computed independent examples check boundary changes and transfer answers',()=>{
 const selected=id=>C.byCheck[id].options[C.byCheck[id].answer];
 assert.equal(selected('range-transfer'),Array.from({length:5},(_,i)=>i-2).filter(x=>x>-2&&x<=2).map(x=>x<0?'−'+(-x):String(x)).join(', '));
 assert.equal(selected('amgm-transfer'),'最小值'+(3*3+4)+'/3');
 assert.equal(selected('quadratic-check'),'x=1，最小值'+((1-3)**2+2));
 assert.equal(selected('extrema-transfer'),'最大值'+(3**3-3*3));
 assert.equal(selected('trig-transform-transfer'),String(Math.hypot(1,Math.sqrt(3))));
 assert.equal(selected('line-circle-transfer'),String(2*Math.sqrt(25-9)));
 assert.equal(selected('vieta-check'),String(3**2-4));
 assert.equal(selected('variance-transfer'),String(2**2*4));
 assert.equal(selected('counting-check'),5*4+'种');assert.equal(selected('counting-transfer'),5*4/2+'种');
 assert.equal(selected('distributions-check'),String(10*.3));
 for(let n=1;n<=12;n++){assert.equal((n*n+2*n)-((n-1)**2+2*(n-1)),2*n+1);assert.ok(Math.abs(Array.from({length:n},(_,i)=>1/((i+1)*(i+2))).reduce((a,b)=>a+b,0)-n/(n+1))<1e-12);assert.equal(2*(2**n-1)+1,2**(n+1)-1);}
 const coins=['HH','HT','TH','TT'].filter(x=>x.includes('H'));assert.equal(coins.filter(x=>x==='HH').length/coins.length,1/3);
 for(const x of [-2,0,1,2,4,8]){const ratio=(x-1)/(x-3);assert.equal(ratio>=0,x<=1||x>3);}
});
test('same-minute success, midnight and repeated clicks never count as delayed verification',()=>{
 const s=L.fresh();const e=answer(s,'range','check',false,time);const d=s.drafts.range;d.selected=0;assert.equal(L.submit(s,'range',time+1),e);assert.equal(s.events.length,1);
 answer(s,'range','check',true,time+60000);answer(s,'range','transfer',true,time+120000);assert.equal(L.status(s,'range',time+120000).delayed,0);assert.equal(L.status(s,'range').verified,false);
 const midnight=Date.parse('2026-12-04T23:59:00+08:00'),s2=L.fresh();answer(s2,'range','check',true,midnight);answer(s2,'range','transfer',true,midnight+120000);assert.equal(L.status(s2,'range').delayed,0);
});
test('delay uses most recent hint; changing question does not remove assistance',()=>{
 const s=L.fresh();answer(s,'range','check',true,time);L.exposure(s,'range',time+D-1000);answer(s,'range','transfer',true,time+D);assert.equal(L.status(s,'range').delayed,0);assert.equal(s.events.at(-1).hint,true);
 answer(s,'range','check',true,time+3*D);assert.equal(L.status(s,'range').delayed,1);
});
test('delayed correct attempts grow intervals; effort, errors and hints reduce confidence',()=>{
 const easy=L.fresh(),hard=L.fresh();for(const s of [easy,hard])answer(s,'range','check',true,time);
 answer(easy,'range','transfer',true,time+D);answer(hard,'range','transfer',true,time+D,false,'hard');
 assert.ok(L.status(easy,'range').stability>L.status(hard,'range').stability);
 answer(easy,'range','check',true,time+4*D);assert.equal(L.status(easy,'range',time+4*D).verified,true);
 answer(easy,'range','transfer',false,time+10*D);const r=L.status(easy,'range',time+10*D);assert.equal(r.verified,false);assert.equal(r.transfer,false);assert.equal(r.retention,null);assert.equal(r.due,time+10*D+600000);
 answer(easy,'range','check',true,time+12*D,true);assert.equal(L.status(easy,'range').delayed,0);
});
test('a repeated same-day answer cannot postpone an already scheduled review',()=>{
 const s=L.fresh();answer(s,'range','check',true,time);const due=L.status(s,'range').due;
 answer(s,'range','transfer',true,time+60*60000);assert.equal(L.status(s,'range').due,due);assert.equal(L.status(s,'range').delayed,0);
});
test('tree states, notes, pending answers and evidence survive local save/load and export normalization',()=>{
 const s=P.empty();answer(s.learning,'range','check',true,time);s.learning.notes.range='交集必须同时满足两个条件。';s.learning.view={nodeId:'range',tab:'transfer',mode:'graph',query:'范围',chapter:'sets'};L.draft(s.learning,'range','transfer',true).selected=1;
 const db={raw:null,getItem(){return this.raw},setItem(_,v){this.raw=v}};P.save(s,db);const restored=P.load(db);
 assert.deepEqual(restored.learning,s.learning);assert.deepEqual(P.normalize(JSON.parse(JSON.stringify(s))).learning,s.learning);
 assert.equal(P.normalize({schema:2,records:[]}).learning.events.length,0);
});
test('corrupt learning data backs up raw state instead of silently claiming mastery',()=>{
 const raw=JSON.stringify({schema:2,learning:{schema:2,events:[]}}),writes=new Map(),db={getItem:()=>raw,setItem:(k,v)=>writes.set(k,v)};const s=P.load(db);assert.ok(s.recovery);P.save(s,db);assert.ok([...writes.values()].includes(raw));
 assert.throws(()=>L.normalize({schema:1,events:[{type:'answer',id:'bad',nodeId:'range',at:time}]}));
});
test('review priority can redirect a failed method to its weak prerequisite; deferral persists',()=>{
 const s=L.fresh();answer(s,'quadratic','check',false,time);const tasks=L.recommendations(s,20,time+600000);assert.equal(tasks[0].node.id,'domain');assert.equal(tasks[1].node.id,'quadratic');
 L.defer(s,'quadratic',time+600000);assert.ok(!L.due(s,time+600001).some(x=>x.node.id==='quadratic'));const copy=L.normalize(JSON.parse(JSON.stringify(s)));assert.equal(copy.deferred.quadratic,s.deferred.quadratic);assert.ok(L.due(copy,time+D+600001).some(x=>x.node.id==='quadratic'));
});
test('forgetting curve has no value before evidence and decays between attempts',()=>{
 const s=L.fresh();assert.equal(L.status(s,'range',time).retention,null);answer(s,'range','check',true,time);
 assert.equal(L.status(s,'range',time).retention,1);assert.ok(L.status(s,'range',time+D).retention>L.status(s,'range',time+2*D).retention);assert.ok(Math.abs(L.status(s,'range',time+D).retention-.85)<1e-12);
});
test('all deployment asset lists include the new offline modules',()=>{
 for(const file of ['index.html','sw.js','mobile/ios/Scripts/copy-web.sh','mobile/android/stage-web.py','mobile/android/verify-apks.py']){const text=fs.readFileSync(require.resolve('../'+file),'utf8');for(const asset of ['learning-content.js','learning-model.js','learning-ui.js'])assert.ok(text.includes(asset),file+' missing '+asset);}
});
