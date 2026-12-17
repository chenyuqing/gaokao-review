import {books,poem,storyTitle,story,signs,roots,voices,fusion,prompts,clips} from './course.js';

// Rectangles in PDF points, including pinyin. Wrapped lines share one recording.
export const points={};
function add(p,word,x,y,w,h,kind='word',index=0){
  const text=word.text||word;
  if(!clips.has(text))throw Error('缺少原页点读 '+text);
  (points[p]??=[]).push({text,kind,index,x,y,w,h});
}
function rows(p,list,x,y,w,dy,h=dy-2){
  list.forEach((line,j)=>add(p,line,x,y+j*dy,w,h,'line',j));
}
function words(p,list,xx,yy,w,h=38){
  list.forEach((word,j)=>add(p,word,xx[j%xx.length],yy[Math.floor(j/xx.length)],Array.isArray(w)?w[j%xx.length]:w,h));
}
for(const [j,p,x,y] of [[0,73,228,48],[1,74,272,48],[2,76,210,48],[3,78,204,48]]){
  add(p,books[j].title,x,y,126,50,'title');
}
rows(73,books[0].lines,174,132,202,44);
rows(74,books[1].lines,222,132,205,44);
rows(76,books[2].lines,176,287,163,44);
rows(79,books[3].lines,145,58,279,44);
for(const [j,p,x,y,l,r,t,dy] of [
  [0,73,130,350,98,281,420,69],[1,75,99,65,100,282,134,68],
  [2,77,97,69,100,282,134,70],[3,79,99,330,100,282,395,67],
  [4,80,110,288,79,261,359,67]
]){
  [...books[j].read.text].forEach((c,i)=>add(p,c,x+31.5*i,y,31,39,'char',i));
  [...books[j].write.text].forEach((c,i)=>add(p,c,i%2?r:l,t+Math.floor(i/2)*dy,161,61,'write',i));
}
words(75,books[1].words,[81,148,215,282],[457,491],61,31);
words(75,fusion.slice(8).map(f=>f.result),[90,158,226],[575],54,49);
words(76,books[2].words,[132,208,284],[145,189],[62,62,87]);
words(77,prompts.slice(0,2),[80,303],[615],[215,197],41);
words(78,books[3].words,[147,218,288],[189],[60,60,117],44);
words(80,books[4].words.slice(0,4),[62,130,218,286],[155],[55,56,58,58]);
// The second row has a wider third word.
words(80,books[4].words.slice(4),[62,130,218,309],[205],[55,56,79,58]);
words(80,voices,[59,121,232,294],[582,618],57,35);
words(81,roots.slice(0,4),[201,237,274,310],[103],35,32);
words(81,roots.slice(4),[237,274,310,347],[164],35,32);
words(81,signs.slice(0,2),[113,262],[279],123,77);
words(81,[signs[3],signs[2]],[136,328],[363],[153,116],77);
['云','男','叶','竹'].forEach((c,i)=>add(82,c,i<2?161:200,[96,136,218,258][i],160,39,'rule',i));
add(82,poem,226,382,190,53,'title');
rows(82,books[4].lines,246,485,160,36,35);
add(83,storyTitle,190,80,181,49,'title');
[
  [[102,162,310]],[[413,162,78],[58,198,435],[58,234,117]],
  [[102,270,329]],[[432,270,60],[58,306,435],[58,342,162]],
  [[221,342,272],[58,378,418]],[[102,414,391],[58,450,78]],
  [[102,486,391],[58,522,119]],[[102,558,188],[58,594,216],[58,630,221]]
].forEach((segments,i)=>segments.forEach(([x,y,w])=>add(83,story[i],x,y-13,w,35,'line',i)));
export function layer(p,btn){
  const pct=(n,d)=>(100*n/d).toFixed(3)+'%';
  return (points[p]||[]).map(({text,x,y,w,h},j)=>btn('point:'+p+','+j,'',null,'hotspot',
    `aria-label="点读${text}" style="left:${pct(x,521.575)};top:${pct(y,737.008)};width:${pct(w,521.575)};height:${pct(h,737.008)}"`)).join('');
}
