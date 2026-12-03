/* The typeset document is the source for both the reader and tutor context. */
const BookText=(()=>{
 const documents=new Map(),pending=new Map();
 const pageKey=(v,n)=>v+':'+n;
 const entry=(v,n)=>BookTextIndex.pages[v]?.[n];
 const asset=e=>e.path+'?v='+e.revision;
 async function get(key,meta){
  if(documents.has(key))return documents.get(key);
  if(!meta)return null;
  if(pending.has(key))return pending.get(key);
  const promise=(async()=>{
   const response=await fetch(asset(meta));
   if(!response.ok)throw Error('排版内容暂时无法加载，请重试或查看原页。');
   const d=await response.json();
   if(d.schema!==1||typeof d.markdown!=='string')throw Error('排版内容格式不正确');
   d.assetRevision=meta.revision;documents.set(key,d);return d;
  })();
  pending.set(key,promise);
  try{return await promise;}finally{pending.delete(key);}
 }
 const load=(v,n)=>get(pageKey(v,n),entry(v,n));
 const current=(v,n)=>documents.get(pageKey(v,n));
 const solution=id=>get('solution:'+id,BookTextIndex.solutions[id]);
 function assets(v){
  const list=Object.values(BookTextIndex.pages[v]||{}).flatMap(e=>[asset(e),...e.figures.map(p=>p+'?v='+e.revision)]);
  const ids=MathBook.units.filter(u=>u.volumeId===v||MathBook.reading(u).volumeId===v).map(u=>u.id);
  ids.forEach(id=>{const e=BookTextIndex.solutions[id];if(e)list.push(asset(e),...(e.figures||[]).map(p=>p+'?v='+e.revision));});
  return [...new Set(list)];
 }
 function provenance(d){
  if(d.kind==='solution')return d.review?.status==='independently-checked'?'独立补充解答 · 已复核':d.review?.status==='model-cross-checked'?'独立补充解答 · 经模型复核，非原书答案':'独立补充解答 · 待复核，非原书答案';
  return d.uncertain?.length?'文字与公式已排版 · 有待核对位置':'文字与公式已排版 · 图形保留原图结构';
 }
 async function mount(root,v,n,id){
  const article=root.querySelector('[data-book-text]'),solutionBox=root.querySelector('[data-book-solution]');
  const tasks=[];
  if(article)tasks.push((async()=>{
   try{
    const d=await load(v,n);if(!article.isConnected)return;
    if(!d){article.innerHTML='<p class="muted">本页暂未完成文字排版，可切换查看原页。</p>';return;}
    article.innerHTML=BookRender.render(d);
    const note=root.querySelector('[data-book-provenance]');if(note)note.textContent=provenance(d);
    if(d.uncertain?.length){const details=document.createElement('details'),summary=document.createElement('summary'),list=document.createElement('ul');summary.textContent='查看待核对位置';d.uncertain.forEach(t=>{const li=document.createElement('li');li.textContent=t;list.append(li)});details.className='book-quality-note';details.append(summary,list);article.append(details);}
   }catch(e){if(article.isConnected)article.textContent=e.message;}
  })());
  if(solutionBox&&BookTextIndex.solutions[id])tasks.push((async()=>{
   try{const answer=await solution(id);if(solutionBox.isConnected&&answer)solutionBox.innerHTML='<p class="book-provenance">'+provenance(answer)+'</p>'+BookRender.render(answer);}
   catch(e){if(solutionBox.isConnected)solutionBox.textContent=e.message;}
  })());
  await Promise.allSettled(tasks);
 }

 return {load,current,solution,entry,assets,mount,provenance};
})();
