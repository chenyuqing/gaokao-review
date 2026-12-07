const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const K=require('../knowledge-content'),M=require('../learning-map-model'),L=require('../learning-model'),C=require('../learning-content'),P=require('../progress'),katex=require('../vendor/katex-0.19.1/katex.min');
test('tutor receives the current concept, example and choices without leaking unchecked quiz reasoning',()=>{
 const vm=require('node:vm'),context={MathKnowledge:K,MathLearningMaps:M,MathLearning:L,MathLearningContent:C};vm.createContext(context);vm.runInContext(fs.readFileSync(require.resolve('../knowledge-ui'),'utf8'),context);
 const state=P.empty();state.learning.knowledge.id='parabola';const ui=context.MathKnowledgeUI.create({state});
 const pending=ui.context();assert.match(pending.text,/y\^2=12x/);assert.ok(pending.text.includes(K.byId.parabola.quiz.options.join(''))===false);for(const option of K.byId.parabola.quiz.options)assert.ok(pending.text.includes(option));assert.ok(!pending.text.includes(K.byId.parabola.quiz.reason));
 state.learning.knowledge.answers.parabola={selected:2,submitted:true};assert.ok(ui.context().text.includes(K.byId.parabola.quiz.reason));assert.equal(state.learning.events.length,0);
});
test('every topic-map concept opens its own lesson, with valid prerequisites and renderable examples',()=>{
 assert.equal(K.nodes.length,84);assert.equal(new Set(K.nodes.map(n=>n.id)).size,84);
 const mapped=Object.values(M.byNode).filter(n=>n.mapId!=='00');assert.equal(new Set(mapped.map(n=>n.conceptId)).size,75);
 for(const n of mapped)assert.ok(K.byId[n.conceptId],n.id);
 const done=new Set(),active=new Set();function visit(id){assert.ok(!active.has(id),'cycle '+id);if(done.has(id))return;active.add(id);for(const p of K.byId[id].prerequisites){assert.ok(K.known(p.id));assert.ok(p.reason.length>8);visit(p.id);}active.delete(id);done.add(id);}
 for(const n of K.nodes){visit(n.id);for(const value of [n.definition,n.why,n.boundary,n.example.reason,n.quiz.reason]){assert.ok(value.trim(),n.id);assert.ok(!value.includes('待补'),n.id);}
  for(const value of [n.formula,n.example.given,n.example.result,n.quiz.formula]){if(!value||(/[\u4e00-\u9fff]/.test(value)&&!value.includes('\\')))continue;assert.doesNotThrow(()=>katex.renderToString(value,{throwOnError:true,strict:'error'}),n.id);}
  n.methodIds.forEach(id=>assert.ok(C.byId[id],id));assert.equal(n.quiz.options.length,4);assert.equal(new Set(n.quiz.options).size,4);assert.ok(Number.isInteger(n.quiz.answer)&&n.quiz.answer>=0&&n.quiz.answer<4);
 }
});
test('complaint cases have distinct definitions and independent numerical checks agree',()=>{
 assert.match(K.byId['unit-circle'].definition,/cos α=x/);assert.match(K.byId.parabola.definition,/准线/);assert.match(K.byId['fixed-geometry'].definition,/定线/);
 const choice=id=>K.byId[id].quiz.options[K.byId[id].quiz.answer];
 assert.equal(choice('unit-circle'),String(Math.round(Math.sin(3*Math.PI/2))).replace('-','−'));
 assert.equal(choice('parabola'),'(0,'+8/4+')');
 for(const k of [-20,-1,0,2,17])assert.equal(k*(-2+2)-1,-1);assert.equal(choice('fixed-geometry'),'（−2,−1）'.replace('（','(').replace('）',')'));
 assert.equal(choice('geometric-sequence'),String(5*4));assert.equal(choice('sequence-sum'),[1/2,1/6,1/12].reduce((a,b)=>a+b,0)===.75?'3/4':'invalid');
 assert.equal(choice('cauchy'),String(Math.hypot(3,4)*Math.sqrt(4)));assert.equal(choice('sampling'),(2*.15).toFixed(2));
});
test('worked examples lead to valid new exercises rather than their own prompt',()=>{
 for(const e of M.examples){const q=C.byCheck[e.practiceCheckId];assert.ok(q,e.id);assert.equal(q.nodeId,e.ownerId);assert.equal(q.kind,'transfer');assert.notEqual(q.formula,C.byId[e.ownerId].worked.prompt,e.id);}
 assert.equal(M.examples.find(e=>e.ownerId==='amgm').practiceCheckId,'amgm-fixed-sum');
 const count=n=>n===0?1:n<0?0:count(n-1)+count(n-3);assert.equal(count(4),3);assert.match(C.byCheck['fibonacci-after-worked'].options[C.byCheck['fibonacci-after-worked'].answer],/3/);
});
test('specific follow-up questions preserve other pending choices across save, hints and restoration',()=>{
 const p=P.empty(),s=p.learning,old=L.draft(s,'amgm','transfer');old.selected=2;old.effort='hard';
 const fresh=L.draft(s,'amgm','transfer',false,'amgm-fixed-sum');fresh.selected=1;
 assert.notEqual(old.id,fresh.id);assert.equal(s.questionDrafts[old.checkId].selected,2);
 L.exposure(s,'amgm',1000);const restored=P.normalize(JSON.parse(JSON.stringify(p))).learning;
 assert.equal(restored.drafts.amgm.hint,true);assert.equal(restored.questionDrafts[old.checkId].hint,true);
 const resumed=L.draft(restored,'amgm','transfer',false,old.checkId);assert.equal(resumed.id,old.id);assert.equal(resumed.selected,2);assert.equal(resumed.effort,'hard');
 assert.equal(L.draft(restored,'amgm','transfer',false,fresh.checkId).id,fresh.id);assert.equal(restored.events.filter(e=>e.type==='answer').length,0);
 assert.deepEqual(L.normalize(restored),restored);
});
test('legacy backups and new concept answers preserve actual method history without inventing mastery',()=>{
 const p=P.empty();delete p.learning.knowledge;delete p.learning.questionDrafts;p.learning.notes.range='原笔记';L.draft(p.learning,'range').selected=1;
 const migrated=P.normalize(JSON.parse(JSON.stringify(p)));assert.equal(migrated.learning.notes.range,'原笔记');assert.equal(migrated.learning.drafts.range.selected,1);
 migrated.learning.knowledge.answers.parabola={selected:2,submitted:true};migrated.learning.knowledge.revealed.parabola=true;
 const roundtrip=P.normalize(JSON.parse(JSON.stringify(migrated)));assert.deepEqual(roundtrip.learning,migrated.learning);assert.equal(L.status(roundtrip.learning,'vieta').attempts,0);
});
test('offline staging includes the actual concept lessons and shared UI',()=>{
 for(const file of ['index.html','sw.js','mobile/ios/Scripts/copy-web.sh','mobile/android/stage-web.py'])for(const asset of ['knowledge-content.js','knowledge-ui.js','knowledge.css'])assert.ok(fs.readFileSync(require.resolve('../'+file),'utf8').includes(asset),file+' '+asset);
});
