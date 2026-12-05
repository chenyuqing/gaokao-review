const slideDialog = document.querySelector("#reader");
const interactiveSources={...molecules,...experiments};
let currentSlide = null;
function sourceFor(point) {
  return cards.find(card => card.id === point) || (Object.hasOwn(interactiveSources,point) ? interactiveSources[point] : null);
}
function pageNumbers(span) {
  return span.split("、").flatMap(part => {
    const [start,end=start] = part.split(/[–-]/).map(Number);
    return Array.from({length:end-start+1},(_,i)=>start+i);
  });
}
function slideRoute(point,deck,num) {
  return "#ppt/"+point+"/"+deck+"/"+num;
}
function readSlideRoute(hash=location.hash) {
  const parts=/^#ppt\/([\w-]+)\/(\d{2})\/(\d+)$/.exec(hash);
  if(!parts)return null;
  const [,point,deck,number]=parts;
  const source=sourceFor(point)?.sources.find(s=>s.deck===deck && pageNumbers(s.span).includes(+number));
  return source && courseware[deck]?.pages.includes(+number) ? {point,deck,num:+number} : null;
}
function sourceLinks(point) {
  const item=sourceFor(point);
  if(item?.textbook)return '<section class="source-list"><h3>复习书对照</h3><p>'+esc(item.textbook.book)+' · 第 '+item.textbook.page+' 页</p><small>目录对应主题；本卡为原创归纳，不是教材原文。</small></section>';
  return '<section class="source-list" aria-label="对应 PPT"><h3>对应 PPT</h3>'+
    item.sources.map(({deck,span})=>'<a class="source-row" data-slide-link href="'+slideRoute(point,deck,pageNumbers(span)[0])+'"><span><strong>'+esc(courseware[deck].title)+'</strong><small>课件 '+deck+' · 第 '+esc(span)+' 页</small></span><b aria-hidden="true">›</b></a>').join("")+'</section>';
}
const slidePacks = new Map();
const packLoads = new Map();
async function showSlideImage(img, deck, num) {
  if(!document.documentElement.hasAttribute("data-slide-packs")){
    img.src="slides/"+deck+"-"+num+".webp";
    return;
  }
  try {
    if(!packLoads.has(deck)){
      const script=document.createElement("script");
      script.src="slides/"+deck+".js";
      const loaded=new Promise((resolve,reject)=>{script.onload=resolve; script.onerror=reject});
      packLoads.set(deck,loaded);
      document.head.append(script);
    }
    await packLoads.get(deck);
    img.src="data:image/webp;base64,"+slidePacks.get(deck)[num];
  }catch{
    packLoads.delete(deck);
    img.alt="课件页加载失败，请重新打开此页";
  }
}
function openSlide(route) {
  const {point,deck,num}=route, item=sourceFor(point);
  const ref=item.sources.find(s=>s.deck===deck && pageNumbers(s.span).includes(num));
  const pages=pageNumbers(ref.span), index=pages.indexOf(num);
  currentSlide=route;
  const original=location.protocol==="file:"?'<a class="original" href="../课堂新坐标_2027化学课件/courseware-'+deck+'.pptx" target="_blank" rel="noopener">打开完整 PPT 文件 ↗</a>':'';
  slideDialog.innerHTML='<div class="reader-bar"><button type="button" data-close-slide>‹　返回练习</button><span>PPT 原页</span></div>'+
    '<div class="reader-body"><div class="eyebrow">课件 '+deck+'</div><h2 id="slide-heading">'+esc(courseware[deck].title)+'</h2>'+
    '<p class="reader-context">当前考点　'+esc(item.name)+'</p><div class="reader-spec"><strong aria-live="polite">第 '+num+' 页</strong><button data-zoom aria-pressed="false">放大原页</button></div>'+
    '<div class="slide-pan" tabindex="0" aria-label="课件图，放大后可左右滑动"><img alt="'+esc(courseware[deck].title)+'，第 '+num+' 页"></div>'+
    (pages.length>1?'<div class="reader-pages" aria-label="本考点对应页">'+pages.map(n=>'<a data-slide-link href="'+slideRoute(point,deck,n)+'" '+(n===num?'aria-current="page"':'')+' aria-label="第 '+n+' 页">'+n+'</a>').join("")+'</div>':'')+
    '<div class="reader-pager"><button data-turn="-1" '+(index===0?'disabled':'')+'>‹ 上一页</button><span>关联页 '+(index+1)+' / '+pages.length+'</span><button data-turn="1" '+(index===pages.length-1?'disabled':'')+'>下一页 ›</button></div>'+original+'</div>';
  showSlideImage(slideDialog.querySelector(".slide-pan img"),deck,num);
  if(!slideDialog.open)slideDialog.showModal();
}
function visitSlide(route) {
  const hash=slideRoute(route.point,route.deck,route.num);
  try {
    if(slideDialog.open)history.replaceState(history.state,"",hash);
    else history.pushState({...history.state,fromReview:true},"",hash);
  }catch{/* The embedded viewer may own its URL. The dialog still works. */}
  openSlide(route);
}
function closeSlide() {
  if(readSlideRoute() && history.state?.fromReview){history.back();return}
  if(readSlideRoute()) {
    try {history.replaceState(history.state,"",location.pathname+location.search)} catch{}
  }
  currentSlide=null;
  slideDialog.close();
}
function turnSlide(step) {
  const {point,deck,num}=currentSlide;
  const span=sourceFor(point).sources.find(s=>s.deck===deck && pageNumbers(s.span).includes(num)).span;
  const pages=pageNumbers(span), target=pages[pages.indexOf(num)+step];
  if(target)visitSlide({point,deck,num:target});
}
document.addEventListener("click",event=>{
  const anchor=event.target.closest("a[data-slide-link]");
  if(!anchor || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)return;
  const route=readSlideRoute(anchor.hash);
  if(route){event.preventDefault();visitSlide(route)}
});
slideDialog.addEventListener("click",event=>{
  const control=event.target.closest("button");
  if(!control)return;
  if(control.hasAttribute("data-close-slide"))return closeSlide();
  if(control.hasAttribute("data-turn"))return turnSlide(Number(control.dataset.turn));
  if(control.hasAttribute("data-zoom")){
    const pan=slideDialog.querySelector(".slide-pan");
    const enlarged=pan.classList.toggle("zoom");
    control.setAttribute("aria-pressed",String(enlarged));
    control.textContent=enlarged?"适合屏幕":"放大原页";
    if(enlarged)pan.focus({preventScroll:true});
  }
});
slideDialog.addEventListener("cancel",e=>{e.preventDefault();closeSlide()});
window.addEventListener("popstate",()=>{
  const target=readSlideRoute();
  if(target)openSlide(target);
  else if(slideDialog.open){currentSlide=null;slideDialog.close()}
});
