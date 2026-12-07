const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const D=require('../study-data.js'),M=require('../study-model.js'),C=require('../content.js'),P=require('../progress.js'),F=require('../foundations.js');
const root=path.resolve(__dirname,'../..'),T=Date.UTC(2026,11,6);
test('every reviewed map retains image bytes, scaled geometry, arrows and explicit learning destinations',()=>{
 assert.equal(D.maps.length,22);assert.equal(M.search().length,168);
 for(const m of D.maps){
  const bytes=fs.readFileSync(path.join(root,'biology-app',m.file)),post=JSON.parse(fs.readFileSync(path.join(root,'docs/verification/2026-12-06-biology-knowledge-map-review/map-'+m.id+'/local-postprocess.json')));
  assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),post.output_sha256);
  assert.equal(m.width,bytes.readUInt32BE(16));assert.equal(m.height,bytes.readUInt32BE(20));assert.equal(m.nodes.map(n=>n.letter).join(''),'ABCDEFGH');
  for(const n of m.nodes){assert(n.bounds[0]>=0&&n.bounds[1]>=0&&n.bounds[2]<=m.width&&n.bounds[3]<=m.height);assert(n.bounds[2]>n.bounds[0]&&n.bounds[3]>n.bounds[1]);
   if(m.id==='00'){assert(n.targetMaps.every(M.knownMap));continue;}
   assert(n.focus.length>=30);assert(n.concepts.length>0);assert(Object.hasOwn(C.byId,n.methodId));assert(n.lessonIds.every(id=>Object.hasOwn(C.lessons,id)));
   for(const c of n.concepts){const original=C.lessons[c.lessonId].concepts[c.index];assert.equal(c.definition,original.definition);assert.equal(c.example,original.example);}
  }
  for(const e of m.edges){assert(m.nodes.some(n=>n.letter===e.from_));assert(m.nodes.some(n=>n.letter===e.to));assert.equal(e.direction,'forward');}
 }
 assert.equal(D.maps.flatMap(m=>m.edges).length,194);
 assert(C.nodes.every(n=>M.forLesson(n.id).length>0));
});
test('all 53 numbered textbook lectures and extra topics connect to maps',()=>{assert.equal(D.catalogue.filter(c=>c.lesson).length,53);assert.equal(D.catalogue.length,66);assert(D.catalogue.every(c=>c.maps.length&&c.maps.every(M.knownMap)));});
test('search finds selected concepts and obeys topic filters',()=>{assert(M.search('同源染色体').length>0);assert(M.search('同源染色体').length<168);assert(M.search('', '06').every(n=>n.mapId==='06'));assert.equal(M.search('不存在的内容xyz').length,0);});
test('partial map reading protects recall independence without claiming the full lesson has been read',()=>{
 const s=P.fresh(),id='meiosis';P.draft(s,id).answer=1;F.draft(s,id,T).answer='先写下的原稿';const before=structuredClone(s.drafts[id+':basic']);
 for(const k of M.exposureIds({route:'study-node',studyNodeId:'06-C'})){P.expose(s,k,T+1);F.expose(s,k,T+1,true);}
 assert.equal(F.status(s,id,T+1).read,false);assert.equal(F.draft(s,id,T+1).assisted,true);assert.equal(s.drafts[id+':basic'].answer,before.answer);assert.equal(s.drafts[id+':basic'].id,before.id);assert.equal(s.drafts[id+':basic'].hint,true);assert.equal(P.status(s,id,T+1).attempts,0);assert.equal(P.status(s,id,T+1).verified,false);
 const normalized=P.normalize(JSON.parse(JSON.stringify(s)));assert.equal(F.status(normalized,id,T+1).read,false);assert.equal(normalized.foundations.events[0].partial,true);
 F.expose(s,id,T+2);assert.equal(F.status(s,id,T+2).read,true);
});
test('study navigation imports safely while retaining old answers, notes and writing',()=>{const s=P.fresh();s.notes.meiosis='旧笔记';const d=P.draft(s,'meiosis','transfer');d.work='独立思路';d.answer=2;s.view={...s.view,route:'study-node',studyNodeId:'06-C',studyMapId:'06',studyZoom:3,studyExampleOpen:true};const restored=P.normalize(JSON.parse(JSON.stringify(s)));assert.equal(restored.view.route,'study-node');assert.equal(restored.view.studyNodeId,'06-C');assert.equal(restored.view.studyZoom,3);assert.equal(restored.view.studyExampleOpen,true);assert.equal(restored.notes.meiosis,'旧笔记');assert.deepEqual(restored.drafts,s.drafts);
 const bad=M.normalizeView({studyMapId:'constructor',studyNodeId:'__proto__',studyZoom:Infinity,studyGroup:'00',studyQuery:17});assert.equal(bad.studyMapId,'00');assert.equal(bad.studyNodeId,'01-A');assert.equal(bad.studyZoom,1);assert.equal(bad.studyGroup,'all');assert.equal(bad.studyQuery,'');
});
