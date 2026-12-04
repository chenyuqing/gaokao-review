#!/usr/bin/env python3
"""Generate the exact offline asset allowlist. Never includes settings or model requests."""
from pathlib import Path
import json,hashlib
root=Path(__file__).resolve().parents[1]
files=['./']+[p.name for p in root.iterdir() if p.is_file() and p.suffix in ('.html','.css','.js','.webmanifest') and p.name!='sw.js']
files += [str(p.relative_to(root)) for folder in ['assets','vendor'] for p in (root/folder).rglob('*') if p.is_file() and not p.name.startswith('.')]
revision=hashlib.sha256(b'cache-reload-v1'+b''.join((root/f).read_bytes() for f in sorted(files) if f!='./')).hexdigest()[:12]
source='''const CACHE='gaokao-english-__REVISION__';
const FILES=__FILES__;
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES.map(f=>new Request(new URL(f,self.registration.scope),{cache:'reload'})))).then(()=>self.skipWaiting()));});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('gaokao-english-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));});
self.addEventListener('fetch',e=>{
 const r=e.request,u=new URL(r.url);if(r.method!=='GET'||u.origin!==self.location.origin||!FILES.some(f=>new URL(f,self.registration.scope).href===u.href))return;
 e.respondWith((async()=>{const c=await caches.open(CACHE);let response=await c.match(r.url);if(!response)return fetch(r);const range=r.headers.get('range');if(!range)return response;
 const bytes=await response.arrayBuffer(),match=/^bytes=(\\d*)-(\\d*)$/.exec(range);if(!match)return new Response(null,{status:416});
 const start=match[1]?Number(match[1]):Math.max(0,bytes.byteLength-Number(match[2])),end=match[1]?(match[2]?Math.min(Number(match[2]),bytes.byteLength-1):bytes.byteLength-1):bytes.byteLength-1;
 if(start>end||start>=bytes.byteLength)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+bytes.byteLength}});
 return new Response(bytes.slice(start,end+1),{status:206,headers:{'Content-Type':response.headers.get('Content-Type'),'Content-Range':`bytes ${start}-${end}/${bytes.byteLength}`,'Content-Length':String(end-start+1),'Accept-Ranges':'bytes'}});})());
});
'''.replace('__FILES__',json.dumps(sorted(files),ensure_ascii=False)).replace('__REVISION__',revision)
(root/'sw.js').write_text(source)
print('Offline assets:',len(files))
