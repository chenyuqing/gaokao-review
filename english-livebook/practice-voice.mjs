import {execFileSync} from 'node:child_process'
import {existsSync,mkdirSync} from 'node:fs'
import {buildSync} from 'esbuild'
import {practiceText} from './speech.mjs'
mkdirSync('tmp/clips',{recursive:true})
mkdirSync('assets/audio',{recursive:true})
const force=process.argv.includes('--force')
const {outputFiles}=buildSync({entryPoints:['unit5.js'],bundle:true,write:false,format:'cjs'})
const m={exports:{}}
new Function('module',outputFiles[0].text)(m)
for(const {page,terms} of Object.values(m.exports.stories)){
  Object.keys(terms).forEach((term,i)=>practiceText['unit-'+page+'-'+i]=term)
}
for(const [name,line] of Object.entries(practiceText)){
  const path='tmp/clips/'+name+'.aiff'
  if(!force&&existsSync('assets/audio/'+name+'.mp3'))continue
  execFileSync('say',['-v','Daniel','-r','140','-o',path,line])
  execFileSync('ffmpeg',['-v','error','-y','-i',path,'-ar','24000','-ac','1','-b:a','96k','assets/audio/'+name+'.mp3'])
}
