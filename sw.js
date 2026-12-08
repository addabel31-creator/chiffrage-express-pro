/* Devis Volt : fonctionne sans réseau.
   - Avec réseau : la page est toujours prise en ligne (dernière version), et gardée pour plus tard.
   - Sans réseau (ou réseau trop lent, 4 s) : la page gardée sur l'appareil s'ouvre.
   Les clients, devis et factures ne passent JAMAIS par ici : ils restent sur l'appareil. */
const CACHE = "cep-v17";
const FILES = ["./", "./index.html", "./manifest.json", "./devis-volt-192.png", "./devis-volt-512.png", "./devis-volt-180.png", "./facturx.js"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: "reload" })))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin) return;
  const page = req.mode === "navigate";
  const fresh = page || /manifest.json/.test(req.url);   // le manifeste aussi : toujours la dernière version
  const key = page ? "./index.html" : req;
  const cacheP = caches.open(CACHE);
  const net = cacheP.then(c => fetch(req, fresh ? { cache: "no-store" } : undefined)
    .then(res => { if (res && res.ok) c.put(key, res.clone()); return res; })).catch(() => null);
  e.waitUntil(net);
  const fromCache = () => cacheP.then(c => c.match(key, { ignoreSearch: true }));
  const offline = () => new Response("Hors ligne", { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  if (page) {
    // Page : d'abord en ligne (4 s maximum), sinon celle gardée sur l'appareil
    const timeout = new Promise(r => setTimeout(() => r(null), 4000));
    e.respondWith(Promise.race([net, timeout]).then(res => res || fromCache().then(c => c || net.then(r => r || offline()))));
  } else if (fresh) {
    e.respondWith(net.then(r => r || fromCache().then(c => c || offline())));
  } else {
    // Icônes, manifeste : tout de suite depuis l'appareil, mis à jour en arrière-plan
    e.respondWith(fromCache().then(c => c || net.then(r => r || offline())));
  }
});
