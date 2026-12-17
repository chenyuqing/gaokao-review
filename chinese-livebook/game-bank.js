import {books,examples,clips,voices,signs,story,roots} from './course.js';
import {points} from './points.js';

// Printed page numbers. Each bank keeps the source and the pinyin together.
export const names=books.map(b=>b.title.text);
export const pages=books.map((b,i)=>Array.from({length:(books[i+1]?.page??84)-b.page},(_,j)=>b.page+j));
export const ranges=pages.map(pp=>pp.length===1?String(pp[0]):pp[0]+'–'+pp.at(-1));
const characterPages=[73,75,77,79,80];
const wordPages=[73,75,76,78,80];
// Use the same marked regions as the original-page reader. A character may
// occur in both a verse and a handwriting grid on the same page.
export function sourceRegions(q){
  const kind={'认读字':'char','写字表':'write','课文':'line','课文对子':'line','古朗月行':'line','小松鼠找花生':'line'}[q.kind];
  const matches=points[q.page].filter(r=>kind?r.kind===kind:!['char','write','rule'].includes(r.kind));
  const row=matches.find(r=>r.text===q.text)??matches.find(r=>r.text.includes(q.text));
  // A wrapped story sentence has one hotspot per printed line.
  return row?matches.filter(r=>r.text===row.text&&r.kind===row.kind):[];
}
function item(unit,page,kind,text,py){return {unit,page,kind,text,py};}
function characters(field,kind){
  return books.flatMap((b,unit)=>Array.from(b[field].text,(text,i)=>
    item(unit,characterPages[unit],kind,text,b[field].py[i])));
}
export const letters=characters('read','认读字');
export const writing=characters('write','写字表');
for(const q of letters){
  q.example=examples[q.unit][books[q.unit].read.text.indexOf(q.text)];
  q.examplePage=pages[q.unit].find(page=>sourceRegions({page,text:q.example}).length);
}
function rows(unit,page,kind,entries){
  return entries.map(w=>item(unit,page,kind,w.text,w.py.join(' ')));
}
// Extract uninterrupted phrases from the same annotated row. Punctuation has no syllable.
function excerpt(unit,page,kind,entries,text){
  const row=entries.find(w=>w.text.includes(text));
  if(!row)throw Error(names[unit]+' 第'+page+'页找不到 '+text);
  const offset=row.text.slice(0,row.text.indexOf(text)).replace(/[^一-龥]/gu,'').length;
  return item(unit,page,kind,text,row.py.slice(offset,offset+text.length).join(' '));
}
function passages(unit,page,kind,entries,phrases){
  return phrases.split(' ').map(text=>excerpt(unit,page,kind,entries,text));
}
const rhymes=passages(0,73,'课文对子',books[0].lines,'云对雨 雪对风 花对树 鸟对虫 山清对水秀 柳绿对桃红');
export const words=[...rhymes,...books.flatMap((b,u)=>rows(u,wordPages[u],['','读一读','学习用品','课本词语','识字加油站'][u],b.words))];
export const phrases=[
  ...rhymes,
  ...passages(1,74,'课文',books[1].lines,'日月明 田力男 小大尖 小土尘 二人从 三人众 双木林 三木森 一人不成众 独木不成林 众人一条心 黄土变成金'),
  ...passages(2,76,'课文',books[2].lines,'我的小书包 宝贝真不少 课本作业本 铅笔转笔刀 天天起得早 陪我去学校'),
  ...passages(3,79,'课文',books[3].lines,'五星红旗 我们的国旗 国歌声中 徐徐升起 迎风飘扬 多么美丽 向着国旗 我们立正 望着国旗 我们敬礼'),
  ...rows(4,80,'读准字音',voices),...rows(4,81,'街头识字',signs),
  ...passages(4,82,'古朗月行',books[4].lines,'小时不识月 呼作白玉盘 又疑瑶台镜 飞在青云端'),
  ...passages(4,83,'小松鼠找花生',story,'小松鼠 花生 金黄色 阳光 鼹鼠 秋天 冬天 自言自语')
];
// Each split is checked against the actual syllable in this lesson. Only use
// genuine three-part syllables, with a medial i or u and a marked final.
function carriages(unit,page,entries,chars){
  return Array.from(chars,c=>{
    const q=excerpt(unit,page,'三拼音节',entries,c);
    const parts=q.py.match(/^(zh|ch|sh|[bpmfdtnlgkhjqxrzcs])([iu])(.+)$/u);
    if(!parts)throw Error('不能三拼 '+q.text+' '+q.py);
    return {...q,parts:parts.slice(1)};
  });
}
export const trains=[
  ...carriages(0,73,books[0].lines,'花鸟'),
  ...carriages(1,74,books[1].lines,'田小尖双条黄变'),
  ...carriages(1,75,books[1].words,'关'),
  ...carriages(2,76,[...books[2].words,...books[2].lines],'小橡作铅转天校'),
  ...carriages(3,78,books[3].words,'国'),...carriages(3,79,books[3].lines,'飘多向'),
  ...carriages(4,80,[...books[4].words,...voices],'校传家年写'),...carriages(4,81,roots,'桥花莲'),
  ...carriages(4,82,books[4].lines,'小作端'),...carriages(4,83,story,'花朵黄光果天')
];
const vowels=['aāáǎà','oōóǒò','eēéěè','iīíǐì','uūúǔù','üǖǘǚǜ'];
export function tones(py){
  const marked=[...py].find(c=>vowels.some(row=>row.indexOf(c)>0));
  if(!marked)return [];
  return [...vowels.find(row=>row.includes(marked)).slice(1)].map(c=>py.replace(marked,c));
}
const accented=letters.filter(q=>tones(q.py).length);
export const banks=[letters,letters,words,phrases,accented,writing,accented,trains];
export function catalogFor(id,scope,unit,missed=[]){
  const list=banks[id];
  if(scope==='all')return list;
  if(scope==='review')return list.filter(q=>missed.includes(q.text));
  return list.filter(q=>q.unit===(scope==='lesson'?unit:Number(scope)));
}
export const extraAudio=[...new Set(banks.flat().map(q=>q.text))].filter(c=>!clips.has(c));
for(const c of extraAudio)clips.set(c,'assets/audio/u6-'+c+'.mp3');
