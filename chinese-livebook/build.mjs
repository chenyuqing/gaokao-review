import { build } from 'esbuild';
import { cpSync, readFileSync, existsSync } from 'node:fs';
import { targets, clips, books, examples } from './course.js';
import {banks,pages,catalogFor,sourceRegions,tones} from './game-bank.js';
for(const q of new Set(banks.flat())){
  if(!pages[q.unit].includes(q.page)||!sourceRegions(q).length) throw Error('原页未找到 '+q.page+' '+q.text);
  if(!clips.has(q.text)||q.py.split(' ').length!==q.text.length||q.py.split(' ').includes(''))throw Error('缺少题音或注音错位 '+q.text);
  if(q.example&&(!clips.has(q.example)||!q.examplePage))throw Error('例词不在本课或缺录音 '+q.example);
  if(q.parts&&(q.parts.length!==3||q.parts.join('')!==q.py||!tones(q.parts[2]).includes(q.parts[2])))throw Error('三拼音节错误 '+q.text);
}
banks.forEach((bank,id)=>books.forEach((b,u)=>{
  const lesson=catalogFor(id,'lesson',u);
  if(!lesson.length||lesson.some(q=>q.unit!==u)||lesson.length!==bank.filter(q=>q.unit===u).length)throw Error(b.title.text+' 游戏题库错误 '+id);
}));
console.log('第六单元逐页校验通过，各游戏题数',banks.map(b=>b.length).join(' / '));
const data=Object.fromEntries(targets.map(c=>[c,JSON.parse(readFileSync('node_modules/hanzi-writer-data/'+c+'.json'))]));
// Page 75 writes the vertical inside 田 before its horizontal.
for (const paths of [data.男.strokes, data.男.medians]) [paths[2],paths[3]]=[paths[3],paths[2]];
for(const [s,path] of clips) if (!existsSync(path)) throw Error(s+' 缺少录音');
books.forEach((b,i)=>{
  if(examples[i].length!==b.read.text.length || examples[i].some((w,j)=>!w.includes(b.read.text[j]))) throw Error(b.title.text+' 词例错位');
  for(const c of b.write.text) if(!existsSync('assets/art/grid-'+c+'.jpg')) throw Error(c+' 缺少范字');
});
for(const [path,file] of [['hanzi-writer-data/ARPHICPL.TXT','ARPHICPL.TXT'],['hanzi-writer/LICENSE','hanzi-license.txt'],['lucide/LICENSE','lucide-license.txt']]) cpSync('node_modules/'+path,'assets/'+file);
cpSync('node_modules/three/LICENSE','assets/three-license.txt');
for(let n=1;n<=118;n++)if(!existsSync('assets/pages/page-'+String(n).padStart(3,'0')+'.jpg'))throw Error('缺少原页 '+n);
await build({entryPoints:['main.js'],bundle:true,format:'iife',target:'safari16',minify:true,define:{HANZI_DATA:JSON.stringify(data)},outfile:'assets/app.js',logLevel:'info'});
