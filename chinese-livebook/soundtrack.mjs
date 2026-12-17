import {books,story,clips} from './course.js';
import {execFileSync} from 'node:child_process';
import {mkdirSync,writeFileSync} from 'node:fs';
mkdirSync('assets/film',{recursive:true});
const timeline=[...books.map(b=>b.lines),story].map((list,k)=>{
  const offsets=[0],blocks=[];
  for(const l of list){
    const pcm=execFileSync('ffmpeg',['-loglevel','error','-i',clips.get(l.text),'-ar','24000','-ac','1','-f','s16le','-']);
    const duration=Math.max(k===0?5:4,Math.ceil(pcm.length/48000+1.45));
    blocks.push(Buffer.alloc(14400),pcm,Buffer.alloc(duration*48000-pcm.length-14400));
    offsets.push(offsets.at(-1)+duration);
  }
  execFileSync('ffmpeg',['-loglevel','error','-y','-f','s16le','-ar','24000','-ac','1','-i','-','-b:a','80k','assets/film/'+k+'.mp3'],{input:Buffer.concat(blocks)});
  return offsets;
});
writeFileSync('timeline.json',JSON.stringify(timeline)+'\n');
console.log(timeline);
