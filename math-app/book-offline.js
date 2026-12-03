const BookOffline=(()=>{
  const CACHE='gaokao-math-book-v1';let downloading=null;
  const supported=()=>typeof caches!=='undefined'&&['http:','https:'].includes(location.protocol);
  function assets(id){const v=MathBook.volume(id);return [...Array.from({length:v.pageCount},(_,i)=>MathBook.pageAsset(i+1,id)),...BookText.assets(id)];}
  async function count(id){
    const paths=assets(id);if(TutorTransport.native)return {saved:paths.length,total:paths.length};
    if(!supported())return {saved:0,total:paths.length};
    const cache=await caches.open(CACHE),keys=new Set((await cache.keys()).map(r=>r.url));
    return {saved:paths.filter(p=>keys.has(new URL(p,location.href).href)).length,total:paths.length};
  }
  async function refresh(){
    for(const el of document.querySelectorAll('[data-book-offline]')){
      const id=el.dataset.bookOffline;
      try{
        const {saved,total}=await count(id);if(!el.isConnected)continue;
        el.textContent=TutorTransport.native?'本册的原页、已排版内容与补充解答均随应用安装，可离线阅读。':saved===total?'本册的原页、已排版内容与补充解答已保存，可离线阅读。':`已保存 ${saved}/${total} 项教材文件；其余内容需要联网。`;
        if(downloading?.id===id)el.textContent+=' 正在下载…';
        const box=el.closest('.book-offline');box.querySelector('[data-action="book-download"]').hidden=TutorTransport.native||saved===total;box.querySelector('[data-action="book-download"]').disabled=Boolean(downloading);box.querySelector('[data-action="book-cancel-download"]').hidden=!downloading;
      }catch(_){el.textContent='当前浏览器无法保存离线资料，请联网阅读。';}
    }
  }
  async function download(id,notify){
    if(downloading||TutorTransport.native)return;
    if(!supported()){notify('当前浏览器不支持离线保存。');return;}
    const paths=assets(id),controller=new AbortController();downloading={id,controller};refresh();
    try{
      await navigator.storage?.persist?.();const cache=await caches.open(CACHE);let next=0;
      const results=await Promise.allSettled(Array.from({length:3},async()=>{
        while(next<paths.length){
          const n=next++,path=paths[n];if(controller.signal.aborted)throw Error('下载已停止');
          if(!await cache.match(path)){
            const r=await fetch(path,{signal:controller.signal});
            const expected=/\.json(?:\?|$)/.test(path)?'application/json':'image/';
            if(!r.ok||!r.headers.get('content-type')?.includes(expected))throw Error('教材文件下载失败');
            await cache.put(path,r);
          }
          if(n%20===0)refresh();
        }
      }));
      const failure=results.find(r=>r.status==='rejected');if(failure)throw failure.reason;
      notify('本册已保存，可离线阅读。');
    }catch(e){controller.abort();notify(e.name==='QuotaExceededError'?'本机空间不足，已保存的内容会保留。':e.name==='AbortError'||e.message==='下载已停止'?'下载已停止，已保存的内容会保留。':'下载未完成，已保存的内容会保留，可稍后重试。');}
    finally{downloading=null;refresh();}
  }
  return {refresh,download,cancel:()=>downloading?.controller.abort(),assets,count};
})();
