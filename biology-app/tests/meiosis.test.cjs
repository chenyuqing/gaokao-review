const test=require('node:test'),assert=require('node:assert/strict');
const M=require('../meiosis.js');
test('chromatid identities move continuously across all phase boundaries',()=>{
 for(const alternate of [false,true])for(let phase=1;phase<8;phase++)for(let h=0;h<4;h++)for(let sister=0;sister<2;sister++){
  const before=M.pose(phase-1e-5,h,sister,alternate),after=M.pose(phase+1e-5,h,sister,alternate);
  for(const key of Object.keys(before))assert(Math.abs(before[key]-after[key])<.001,phase+' '+key);
 }
});
test('sisters remain joined in division I, then move toward opposite division II poles',()=>{
 for(let h=0;h<4;h++){
  for(const phase of [2,3,4,5,6]){const a=M.pose(phase,h,0),b=M.pose(phase,h,1);assert.equal(a.x,b.x);assert.equal(a.y,b.y);}
  const a=M.pose(7,h,0),b=M.pose(7,h,1);assert.equal(a.x,b.x);assert(a.y<215&&b.y>215);
 }
});
test('each final daughter gets one long and one short chromosome in both orientations',()=>{
 for(const alternate of [false,true]){
  const cells=new Map();
  for(let h=0;h<4;h++)for(let sister=0;sister<2;sister++){const p=M.pose(8,h,sister,alternate),key=(p.x<300?'left':'right')+(p.y<215?'top':'bottom');const c=cells.get(key)||[];c.push(h);cells.set(key,c);}
  assert.equal(cells.size,4);
  for(const ids of cells.values()){assert.equal(ids.length,2);assert.equal(ids.filter(h=>h<2).length,1);}
  assert.deepEqual(cells.get('lefttop'),alternate?[0,3]:[0,2]);
 }
});
test('replication creates a sister without adding a new centromere position',()=>{
 for(let h=0;h<4;h++){assert.equal(M.pose(0,h,1).alpha,0);assert.equal(M.pose(1,h,1).alpha,1);assert.equal(M.pose(1,h,0).x,M.pose(1,h,1).x);}
});
