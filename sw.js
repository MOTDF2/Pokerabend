const CACHE_NAME = 'pokerrunde-v34';
const NET_WAIT = 4000;
const CORE = ['./', './index.html', './manifest.json', './icon-192.png', './icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE_NAME).then(c => c.addAll(CORE.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  if (url.searchParams.has('v')) return; // Update-Prüfung: immer direkt aus dem Netz, nie aus dem Cache
  const networkFirst = req.mode === 'navigate' || /\/(index\.html|manifest\.json)?$/.test(url.pathname) || url.pathname.endsWith('.json') || url.pathname.endsWith('.html');
  if (networkFirst) {
    const cached = () => caches.match(req, { ignoreSearch: true }).then(r => r || (req.mode === 'navigate' ? caches.match('./index.html') : undefined));
    const net = fetch(req, { cache: 'no-store' }).then(async res => {
      if (res.ok) { const copy = res.clone(); e.waitUntil(caches.open(CACHE_NAME).then(c => c.put(req, copy)).catch(() => {})); }
      return res;
    });
    e.waitUntil(net.catch(() => {})); // späte Antwort trotzdem in den Cache legen
    // Schlechter Empfang: nach NET_WAIT ms die gespeicherte Version, ohne gespeicherte weiter auf das Netz warten
    const slow = new Promise(r => setTimeout(r, NET_WAIT)).then(cached).then(r => r || net);
    e.respondWith(Promise.race([net, slow]).catch(() => cached().then(r => r || Response.error())));
  } else {
    e.respondWith(caches.match(req).then(r => r || fetch(req).then(res => {
      const copy = res.clone();
      caches.open(CACHE_NAME).then(c => c.put(req, copy));
      return res;
    })));
  }
});
