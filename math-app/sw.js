const CACHE_NAME = "gaokao-math-shell-v43";
const APP_FILES = [
  "./",
  "index.html",
  "style.css",
  "visual.css",
  "visual-model.js",
  "visual-ui.js",
  "vendor/science-visual/science-3d.js",
  "vendor/science-visual/THREE-LICENSE.txt",
  "content.js",
  "learning-content.js",
  "knowledge-content.js",
  "knowledge-ui.js",
  "knowledge.css",
  "learning-map-data.js",
  "learning-map-model.js",
  "learning-map-ui.js",
  "learning-map.css",
  "textbook-data.js",
  "textbook-guide.js",
  "textbook-guide.css",
  "learning-model.js",
  "learning-ui.js",
  "mock-content.js",
  "mock-model.js",
  "mock-ui.js",
  "book.js",
  "book-ui.js",
  "book-text-index.js",
  "book-render.js",
  "book-text.js",
  "book-offline.js",
  "app.js",
  "progress.js",
  "manifest.webmanifest",
  "assets/learning-maps/00-fd5a70f9a077.png",
  "assets/learning-maps/01-269d31a5da97.png",
  "assets/learning-maps/02-33b102f196c6.png",
  "assets/learning-maps/03a-b0be32223e34.png",
  "assets/learning-maps/03b-a7eb968ba982.png",
  "assets/learning-maps/04a-33857b05bf96.png",
  "assets/learning-maps/04b-2fb7a827049a.png",
  "assets/learning-maps/05a-8763aedbf73b.png",
  "assets/learning-maps/05b-da39744dde75.png",
  "assets/learning-maps/05c-f241d4b0cddd.png",
  "assets/learning-maps/06-5bbd3b798082.png",
  "assets/learning-maps/07-6b3da3550417.png",
  "assets/icons/gaokao-math-1024.png",
  "assets/icons/tutor-avatar.png",
  "assets/icons/tutor-avatar-female.png",
  "vendor/katex-0.19.1/katex.min.css",
  "vendor/katex-0.19.1/katex.min.js",
  "vendor/markdown-it-15.0.3/markdown-it.umd.min.js",
  "tutor-transport.js",
  "ios.js",
  "tutor-model.js",
  "tutor-personas.js",
  "tutor-render.js",
  "tutor.js",
  "tutor-settings.js",
  "tutor-images.js",
  "tutor-images.css",
  "vendor/katex-0.19.1/fonts/KaTeX_AMS-Regular.woff2",
  "vendor/katex-0.19.1/fonts/KaTeX_Caligraphic-Bold.woff2",
  "vendor/katex-0.19.1/fonts/KaTeX_Caligraphic-Regular.woff2",
  "vendor/katex-0.19.1/fonts/KaTeX_Fraktur-Bold.woff2",
  "vendor/katex-0.19.1/fonts/KaTeX_Fraktur-Regular.woff2",
  "vendor/katex-0.19.1/fonts/KaTeX_Main-Bold.woff2",
  "vendor/katex-0.19.1/fonts/KaTeX_Main-BoldItalic.woff2",
  "vendor/katex-0.19.1/fonts/KaTeX_Main-Italic.woff2",
  "vendor/katex-0.19.1/fonts/KaTeX_Main-Regular.woff2",
  "vendor/katex-0.19.1/fonts/KaTeX_Math-BoldItalic.woff2",
  "vendor/katex-0.19.1/fonts/KaTeX_Math-Italic.woff2",
  "vendor/katex-0.19.1/fonts/KaTeX_SansSerif-Bold.woff2",
  "vendor/katex-0.19.1/fonts/KaTeX_SansSerif-Italic.woff2",
  "vendor/katex-0.19.1/fonts/KaTeX_SansSerif-Regular.woff2",
  "vendor/katex-0.19.1/fonts/KaTeX_Script-Regular.woff2",
  "vendor/katex-0.19.1/fonts/KaTeX_Size1-Regular.woff2",
  "vendor/katex-0.19.1/fonts/KaTeX_Size2-Regular.woff2",
  "vendor/katex-0.19.1/fonts/KaTeX_Size3-Regular.woff2",
  "vendor/katex-0.19.1/fonts/KaTeX_Size4-Regular.woff2",
  "vendor/katex-0.19.1/fonts/KaTeX_Typewriter-Regular.woff2"
];

self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(APP_FILES.map(path=>new Request(path,{cache:"reload"})))));
  self.skipWaiting();
});

self.addEventListener("activate", event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(
    keys.filter(key => key.startsWith("gaokao-math-shell-") && key !== CACHE_NAME)
      .map(key => caches.delete(key))
  )));
  self.clients.claim();
});

self.addEventListener("fetch", event => {
  const request=event.request,url=new URL(request.url);
  if(request.method!=="GET"||url.origin!==self.location.origin)return;
  if(url.href===new URL('book-text-index.js',self.registration.scope).href){
    event.respondWith((async()=>{
      const cache=await caches.open(CACHE_NAME);
      try{
        const response=await fetch(request,{cache:'no-cache'});
        if(response.ok){try{await cache.put(request,response.clone());}catch(_){}return response;}
        return (await cache.match(request))||response;
      }catch(error){
        const cached=await cache.match(request);
        if(cached)return cached;
        throw error;
      }
    })());return;
  }
  const book=/\/book\/(?:(?:(?:practice-a|practice-b|answers|extension|innovation)\/)?pages\/\d{3}\.webp|typeset\/[a-z-]+\/(?:\d{3}\.json|figures\/[\w-]+\.(?:svg|webp|png))|supplements\/(?:[\w-]+\.json|figures\/[\w-]+\.(?:svg|webp|png)))$/.test(url.pathname);
  if(book){event.respondWith((async()=>{const cache=await caches.open('gaokao-math-book-v1'),cached=await cache.match(request);if(cached)return cached;try{const response=await fetch(request);if(response.ok){try{await cache.put(request,response.clone());}catch(_){}}return response;}catch(_){return new Response('Page unavailable offline',{status:503});}})());return;}
  if(!APP_FILES.some(p=>new URL(p,self.registration.scope).href===url.href))return;
  event.respondWith(caches.open(CACHE_NAME).then(async cache=>(await cache.match(request))||fetch(request)));
});
