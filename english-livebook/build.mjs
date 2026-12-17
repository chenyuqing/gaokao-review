import {build} from 'esbuild'
import {copyFileSync, mkdirSync, readFileSync, readdirSync} from 'node:fs'
mkdirSync('assets',{recursive:true})
for(const [src,dest] of [
  ['@fontsource-variable/nunito/files/nunito-latin-wght-normal.woff2','nunito.woff2'],
  ['@fontsource-variable/nunito/LICENSE','OFL.txt'],['lucide/LICENSE','lucide-license.txt'],
  ['pdfjs-dist/LICENSE','pdfjs-license.txt'],['three/LICENSE','three-license.txt']
])copyFileSync('node_modules/'+src,'assets/'+dest)
const opts={bundle:true,format:'iife',platform:'browser',minify:true,logLevel:'info'}
// Bundle short vocabulary clips to keep all 178 page images in the private preview.
const clips={}
for(const name of readdirSync('assets/audio').filter(n=>n.startsWith('unit-')&&n.endsWith('.mp3'))){
  clips[name.slice(0,-4)]='data:audio/mpeg;base64,'+readFileSync('assets/audio/'+name).toString('base64')
}
await build({...opts,entryPoints:['app.js'],loader:{'.jpg':'dataurl'},outfile:'assets/app.js',define:{UNIT_AUDIO:JSON.stringify(clips)}})
await build({...opts,stdin:{contents:`
  import {getDocument} from 'pdfjs-dist/legacy/build/pdf.mjs'
  import {WorkerMessageHandler} from 'pdfjs-dist/legacy/build/pdf.worker.mjs'
  globalThis.pdfjsWorker={WorkerMessageHandler}
  window.openPdf=getDocument`,resolveDir:process.cwd()},outfile:'assets/pdf.js',define:{'import.meta.url':'document.baseURI'},external:['node:*','@napi-rs/canvas']})
