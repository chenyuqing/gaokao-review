const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..'),ctx={};vm.runInNewContext(fs.readFileSync(path.join(root,'book.js'),'utf8')+';globalThis.B=MathBook',ctx);const B=ctx.B,P=require('../progress.js');
test('all source pages have rendered assets and manifests (a separate audit identifies damage)',()=>{
 let total=0;
 for(const v of B.volumes){const folder=path.join(root,v.path),manifest=JSON.parse(fs.readFileSync(path.join(folder,'../manifest.json')));assert.equal(manifest.pageCount,v.pageCount);assert.equal(manifest.bytes,v.bytes);assert.match(manifest.sourceSha256,/^[0-9a-f]{64}$/);let bytes=0;for(let n=1;n<=v.pageCount;n++){const image=fs.readFileSync(path.join(root,B.pageAsset(n,v.id)));assert.equal(image.toString('ascii',0,4),'RIFF');assert.equal(image.toString('ascii',8,12),'WEBP');assert.equal(image.length,manifest.pageBytes[n]);bytes+=image.length;total++;}assert.equal(bytes,manifest.bytes);}
 assert.equal(total,968);
});
test('80 lectures and 37 extras are indexed with correct chapter counts and valid ranges',()=>{
 assert.deepEqual(Array.from(B.chapters.slice(0,10),c=>c.lectureCount),[7,11,9,10,5,6,10,11,3,8]);
 assert.equal(B.units.filter(u=>u.volumeId==='main').length,117);
 assert.equal(new Set(B.units.map(u=>u.id)).size,B.units.length);
 for(const u of B.units){assert.ok(Number.isInteger(u.start)&&u.start>0,u.id);assert.ok(u.start<=u.end&&u.end<=B.volume(u.volumeId).pageCount,u.id);assert.equal(u.start-u.printedStart,B.volume(u.volumeId).offset);if(u.answerId)assert.equal(B.unit(u.answerId).sourceId,u.id);}
});
test('every lecture links to its matching A or B exercise and the available lecture answer',()=>{
 const lectures=B.units.filter(u=>u.kind==='lecture');
 for(const u of lectures){const linked=B.related(u);assert.ok(linked.some(x=>x.kind==='practice'),u.id);assert.equal(linked.some(x=>x.kind==='answer'),!u.reading,u.id);for(const x of linked.filter(x=>x.kind==='practice')){assert.equal(x.chapterId,u.chapterId);assert.equal(x.number,u.number);}}
 const analytic=B.units.find(u=>u.volumeId==='main'&&u.chapterId==='analytic'&&u.number===1);
 assert.equal(B.unit(analytic.answerId).start,62);
 const trig=B.units.find(u=>u.volumeId==='main'&&u.chapterId==='trigonometry'&&u.number===5);
 assert.equal(B.related(trig).filter(u=>u.kind==='practice').length,2);
});
test('missing answer pages are explicit and cannot produce broken answer links',()=>{
 const sources=B.units.filter(u=>u.kind==='practice');assert.equal(sources.length,104);
 for(const u of sources){assert.ok(Number.isInteger(u.answerPrinted),u.id);if(u.answerPrinted>642){assert.equal(u.answerMissing,true);assert.equal(u.answerId,undefined);}else assert.ok(B.unit(u.answerId));}
 assert.equal(B.units.filter(u=>u.answerMissing).length,31);
 assert.ok(B.units.filter(u=>u.volumeId==='answers').every(u=>u.end<=160));
 assert.equal(B.pageLabel(160,'answers'),'书页 642 · PDF 160/160');
 assert.equal(B.pageLabel(112,'practice-b'),'书页 482 · PDF 112/112');
});
test('book state survives normalization alongside old attempts and handles volume bookmarks',()=>{
 const s=P.empty();s.records=[{id:'old',questionId:'q',chapterId:'sets',lessonId:'l',correct:true,submittedAt:'2026-12-03T08:00:00Z'}];s.book={lastUnit:'answer-book-sets-01',lastVolume:'answers',lastPage:3,mode:'center',positions:{'book-sets-01':8},completed:{'book-sets-01':{day:'2026-12-03'}},notes:{'book-sets-01':'第二题看不懂'},bookmarks:[7,'answers:3','answers:3','answers:200','bad:1']};s.plans['2026-12-04']=[{kind:'book',id:'book-sets-01'}];
 const result=P.normalize(s);assert.equal(result.records[0].id,'old');assert.equal(result.book.lastVolume,'answers');assert.equal(result.book.mode,'center');assert.deepEqual(result.book.bookmarks,['main:7','answers:3']);assert.equal(result.book.notes['book-sets-01'],'第二题看不懂');assert.equal(result.book.positions['book-sets-01'],8);assert.equal(result.plans['2026-12-04'][0].kind,'book');
 assert.equal(P.normalize({...P.empty(),book:null}).book.lastVolume,'main');
});

test('replacement lectures preserve IDs and use healthy innovation pages',()=>{
 for(const u of B.units.filter(u=>u.reading)){
  const r=B.reading(u);assert.equal(r.volumeId,'innovation');assert.ok(r.start>=7&&r.end<=272);
  assert.equal(u.volumeId,'main');assert.ok(B.related(u).every(x=>x.kind!=='answer'));
 }
 const old=P.empty();old.book.lastUnit='book-functions-01';old.book.notes[old.book.lastUnit]='保留我的笔记';old.book.positions[old.book.lastUnit]=29;old.book.completed[old.book.lastUnit]={day:'2026-12-03'};
 const next=P.normalize(old);assert.equal(next.book.notes[old.book.lastUnit],'保留我的笔记');assert.equal(next.book.positions[old.book.lastUnit],29);assert.equal(next.book.view,'typeset');
 next.book.lastVolume='innovation';next.book.lastPage=272;next.book.view='scan';next.book.positionVolumes[old.book.lastUnit]='innovation';next.book.bookmarks.push('innovation:272');
 const again=P.normalize(next);assert.equal(again.book.lastPage,272);assert.equal(again.book.view,'scan');assert.equal(again.book.positionVolumes[old.book.lastUnit],'innovation');assert.ok(again.book.bookmarks.includes('innovation:272'));
});
