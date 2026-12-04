const CACHE='gaokao-vocab-__REVISION__';
const FILES=__FILES__;
const URLS=FILES.map(f=>new URL(f,self.registration.scope).href);
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(CACHE);
 for(let i=0;i<FILES.length;i+=40) await cache.addAll(FILES.slice(i,i+40).map(file=>new Request(new URL(file,self.registration.scope),{cache:'reload'})));
 await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 const keys=await caches.keys();
 await Promise.all(keys.filter(k=>k.startsWith('gaokao-vocab-')&&k!==CACHE).map(k=>caches.delete(k)));
 await self.clients.claim();
})()));
self.addEventListener('message',event=>{
 if(event.data?.type==='STATUS')event.waitUntil((async()=>{
  const cache=await caches.open(CACHE),keys=new Set((await cache.keys()).map(r=>r.url));
  const count=URLS.filter(url=>keys.has(url)).length;
  event.ports[0]?.postMessage({complete:count===URLS.length,count,total:URLS.length});
 })());
});
function byteRange(header,length){
 const m=/^bytes=(\d*)-(\d*)$/.exec(header);if(!m||(!m[1]&&!m[2])||length<=0)return null;
 const start=m[1]?Number(m[1]):Math.max(0,length-Number(m[2]));
 const end=m[1]?(m[2]?Math.min(Number(m[2]),length-1):length-1):length-1;
 if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start>end||start>=length)return null;
 return {start,end};
}
self.addEventListener('fetch',event=>{
 const r=event.request,u=new URL(r.url);
 u.hash='';
 if(r.method!=='GET'||u.origin!==self.location.origin||!URLS.includes(u.href))return;
 event.respondWith((async()=>{
  const cache=await caches.open(CACHE),response=await cache.match(u.href);
  if(!response)return fetch(r);
  const header=r.headers.get('range');if(!header)return response;
  const bytes=await response.arrayBuffer(),range=byteRange(header,bytes.byteLength);
  if(!range)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+bytes.byteLength}});
  const {start,end}=range;
  return new Response(bytes.slice(start,end+1),{status:206,headers:{'Content-Type':response.headers.get('Content-Type'),'Content-Range':`bytes ${start}-${end}/${bytes.byteLength}`,'Content-Length':String(end-start+1),'Accept-Ranges':'bytes'}});
 })());
});
