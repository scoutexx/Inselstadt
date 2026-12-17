const CACHE='inselstadt-shell-v1';
const SHELL=['/','/index.html','/client.js','/gfx.js','/sim.js','/manifest.webmanifest','/icon.svg'];
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(SHELL))));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==CACHE).map(k=>caches.delete(k))))));
self.addEventListener('fetch',event=>{
  const req=event.request;
  if(req.method!=='GET'||new URL(req.url).origin!==location.origin)return;
  if(req.url.includes('/vendor/')||req.url.includes('/addons/')){
    event.respondWith(caches.open(CACHE).then(async cache=>{
      const hit=await cache.match(req); if(hit)return hit;
      const res=await fetch(req); if(res.ok)cache.put(req,res.clone()); return res;
    })); return;
  }
  event.respondWith(caches.match(req).then(hit=>hit||fetch(req).then(res=>{
    if(res.ok){const copy=res.clone();caches.open(CACHE).then(c=>c.put(req,copy));} return res;
  })));
});