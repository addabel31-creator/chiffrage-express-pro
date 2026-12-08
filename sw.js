/* Chiffrage Express Pro : fonctionne sans réseau.
   - Avec réseau : la page est toujours prise en ligne (dernière version), et gardée pour plus tard.
   - Sans réseau (ou réseau trop lent, 4 s) : la page gardée sur l'appareil s'ouvre.
   Les clients, devis et factures ne passent JAMAIS par ici : ils restent sur l'appareil. */
const CACHE = "cep-v10";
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
  const page = req.mode === "navigate";
  const key = page ? "./index.html" : req;
  const cacheP = caches.open(CACHE);
  const net = cacheP.then(c => fetch(req, page ? { cache: "no-store" } : undefined)
    .then(res => { if (res && res.ok) c.put(key, res.clone()); return res; })).catch(() => null);
  e.waitUntil(net);
  const fromCache = () => cacheP.then(c => c.match(key, { ignoreSearch: true }));
  const offline = () => new Response("Hors ligne", { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  if (page) {
    // Page : d'abord en ligne (4 s maximum), sinon celle gardée sur l'appareil
    const timeout = new Promise(r => setTimeout(() => r(null), 4000));
    e.respondWith(Promise.race([net, timeout]).then(res => res || fromCache().then(c => c || net.then(r => r || offline()))));
  } else {
    // Icônes, manifeste : tout de suite depuis l'appareil, mis à jour en arrière-plan
    e.respondWith(fromCache().then(c => c || net.then(r => r || offline())));
  }
});
