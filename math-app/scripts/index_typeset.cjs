const fs=require('fs'),path=require('path'),crypto=require('crypto');
const root=path.resolve(__dirname,'..'),pages={},solutions={};
const hash=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex').slice(0,16);
for(const volume of fs.readdirSync(path.join(root,'book/typeset'))){
 const folder=path.join(root,'book/typeset',volume);if(!fs.statSync(folder).isDirectory())continue;
 pages[volume]={};
 for(const name of fs.readdirSync(folder).filter(n=>/^\d{3}\.json$/.test(n))){
  const p=path.join(folder,name),d=JSON.parse(fs.readFileSync(p,'utf8'));
  const assets=[...new Set((d.figures||[]).flatMap(f=>[f.src,f.sourceDetail].filter(Boolean)))];
  pages[volume][d.page]={path:'book/typeset/'+volume+'/'+name,revision:hash(p),characters:d.markdown.length,figures:assets,uncertain:d.uncertain?.length||0,review:d.review?.status||'machine-transcribed'};
 }
}
for(const name of fs.readdirSync(path.join(root,'book/supplements')).filter(n=>n.endsWith('.json'))){
 const p=path.join(root,'book/supplements',name),d=JSON.parse(fs.readFileSync(p,'utf8'));
 if(d.kind==='solution')solutions[d.unitId]={path:'book/supplements/'+name,revision:hash(p),figures:(d.figures||[]).map(f=>f.src),review:d.review?.status||'draft'};
}
const index={schema:1,pages,solutions,count:Object.values(pages).reduce((n,v)=>n+Object.keys(v).length,0),solutionCount:Object.keys(solutions).length};
index.revision=crypto.createHash('sha256').update(JSON.stringify(index)).digest('hex').slice(0,16);
const indexPath=path.join(root,'book-text-index.js'),temporary=indexPath+'.tmp-'+process.pid;
fs.writeFileSync(temporary,'const BookTextIndex = '+JSON.stringify(index)+';\n');
fs.renameSync(temporary,indexPath);
console.log(JSON.stringify({pages:index.count,solutions:index.solutionCount,byVolume:Object.fromEntries(Object.entries(pages).map(([k,v])=>[k,Object.keys(v).length]))}));
