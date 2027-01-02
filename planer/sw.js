/* HaTo Planer – startet auch ohne Netz und zeigt Mitteilungen an. Online kommt immer zuerst die neueste Fassung. */
const CACHE='hato-planer-v1';
const FILES=['./','./index.html','./planer.css','./kern.js','./speicher.js','./app.js','./manifest.webmanifest','../shared/hato.css','../shared/hato.js','../shared/logos/planer.svg'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('hato-planer')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin)return;
  e.respondWith(fetch(e.request).then(r=>{if(r.ok){const c=r.clone();caches.open(CACHE).then(x=>x.put(e.request,c))}return r}).catch(()=>caches.match(e.request,{ignoreSearch:true}).then(r=>r||(e.request.mode==='navigate'?caches.match('./index.html'):Response.error()))))});
self.addEventListener('push',e=>{let n={};try{n=e.data.json().notification||{}}catch(x){}e.waitUntil(self.registration.showNotification(n.title||'HaTo Planer',{body:n.body||'',icon:'../shared/logos/planer-192.png',tag:'morgen',data:{url:n.navigate||'./'}}))});
self.addEventListener('notificationclick',e=>{e.notification.close();const u=new URL(e.notification.data?.url||'./',self.registration.scope);if(u.origin!==location.origin)return;e.waitUntil(self.clients.matchAll({type:'window'}).then(l=>{const c=l.find(c=>c.url.startsWith(self.registration.scope));return c?c.focus():self.clients.openWindow(u.href)}))});
