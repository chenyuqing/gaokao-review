const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),cp=require('node:child_process');
const root=path.resolve(__dirname,'..'),G=require('../shared/textbook-guide.js');
const data=require('../chinese-app/textbook-data.js'),lessons=require('../curriculum/textbook/lessons/chinese-classics.json');
const evidence=require('./fixtures/chinese-classics-evidence.json');
const topics=data.chapters.flatMap(c=>c.topics),classicIds=new Set(lessons.map(l=>l.id));
const units=topics.filter(t=>t.lessons).map(t=>({...t,lessonIds:t.lessonIds.filter(id=>classicIds.has(id)),lessons:t.lessons.filter(l=>classicIds.has(l.id))})).filter(t=>t.lessons.length);
test('27 classical works map exactly to six photographed units, with independent three-question lessons',()=>{
 assert.equal(units.length,6);assert.equal(lessons.length,27);
 assert.equal(lessons.reduce((n,l)=>n+l.checks.length,0),81);
 const expected={'生命诗意':8,'学习之道':2,'自然情怀':2,'中华文明之光':5,'责任与担当':4,'至情至性':6};
 const linked=[];
 for(const t of units){
  assert.equal(t.lessons.length,expected[t.title]);assert(!t.lesson);
  assert.deepEqual(t.lessonIds,t.lessons.map(l=>l.id));
  for(const l of t.lessons){assert(t.works.includes(l.workTitle));assert.equal(l.sections.length,4);assert.equal(l.checks.length,3);linked.push(l.id);}
 }
 assert.deepEqual(linked.sort(),lessons.map(l=>l.id).sort());
 assert.equal(new Set(lessons.map(l=>l.workTitle)).size,27);
});
test('coverage counts catalogue entries separately from lessons and names unfilled works',()=>{
 assert.deepEqual(G.coverage(data),{total:34,direct:7,related:26,missing:1,lessonCount:41});
 assert.match(G.render(data),/7 项含页内讲解与自测（共 41 课）/);
 // Retain regression coverage for partially authored units as real units fill up.
 const unfinished=structuredClone(data);
 for(const t of unfinished.chapters.flatMap(c=>c.topics))if(t.lessons)t.lessons=t.lessons.filter(l=>classicIds.has(l.id));
 const partial=G.results(unfinished,'学习之道');
 assert.match(partial,/本单元 2 \/ 6 篇/);assert.match(partial,/待补篇目：反对党八股、拿来主义、读书：目的和前提、上图书馆/);
 assert.match(G.results(unfinished,'自然情怀'),/待补篇目：故都的秋、荷塘月色、我与地坛/);
 const full=G.results(data,'生命诗意');assert.match(full,/本单元 8 \/ 8 篇/);assert(!full.includes('待补篇目：'));
 assert.match(G.results(data,'教材外'),/暂不能编造对应课程/);
 assert(topics.some(t=>t.works.includes('风景谈')));
});
test('multi-lesson search indexes a work and its detailed explanation, not just the catalogue title',()=>{
 for(const l of lessons){
  const html=G.results(data,l.workTitle);assert(html.includes('data-tb-lesson="'+l.id+'"'));
  assert.equal((G.lessonView(l).match(/<fieldset>/g)||[]).length,3);
 }
 const html=G.results(data,'以无厚入有间');assert.match(html,/找到 1 项/);assert.match(html,/chinese-work-pao-ding/);
 assert.match(G.results(data,'善借外物'),/chinese-work-quan-xue/);
});
test('work headings and pending works are escaped, while older single-lesson catalogues remain supported',()=>{
 const d=structuredClone(data),t=d.chapters.flatMap(c=>c.topics).find(t=>t.lessons);
 t.lessons[0].workTitle='<img src=x onerror=bad()>';t.works.push('<svg onload=bad()>');
 const html=G.results(d,t.title);assert(!html.includes('<img'));assert(!html.includes('<svg'));assert.match(html,/&lt;img/);assert.match(html,/&lt;svg/);
 const old={lesson:lessons[0]};assert.deepEqual(G.topicLessons(old),[lessons[0]]);assert.deepEqual(G.topicLessons({}),[]);
});
test('primary-text provenance is tied to each work, with ambiguous readings excluded from unique-answer grading',()=>{
 assert.equal(evidence.length,27);
 for(const l of lessons){
  const e=evidence.find(e=>e.lessonId===l.id);assert(e);assert.equal(e.work,l.workTitle);assert.equal(e.author,l.author);
  assert.equal(l.references[0].url,e.url);assert.equal(new URL(e.url).hostname,'zh.wikisource.org');
  assert(e.anchors.length>=2&&e.anchors.every(a=>a.length>=5));assert.match(e.fetchedTextSha256,/^[a-f0-9]{64}$/);
  assert.match(l.scope,/不替代逐句注释或必背清单/);
 }
 const work=id=>lessons.find(l=>l.id==='chinese-work-'+id),answer=(id,n)=>{const q=work(id).checks[n];return q.options[q.answer];};
 // Check interpretation direction against explicit primary-text statements, not answer indices.
 assert(evidence.find(e=>e.lessonId.endsWith('shi-zuo')).anchors.some(a=>a.includes('其言不讓')));
 assert.match(answer('shi-zuo',0),/说话不谦让/);
 assert(evidence.find(e=>e.lessonId.endsWith('lan-ting')).anchors.some(a=>a.includes('一死生為虛誕')));
 assert.match(answer('lan-ting',0),/等同是虚妄/);
 assert.match(answer('shi-shuo',1),/不一定/);
 assert.match(work('xiang-ji').sections.map(s=>s.body).join(''),/不把.*栽种.*唯一答案/);
 assert.match(work('sheng-sheng').sections.map(s=>s.body).join(''),/有争议.*唯一得分依据/);
});
test('builder rejects duplicate, empty, cross-subject and unmatched work references',()=>{
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'gaokao-classics-builder-'));
 const copy=(src,dst=src)=>{fs.mkdirSync(path.dirname(path.join(temp,dst)),{recursive:true});fs.copyFileSync(path.join(root,src),path.join(temp,dst));};
 try{
  for(const f of ['tools/build-textbook-guide.py','docs/textbook/source-manifest.json','shared/textbook-guide.js','shared/textbook-guide.css'])copy(f);
  fs.cpSync(path.join(root,'curriculum'),path.join(temp,'curriculum'),{recursive:true});
  for(const s of ['math','physics','biology','chinese','english'])copy(s+'-app/'+(s==='math'?'learning-content':'content')+'.js');
  copy('chemistry-app/互动复习/cards.js');fs.mkdirSync(path.join(temp,'english-vocab-app'));
  const source=require('../curriculum/textbook/chinese.json'),file=path.join(temp,'curriculum/textbook/chinese.json');
  const cases=[
   [t=>t.lessonIds.push(t.lessonIds[0]),/Duplicate topic lesson references/],
   [t=>t.lessonId=t.lessonIds[0],/Use one lesson reference format/],
   [t=>t.lessonIds=[],/Empty lessonIds list/],
   [t=>t.works=[],/Lesson work must match/],
   [t=>t.lessonIds=['math-topic-isomorphic'],/lesson\['subject'\]==subject/],
  ];
  for(const[mutate,message]of cases){const d=structuredClone(source);mutate(d.chapters.flatMap(c=>c.topics).find(t=>t.lessonIds));fs.writeFileSync(file,JSON.stringify(d));
   const r=cp.spawnSync('python3',['tools/build-textbook-guide.py'],{cwd:temp,encoding:'utf8'});assert.notEqual(r.status,0);assert.match(r.stderr,message);
  }
 }finally{fs.rmSync(temp,{recursive:true,force:true});}
});
