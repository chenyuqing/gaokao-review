/* Inventory explicit lesson coverage; related links are not certified as complete lessons. */
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..'),G=require('../shared/textbook-guide.js');
const apps={math:'math-app',physics:'physics-app',biology:'biology-app',chemistry:'chemistry-app/互动复习',chinese:'chinese-app',english:'english-app',vocab:'english-vocab-app'};
const report={date:'2026-12-05',scope:'Inline topic lessons, related-course links, and missing source material. Related links do not certify full semantic coverage.',apps:[]};
const resources={};
for(const subject of ['math','physics','biology','chinese','english']){
 const c=require(path.join(root,apps[subject],subject==='math'?'learning-content.js':'content.js'));
 resources[subject]=Object.fromEntries((c.nodes||c.grammar).map(n=>{
  const checks=subject==='english'?n.qids.map(id=>c.questions.find(q=>q.id===id)):n.checks;
  const hasExplanation=subject==='english'?Boolean(n.intro&&n.rules.length&&n.example):['biology','chinese'].includes(subject)?Boolean(c.lessons[n.id]?.concepts.length&&c.lessons[n.id].concepts.every(x=>x.definition&&x.example)):Boolean(n.steps.length&&n.boundary);
  const hasPractice=checks?.length>0&&checks.every(q=>q&&(q.prompt||q.stem||q.ask)&&q.options?.length&&Number.isInteger(q.answer)&&q.answer>=0&&q.answer<q.options.length&&(q.reason||q.explanation||q.solution?.length));
  return [n.id,{hasExplanation,hasPractice:Boolean(hasPractice),checks:checks?.length||0,practiceType:'choice'}];
 }));
}
const box={};vm.createContext(box);vm.runInContext(fs.readFileSync(path.join(root,apps.chemistry,'cards.js'),'utf8')+';globalThis.data=cards;',box);
resources.chemistry=Object.fromEntries(box.data.map(c=>[c.id,{hasExplanation:Boolean(c.a?.trim()),hasPractice:Boolean(c.q?.trim()),checks:1,practiceType:'recall-card'}]));
for(const[subject,folder]of Object.entries(apps)){
 const data=require(path.join(root,folder,'textbook-data.js'));
 const topics=data.chapters.flatMap(c=>c.topics.map(t=>{const lessons=G.topicLessons(t),covered=new Set(lessons.map(l=>l.workTitle));return {chapter:c.title,title:t.title,page:t.page,status:lessons.length?'inline-lesson':t.links.length?'related-course':'missing-source',lessonId:t.lesson?.id||null,lessonIds:lessons.map(l=>l.id),checks:lessons.reduce((n,l)=>n+l.checks.length,0),pendingWorks:t.lessons?t.works.filter(w=>!covered.has(w)):t.works,related:t.links.map(l=>({id:l.id,title:l.label})),scope:t.coverageNote||t.lesson?.scope||''};}));
 const linkedResources=[...new Map(topics.flatMap(t=>t.related).map(l=>[l.id,l])).values()].map(l=>({...l,...resources[subject]?.[l.id]}));
 const emptyResources=linkedResources.filter(l=>!l.hasExplanation||!l.hasPractice);
 if(emptyResources.length)throw new Error(subject+': Empty linked resources '+emptyResources.map(l=>l.id).join(', '));
 report.apps.push({subject,...G.coverage(data),linkedResourceCount:linkedResources.length,emptyResources:emptyResources.length,linkedResources,topics});
}
const output=process.argv.indexOf('--output');if(output>=0)fs.writeFileSync(path.resolve(process.argv[output+1]),JSON.stringify(report,null,2)+'\n');
console.table(report.apps.map(({topics,linkedResources,...summary})=>summary));
