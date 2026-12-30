// Tiene in memoria l'app Freezer per aprirla anche senza rete; i dati li gestisce Firebase.
const C="freezer-4";
const FILES=["./","index.html","app.js?v=4","scan.js?v=4","fb.js?v=4","manifest.webmanifest","icon-192.png"];
self.addEventListener("install",e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting()))});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith("freezer-")&&x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener("fetch",e=>{const u=new URL(e.request.url);if(e.request.method!=="GET"||u.origin!==location.origin||!u.pathname.startsWith("/freezer/"))return;
 const html=e.request.mode==="navigate"||/\/$|\.html$/.test(u.pathname);
 e.respondWith(fetch(e.request,html?{cache:"no-cache"}:{}).then(r=>{if(r.ok){const cp=r.clone();caches.open(C).then(c=>c.put(e.request,cp))}return r}).catch(()=>caches.match(e.request).then(r=>r||(html?caches.match("index.html"):Response.error()))))});
