const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const K=require('../knowledge-content.js'),M=require('../learning-map-data.js'),C=require('../content.js'),P=require('../progress.js');
global.katex=require('../vendor/katex-0.19.1/katex.min.js');const F=require('../formulas.js');
test('every map position has reviewed image geometry and an actionable destination',()=>{
 assert.equal(M.length,17);const concepts=new Set();
 for(const m of M){assert.equal(m.nodes.length,8);const file=fs.readFileSync(path.join(__dirname,'..',m.file));assert.equal(crypto.createHash('sha256').update(file).digest('hex'),m.sha256);
  for(const n of m.nodes){const [x,y,r,b]=n.bounds;assert(x>=0&&y>=0&&r>x&&b>y&&r<=m.width&&b<=m.height);if(m.id==='00')assert(n.targetMaps.every(id=>M.some(x=>x.id===id)));else{assert(K.byId[n.conceptId]);concepts.add(n.conceptId);}}
  for(const edge of m.edges)assert(m.nodes.some(n=>n.letter===edge.from_)&&m.nodes.some(n=>n.letter===edge.to));
 }
 assert.deepEqual([...concepts].sort(),K.nodes.map(n=>n.id).sort());
});
test('concept lessons have different examples and checks, valid training links and safe equations',()=>{
 assert.equal(K.nodes.length,111);assert.equal(new Set(K.nodes.map(n=>n.id)).size,K.nodes.length);
 for(const n of K.nodes){assert(n.definition&&n.why&&n.boundary&&n.example.steps.length>=2&&n.quiz.reason);assert.notEqual(n.example.prompt,n.quiz.prompt);assert(n.quiz.answer>=0&&n.quiz.answer<n.quiz.options.length);assert(n.methodIds.length&&n.methodIds.every(id=>C.byId[id]));
  for(const text of [n.definition,n.why,n.boundary,n.example.prompt,...n.example.steps,n.quiz.prompt,...n.quiz.options,n.quiz.reason])assert(!F.text(text).includes('data-math-error'),n.id+text);
 }
 for(const edge of K.prerequisites)assert(K.byId[edge.from]&&K.byId[edge.to]&&edge.reason.length>8);
});
test('knowledge checks survive export normalization without creating mastery events',()=>{
 const s=P.fresh();s.knowledge.checks.position={selected:0,submitted:true};s.view.route='knowledge';s.view.knowledgeId='position';s.view.lane='maps';s.view.mapId='01';
 const loaded=P.normalize(JSON.parse(JSON.stringify(s)));assert.deepEqual(loaded.knowledge,s.knowledge);assert.equal(loaded.view.knowledgeId,'position');assert.equal(loaded.view.mapId,'01');assert.deepEqual(loaded.events,[]);assert.equal(P.status(loaded,'kinematics').attempts,0);
 s.knowledge.checks['__bad__']={selected:0,submitted:true};s.knowledge.checks.velocity={selected:99,submitted:true};assert.deepEqual(Object.keys(P.normalize(s).knowledge.checks),['position']);
});
test('reading a linked concept marks existing unfinished method work as assisted and preserves it',()=>{
 const s=P.fresh(),d=P.draft(s,'kinematics','basic');d.work='我的原草稿';d.answer=0;P.expose(s,'kinematics');const loaded=P.normalize(JSON.parse(JSON.stringify(s)));assert.equal(loaded.drafts['kinematics:basic'].work,'我的原草稿');assert.equal(loaded.drafts['kinematics:basic'].answer,0);assert.equal(loaded.drafts['kinematics:basic'].hint,true);
});
