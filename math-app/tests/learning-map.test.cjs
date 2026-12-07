const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const M=require('../learning-map-model'),L=require('../learning-model'),C=require('../learning-content'),P=require('../progress');
test('shipped maps match reviewed images, letters, final coordinates and example references',()=>{
 const records=JSON.parse(fs.readFileSync(path.join(__dirname,'../../docs/verification/2026-12-06-math-reading-order/render-records.json')));
 assert.equal(M.maps.length,12);assert.equal(Object.keys(M.byNode).length,99);assert.equal(M.examples.length,11);
 for(const m of M.maps){const record=records.find(r=>r.id===m.id);const bytes=fs.readFileSync(path.join(__dirname,'..',m.file));assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),record.sha256);
  for(const [i,n] of m.nodes.entries()){assert.equal(n.letter,String.fromCharCode(65+i));const raw=record.nodes[i],[dx,dy]=record.content_offset,[a,b,c,d]=raw.box,[x,y,z,w]=raw.badge_bounds;
   assert.deepEqual(n.bounds,[Math.min(a,x)+dx,Math.min(b,y)+dy,Math.max(c,z)+dx,Math.max(d,w)+dy]);assert.ok(n.bounds[0]>=0&&n.bounds[1]>=0&&n.bounds[2]<=m.width&&n.bounds[3]<=m.height);n.methodIds.forEach(id=>assert.ok(C.byId[id]));n.targetMaps.forEach(id=>assert.ok(M.byMap[id]));}}
 for(const e of M.examples){assert.equal(C.byId[e.ownerId].worked.steps.length,e.steps.length);assert.ok(e.intro);for(const [i,s] of e.steps.entries()){assert.equal(s.sourceTitle,C.byId[e.ownerId].worked.steps[i][0]);s.nodeIds.forEach(id=>assert.ok(M.byNode[id]));s.exposureMethodIds.forEach(id=>assert.ok(C.byId[id]));}}
});
test('old graph migrates to reviewed maps without changing notes, pending choices or evidence',()=>{
 const raw=L.fresh();delete raw.atlas;raw.view.mode='graph';raw.notes.range='已写的解释';const d=L.draft(raw,'range');d.selected=2;
 const s=L.normalize(raw);assert.equal(s.view.mode,'atlas');assert.deepEqual(s.atlas,M.fresh());assert.deepEqual(s.drafts,raw.drafts);assert.deepEqual(s.notes,raw.notes);assert.deepEqual(s.events,raw.events);
});
test('map position, example progress and method return survive progress export/import',()=>{
 const p=P.empty();p.learning.view.mode='atlas';Object.assign(p.learning.atlas,{mapId:'01',nodeId:'map-01-derivative',exampleId:'worked-parameter-01',screen:'example',revealed:2,step:1,methodReturn:true,methodScroll:812,positions:{'01':{zoom:3,x:.72,y:.25}}});
 const old=L.draft(p.learning,'parameter');old.selected=1;const restored=P.normalize(JSON.parse(JSON.stringify(p)));
 assert.deepEqual(restored.learning.atlas,p.learning.atlas);assert.deepEqual(restored.learning.drafts,p.learning.drafts);assert.equal(restored.learning.events.length,0);
});
test('invalid or outdated map selection falls back without accepting inherited object keys',()=>{
 for(const value of [null,[],{mapId:'__proto__',exampleId:'constructor',nodeId:'prototype'}, {mapId:'01',nodeId:'map-07-amgm',exampleId:'deleted'}]){
  const s=M.normalize(value);assert.ok(Object.hasOwn(M.byMap,s.mapId));assert.equal(s.nodeId,'');assert.equal(s.exampleId,'');assert.equal(s.revealed,0);
 }
 const s=M.normalize({mapId:'07',exampleId:'worked-amgm-01',revealed:999,step:999,positions:{'07':{zoom:99,x:-12,y:Infinity}},methodScroll:-1});assert.equal(s.revealed,3);assert.equal(s.step,2);assert.deepEqual(s.positions['07'],{zoom:5,x:0,y:0});assert.equal(s.methodScroll,0);
});
