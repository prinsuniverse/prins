const CACHE='prins-shell-v10';
const SHELL=['./','./index.html','./manifest.webmanifest','./icone-180.png','./icone-192.png','./icone-512.png','./logo-prins.png','./prins-theme.js','./prins-extras.css','./prins-extras.js','./prins-social.css','./prins-social.js','./prins-notifications.js','./prins-notifications.css','./prins-supabase.js','./supabase-config.js'];
self.addEventListener('install',event=>{event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(SHELL)).then(()=>self.skipWaiting()));});
self.addEventListener('activate',event=>{event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim()));});
self.addEventListener('fetch',event=>{const req=event.request;if(req.method!=='GET')return;const url=new URL(req.url);if(url.origin!==self.location.origin)return;if(url.pathname.includes('/rest/v1/')||url.pathname.includes('/auth/')||url.pathname.includes('/storage/'))return;event.respondWith(fetch(req).then(response=>{if(response.ok&& (req.mode==='navigate'||SHELL.some(path=>url.href===new URL(path,self.location.href).href))){const copy=response.clone();caches.open(CACHE).then(cache=>cache.put(req,copy));}return response;}).catch(()=>caches.match(req).then(hit=>hit||caches.match('./index.html'))));});

// Avisos com o site fechado
self.addEventListener('push',event=>{let d={};try{d=event.data.json()}catch{}
  event.waitUntil(self.registration.showNotification(d.title||'PR!NS',{body:d.body||'',icon:'icone-192.png',badge:'icone-192.png',tag:d.id}))});
self.addEventListener('notificationclick',event=>{event.notification.close();
  const id=event.notification.tag||'';event.waitUntil(clients.matchAll({type:'window',includeUncontrolled:true}).then(list=>{if(list[0]){list[0].postMessage({aviso:id});return list[0].focus()}return clients.openWindow('./?aviso='+encodeURIComponent(id))}))});
