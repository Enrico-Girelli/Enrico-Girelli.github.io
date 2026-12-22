// Tiene in memoria l'app Corsa per aprirla anche senza rete; i dati li gestisce Firebase.
const C="corsa-48";
const FILES=["./","index.html","calc.js?v=13","app.js?v=13","fb.js?v=13","manifest.webmanifest","icon2-192.png"];
self.addEventListener("install",e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting()))});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith("corsa-")&&x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener("fetch",e=>{const u=new URL(e.request.url);if(e.request.method!=="GET"||u.origin!==location.origin||!u.pathname.startsWith("/corsa/")||/\.(apk|json)$/.test(u.pathname))return;
 const html=e.request.mode==="navigate"||/\/$|\.html$/.test(u.pathname);
 e.respondWith(fetch(e.request,html?{cache:"no-cache"}:{}).then(r=>{const cp=r.clone();caches.open(C).then(c=>c.put(e.request,cp));return r}).catch(()=>caches.match(e.request).then(r=>r||caches.match("index.html"))))});
