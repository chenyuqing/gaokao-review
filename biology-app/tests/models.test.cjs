const test=require('node:test'),assert=require('node:assert/strict');
const M=require('../lab-model.js'),P=require('../progress.js');
test('meiosis counts one selected cell, including anaphase II',()=>{
 assert.deepEqual(M.stages.map(s=>s.chromosomes),[4,4,4,4,4,2,2,4,2]);
 assert.deepEqual(M.stages.map(s=>s.dna),[4,8,8,8,8,4,4,4,2]);
 assert.equal(M.stages[8].cells,4);
});
test('gamete probabilities and Punnett combinations sum to one',()=>{
 for(const a of ['AA','Aa','aa','AaBb','AABB','aabb','Aabb','aaBb']){
  assert.equal(M.gametes(a).reduce((sum,g)=>sum+g.p,0),1);
  assert.equal(Object.values(M.cross(a,a).summary).reduce((sum,p)=>sum+p,0),1);
 }
 assert.deepEqual(M.cross('Aa','Aa').summary,{AA:.25,Aa:.5,aa:.25});
 assert.deepEqual(M.cross('AaBb','aabb').summary,{AaBb:.25,Aabb:.25,aaBb:.25,aabb:.25});
 assert.throws(()=>M.cross('Aa','AaBb'));
});
test('net photosynthesis, compensation and darkness preserve gross minus respiration',()=>{
 assert.equal(M.photo(0,5).net,-5);assert(Math.abs(M.photo(25/3,5).net)<1e-8);
 for(const l of [0,20,50,100]){const p=M.photo(l,5);assert.equal(p.net,p.gross-5);}
 assert(M.photo(100,5).gross>M.photo(50,5).gross);
});
test('expression drafts restore without claiming mastery',()=>{
 const s=P.fresh();s.writing.meiosis={original:'同源分开',revision:'姐妹着丝粒不分裂',revealed:true,reviewed:true};s.view.route='writing';s.view.nodeId='meiosis';
 const restored=P.normalize(JSON.parse(JSON.stringify(s)));
 assert.deepEqual(restored.writing,s.writing);assert.equal(restored.view.route,'writing');assert.equal(P.status(restored,'meiosis').verified,false);
});
