/* Rafiq — Service Worker */
const CACHE = 'rafiq-cache';
const CORE = ['./','./index.html','./styles.css','./app.js','./manifest.webmanifest'];
self.addEventListener('install', (e)=>{ e.waitUntil(caches.open(CACHE).then(c=>c.addAll(CORE))); self.skipWaiting(); });
self.addEventListener('activate', (e)=>{ e.waitUntil(self.clients.claim()); });
self.addEventListener('fetch', (e)=>{
  const url = new URL(e.request.url);
  const isGet = e.request.method==='GET';
  const cacheable = url.pathname.endsWith('.mp3') || url.hostname.includes('api.quran.com') || url.hostname.includes('islamic.network') || url.hostname.includes('aladhan.com');
  if(isGet && cacheable){
    e.respondWith((async()=>{
      const cache = await caches.open(CACHE);
      const cached = await cache.match(e.request);
      if(cached) return cached;
      try { const res = await fetch(e.request); cache.put(e.request, res.clone()); return res; } catch { return cached; }
    })());
  }
});