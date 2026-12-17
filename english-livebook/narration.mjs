import {execFileSync} from 'node:child_process'
import {readFileSync,writeFileSync} from 'node:fs'
const {stops}=JSON.parse(readFileSync('campus.json'))
const rate=24000, chunks=[], cues=[]
let count=0
function push(buf){chunks.push(buf);count+=buf.length/2}
function rest(n){push(Buffer.alloc(Math.round(n*rate)*2))}
rest(1.35)
for(const [s,stop] of stops.entries())for(const [j] of stop.lines.entries()){
  const clip=execFileSync('ffmpeg',['-v','error','-i',`assets/audio/${s}-${j}.mp3`,'-ar',String(rate),'-ac','1','-f','s16le','pipe:1'])
  const begin=count/rate
  push(clip)
  const end=count/rate
  rest(j===stop.lines.length-1?1.45:.55)
  cues.push({s,j,begin,end})
}
rest(1)
execFileSync('ffmpeg',['-y','-v','error','-f','s16le','-ar',String(rate),'-ac','1','-i','pipe:0','-b:a','96k','assets/tour.mp3'],{input:Buffer.concat(chunks)})
writeFileSync('assets/cues.json',JSON.stringify({duration:count/rate,cues}))
console.table(cues.map(c=>[c.s,c.j,c.begin.toFixed(2),c.end.toFixed(2)]))
console.log(count/rate)
