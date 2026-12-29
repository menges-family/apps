/* HaTo Haushalt – startet die App auch ohne Netz.
   Online wird immer zuerst die neueste Fassung geholt (so bleibt nie eine alte Version hängen);
   nur wenn kein Netz da ist, kommt die zuletzt gespeicherte Fassung. Daten (GitHub, Wetter) laufen nicht hierüber. */
const CACHE='hato-haushalt-v1';
const FILES=['./','./index.html','./manifest.webmanifest','./icon-180.png','../shared/hato.css','../shared/hato.js'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);
  if(e.request.method!=='GET'||u.origin!==location.origin)return;
  e.respondWith(fetch(e.request).then(r=>{if(r.ok){const c=r.clone();caches.open(CACHE).then(x=>x.put(e.request,c))}return r})
    .catch(()=>caches.match(e.request,{ignoreSearch:true}).then(r=>r||caches.match('./index.html'))))});
