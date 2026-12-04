// npm ci --prefix science-visual && node science-visual/build.mjs
import {build} from 'esbuild';
import {copyFile,mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
const directory=fileURLToPath(new URL('.',import.meta.url));
const output=directory+'../math-app/vendor/science-visual/';
await mkdir(output,{recursive:true});
await build({entryPoints:[directory+'renderer.mjs'],outfile:output+'science-3d.js',bundle:true,format:'iife',globalName:'Science3D',target:['safari15','chrome90'],minify:true,legalComments:'inline'});
await copyFile(directory+'node_modules/three/LICENSE',output+'THREE-LICENSE.txt');
