/* Chiffrage Express Pro : fonctionne sans réseau.
   L'application s'ouvre toujours tout de suite depuis l'appareil ;
   s'il y a du réseau, la nouvelle version est récupérée pour la prochaine ouverture.
   Les clients, devis et factures ne passent JAMAIS par ici : ils restent sur l'appareil. */
const CACHE = "cep-v3";
const FILES = ["./", "./index.html", "./manifest.json", "./icon-192.png", "./icon-512.png", "./apple-touch-icon.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin) return;
  const key = req.mode === "navigate" ? "./index.html" : req;
  const cacheP = caches.open(CACHE);
  const fresh = cacheP.then(c => fetch(req).then(res => { if (res && res.ok) c.put(key, res.clone()); return res; })).catch(() => null);
  e.waitUntil(fresh);
  e.respondWith(cacheP.then(c => c.match(key, { ignoreSearch: true })).then(cached =>
    cached || fresh.then(r => r || new Response("Hors ligne", { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" } }))));
});
