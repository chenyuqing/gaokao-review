#!/usr/bin/env python3
"""Generate the exact offline asset allowlist. Never includes settings or model requests."""
from pathlib import Path
import json,hashlib
root=Path(__file__).resolve().parents[1]
files=['./']+[p.name for p in root.iterdir() if p.is_file() and p.suffix in ('.html','.css','.js','.webmanifest') and p.name!='sw.js']
files += [str(p.relative_to(root)) for folder in ['assets','vendor'] for p in (root/folder).rglob('*') if p.is_file() and not p.name.startswith('.')]
revision=hashlib.sha256(b'cache-reload-v1'+b''.join((root/f).read_bytes() for f in sorted(files) if f!='./')).hexdigest()[:12]
source="""const CACHE='gaokao-biology-__REVISION__';
const FILES=__FILES__;
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES.map(f=>new Request(new URL(f,self.registration.scope),{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('gaokao-biology-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
 const r=e.request,u=new URL(r.url),scope=new URL(self.registration.scope);
 if(r.method!=='GET'||u.origin!==scope.origin)return;
 const navigation=r.mode==='navigate'&&(u.pathname===scope.pathname||u.pathname===scope.pathname+'index.html');
 const key=navigation?new URL('index.html',scope).href:u.href;
 if(!navigation&&!FILES.some(f=>new URL(f,scope).href===key))return;
 e.respondWith(caches.open(CACHE).then(c=>c.match(key)).then(hit=>hit||fetch(r)));
});
""".replace('__FILES__',json.dumps(sorted(files),ensure_ascii=False)).replace('__REVISION__',revision)
(root/'sw.js').write_text(source)
print('Offline assets:',len(files))
