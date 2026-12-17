import {clips} from './course.js';
import {extraAudio} from './game-bank.js';
import {execFileSync} from 'node:child_process';
import {mkdirSync,existsSync,readFileSync,writeFileSync,renameSync} from 'node:fs';
mkdirSync('assets/audio',{recursive:true});
mkdirSync('tmp',{recursive:true});
const extra = new Set(extraAudio);
const gameOnly = process.argv.includes('--games');
const single = new Map([['转','赚'],['作','做'],['传','船'],['校','笑']]);
let n=0;
for(const [text,dest] of clips) {
  if (gameOnly && !extra.has(text)) continue;
  const spoken = single.get(text) ?? text.replaceAll('结花生','接花生').replaceAll('结了果','接了果').replaceAll('转笔刀','赚笔刀');
  const voice = 'Tingting';
  const key = [voice,spoken,142].join('|');
  const meta = 'tmp/'+dest.split('/').pop()+'.txt';
  if(existsSync(dest) && existsSync(meta) && readFileSync(meta,'utf8')===key) continue;
  execFileSync('say',['-v',voice,'-r','142','-o','tmp/clip.aiff',spoken]);
  execFileSync('ffmpeg',['-loglevel','error','-y','-i','tmp/clip.aiff','-af','loudnorm=I=-18:TP=-2:LRA=9','-ar','24000','-ac','1','-b:a','72k','tmp/clip.mp3']);
  renameSync('tmp/clip.mp3',dest);
  writeFileSync(meta,key);
  if(++n%25===0) console.log(n,dest);
}
console.log('音频数',gameOnly?extra.size:clips.size,'本次生成',n);
