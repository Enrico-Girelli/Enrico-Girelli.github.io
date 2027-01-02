// Tiene in memoria l'app per aprirla anche senza rete; i dati li gestisce Firebase.
// Cancella solo le proprie cache (menu-…) e non intercetta le altre app del sito nelle sottocartelle.
const C="menu-202701021648";
self.addEventListener("install",e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(["./","index.html","fb.js?v="+C.slice(5),"manifest.webmanifest","icon-192.png"])).then(()=>self.skipWaiting()))});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C&&/^menu-/.test(x)).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener("fetch",e=>{const u=new URL(e.request.url);if(e.request.method!=="GET"||u.origin!==location.origin)return;
 if(/^\/[^/]+\//.test(u.pathname)&&!/^\/\.well-known\//.test(u.pathname))return; // le altre app del sito (corsa, freezer…) hanno le loro copie: non le tocco
 const html=e.request.mode==="navigate"||/\/$|\.html$/.test(u.pathname);
 e.respondWith(fetch(e.request,html?{cache:"no-cache"}:{}).then(r=>{const cp=r.clone();caches.open(C).then(c=>c.put(e.request,cp));return r}).catch(()=>caches.match(e.request).then(r=>r||caches.match("index.html"))))});
