/* Ascend offline shell. Pages come from the network first so updates show up; everything else from cache. Firebase traffic is never touched. */
const V='bm-summit-87-a',LABEL='v8.7'; // an open app looks here for a newer version
const CORE=['./','./index.html','./manifest.webmanifest','./firebase-config.js','./vendor/firebase.js','./icons/icon-192.png','./icons/icon-512.png','./icons/maskable-512.png','./alpine/ascend.css?v=87','./alpine/summit.webp','./alpine/terrain.js','./alpine/contours.svg','./alpine/fonts/dm-400.woff','./alpine/fonts/dm-700.woff','./alpine/fonts/arabic-Regular.woff','./alpine/fonts/arabic-Bold.woff'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(CORE.map(u=>new Request(u,{cache:'reload'})))).then(()=>self.skipWaiting()))});
/* pages skip the browser's HTTP cache, so a new version shows up on the next open */
const fresh=r=>r.mode==='navigate'?fetch(new Request(r.url,{cache:'no-cache',redirect:'manual'})):fetch(r,{cache:'no-cache'});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('bm-')&&k!==V).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET')return;const u=new URL(r.url);
 if(u.origin===location.origin&&(r.mode==='navigate'||/\/$|\.html$|firebase-config\.js$/.test(u.pathname))){
  e.respondWith(fresh(r).then(res=>{if(res.ok){const cp=res.clone();caches.open(V).then(c=>c.put(r,cp))}return res}).catch(()=>caches.match(r).then(m=>m||caches.match('./index.html'))));return}
 if(u.origin===location.origin||u.hostname==='fonts.googleapis.com'||u.hostname==='fonts.gstatic.com'){
  e.respondWith(caches.match(r).then(m=>m||fetch(r).then(res=>{if(res.ok){const cp=res.clone();caches.open(V).then(c=>c.put(r,cp))}return res})))}});
