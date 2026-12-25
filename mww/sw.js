// Monster World War: offline support for the home-screen version (H12, Dec 8 2026). Only used when index.html is hosted
// (https or localhost) and opened top-level; the claude.ai artifact and a file never register it.
// Network first: a phone with signal always gets the newest game; the copy kept here is only for no (or very weak) signal.
// Saves live in localStorage and are never touched here.
// The game is cached under './' only: hosts such as Netlify and Cloudflare Pages redirect /index.html to /, and a
// redirected response cannot be used to open a page offline, so any redirected response is rebuilt before it is kept.
// CLAUDE CALL (asset split): v2 so the old kept copy is dropped on activate; assets named in ./assets/assets.json are kept too.
const CACHE = 'mww-v2';
const PAGE = './';
const WAIT_MS = 3000; // a page load waits this long for the network before it uses the kept copy
const clean = res => res.redirected ? res.blob().then(b => new Response(b, { status: res.status, statusText: res.statusText, headers: res.headers })) : Promise.resolve(res);
const keep = (key, res) => { if (!res || res.status !== 200 || res.type !== 'basic') return;
  // CLAUDE CALL (asset split): a file that is not the page but came back as HTML is a host answering a missing file with index.html; never keep it
  if (key !== PAGE && /text\/html/i.test(res.headers.get('content-type') || '')) return; clean(res.clone()).then(r => caches.open(CACHE).then(c => c.put(key, r))).catch(() => {}); };
self.addEventListener('install', e => {
  // The listed assets (written by tools/build-single.mjs, absent today): each kept on its own, so one failing never fails the install.
  const assets = () => fetch('./assets/assets.json', { cache: 'reload' }).then(r => r.ok ? r.json() : null).then(j => {
    const list = j && Array.isArray(j.files) ? j.files : [];
    return caches.open(CACHE).then(c => Promise.all(list.map(f => (typeof f.file === 'string' && /^assets\/(art|audio)\//.test(f.file) ? fetch('./' + f.file, { cache: 'reload' }).then(clean).then(r => r.ok && !/text\/html/i.test(r.headers.get('content-type') || '') ? c.put('./' + f.file, r) : null).catch(() => {}) : null))));
  }).catch(() => {});
  e.waitUntil(fetch(PAGE, { cache: 'reload' }).then(r => clean(r)).then(r => r.ok ? caches.open(CACHE).then(c => c.put(PAGE, r)) : null).catch(() => {}).then(assets).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => /^mww-/.test(k) && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  const page = r.mode === 'navigate';
  const net = fetch(r).then(res => { keep(page ? PAGE : r, res); return res; });
  const fallback = () => caches.match(page ? PAGE : r, { ignoreSearch: true }).then(m => m || (page ? null : Response.error()));
  if (!page) { e.respondWith(net.catch(() => fallback())); return; }
  // A page load: whichever comes first of the network and the timeout; with no kept copy, wait for the network after all.
  e.respondWith(new Promise(done => {
    let settled = false;
    const t = setTimeout(() => fallback().then(m => { if (m && !settled) { settled = true; done(m); } }), WAIT_MS);
    net.then(res => { if (!settled) { settled = true; clearTimeout(t); done(res); } })
       .catch(() => fallback().then(m => { if (!settled) { settled = true; clearTimeout(t); done(m || Response.error()); } }));
  }));
});
