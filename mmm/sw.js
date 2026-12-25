// Monster Movie Madness offline copy. Newest game when there is signal, kept copy when there is none or it is slow. Saves are never touched.
const CACHE='mmm-v1',PAGE='./',FILES=[PAGE,'manifest.webmanifest','icon-180.png','icon-192.png','icon-512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>/^mmm-/.test(n)&&n!==CACHE).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET'||new URL(r.url).origin!==location.origin)return;
 const key=r.mode==='navigate'?PAGE:r;
 const kept=()=>caches.open(CACHE).then(c=>c.match(key,{ignoreSearch:true}));
 const net=fetch(r).then(res=>{if(res.status===200&&!res.redirected){const x=res.clone();e.waitUntil(caches.open(CACHE).then(c=>c.put(key,x)).catch(()=>{}))}return res});
 e.waitUntil(net.catch(()=>{}));
 e.respondWith(new Promise((ok,no)=>{const t=setTimeout(()=>kept().then(m=>{if(m)ok(m)}),3000);
  net.then(x=>{clearTimeout(t);ok(x)},err=>{clearTimeout(t);kept().then(m=>m?ok(m):no(err))})}))});
