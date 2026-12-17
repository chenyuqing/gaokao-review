import {execFileSync} from 'node:child_process'
import {readFileSync,writeFileSync,existsSync,mkdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
globalThis.window=globalThis
await import('./assets/book.js')
// Each interval uses printed page, first line and last line inclusive.
// Explicit reading order keeps marginal notes, folios and exercise prompts out.
const sources=[
  [9,'Introduce yourself','自我介绍',[[9,5,14]]],
  [16,'The first lesson','开学第一课',[[17,1,29]]],
  [24,'Before your journey starts','启程之前',[[24,17,23],[25,0,16]]],
  [32,'Rock music meets the erhu','摇滚遇上二胡',[[32,17,28],[33,3,14]]],
  [40,'Emma’s adventure','艾玛的奇遇',[[40,16,25],[41,2,16]]],
  [48,'Silent love','无声的爱',[[48,16,25],[49,1,13]]],
  [56,'Racing together','一起骑行',[[56,13,13],[56,19,22],[56,24,25],[56,14,18],[56,29,30],[57,1,4],[57,10,12],[57,5,7],[57,13,16]]],
  [64,'An unusual Spring Festival','特别的春节',[[64,14,27],[65,1,13]]],
  [72,'When duty shines','职责闪光时',[[72,18,27],[73,3,12]]],
  [80,'Pigeon surprise','重新认识鸽子',[[80,15,16],[80,18,18],[80,20,23],[81,1,1],[81,3,4],[81,7,8],[81,11,11],[81,13,17]]],
  [88,'As dead as a dodo','渡渡鸟的故事',[[88,17,26],[89,4,16]]],
  [96,'Within a plant','植物内部',[[97,3,23]]],
  [104,'What’s your cup of tea?','你喜欢什么茶？',[[104,14,16],[105,4,8],[105,13,17]]]
]
const lessons=sources.filter(([p])=>[80,88,96,104].includes(p)).map(([page,title,zh,ranges])=>{
  const source=ranges.flatMap(([p,i,k])=>BOOK.pages[p+4].lines.slice(i,k+1)
    .map(l=>l.map(w=>w[0]).join(' ')).filter(t=>!/^\d+$/.test(t))
    .map(t=>({p,t:t.replace('CO 2','CO₂').replace('“ How','“How').replace('No. 55','No· 55').replace('again…','again… ')})))
  const body=source.map(x=>x.t).join(' ')
  const lines=[]
  const matches=body.matchAll(/.+?(?:[.?!][”"]?(?=\s|$)|…(?=\s+[A-Z])|$)/gu)
  for(const m of matches){
    let n=m.index+(m[0].startsWith(' ')?1:0)
    const loc=source.find(x=>{n-=x.t.length+1;return n<0})
    const en=m[0].trim().replace('No·','No.')
    if(!en)continue
    const prev=lines.at(-1)
    if(prev&&/^(she said|he said|says Leng|John says|she says)\b/.test(en))prev.en+=' '+en
    else lines.push({en,page:loc.p})
  }
  return {page,title,zh,unit:Math.floor(page/16),lines}
})
if(process.argv.includes('--check')){
  for(const l of lessons)console.log(l.page,l.lines.map((x,i)=>i+' '+x.en.slice(0,17)).join(' | '))
}else{
  const dir='tmp/clips'
  mkdirSync(dir,{recursive:true})
  let rate=24000
  for(const l of lessons){
    let chunks=[],n=0
    function push(b){chunks.push(b);n+=b.length/2}
    push(Buffer.alloc(rate*2))
    for(const [i,line] of l.lines.entries()){
      const str=line.en.replaceAll('CO₂','carbon dioxide').replace('No. 55','number fifty-five').replace('100 km','100 kilometres').replace('ER doctor','E R doctor').replace('Ms Chen','Miss Chen')
      const voice=[9,32,40,64,72,88,104].includes(l.page)?'Samantha':'Daniel'
      const path=dir+'/'+createHash('sha256').update(voice+str).digest('hex')+'.aiff'
      if(!existsSync(path))execFileSync('say',['-v',voice,'-r','146','-o',path,str])
      line.begin=n/rate
      const pcm=execFileSync('ffmpeg',['-v','error','-i',path,'-ar',String(rate),'-ac','1','-f','s16le','pipe:1'])
      if(pcm.length<2000)throw Error(str)
      push(pcm)
      line.end=n/rate
      push(Buffer.alloc(Math.round(rate*.42)*2))
    }
    push(Buffer.alloc(rate*2))
    l.duration=n/rate
    execFileSync('ffmpeg',['-y','-v','error','-f','s16le','-ar',String(rate),'-ac','1','-i','pipe:0','-b:a','96k',`assets/read-${l.page}.mp3`],{input:Buffer.concat(chunks),maxBuffer:24000000})
    console.log(l.title,l.lines.length,l.duration.toFixed(1))
  }
  writeFileSync('assets/readings.json',JSON.stringify(lessons))
}
