// Tiene in memoria l'app Dispensa per aprirla anche senza rete; i dati li gestisce Firebase.
const C="dispensa-7";
const FILES=["./","index.html","app.js?v=7","scan.js?v=7","fb.js?v=7","manifest.webmanifest","icon-192.png"];
self.addEventListener("install",e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting()))});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith("dispensa-")&&x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener("fetch",e=>{const u=new URL(e.request.url);if(e.request.method!=="GET"||u.origin!==location.origin||!u.pathname.startsWith("/dispensa/"))return;
 const html=e.request.mode==="navigate"||/\/$|\.html$/.test(u.pathname);
 e.respondWith(fetch(e.request,html?{cache:"no-cache"}:{}).then(r=>{if(r.ok){const cp=r.clone();caches.open(C).then(c=>c.put(e.request,cp))}return r}).catch(()=>caches.match(e.request).then(r=>r||(html?caches.match("index.html"):Response.error()))))});
