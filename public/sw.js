/* Service Worker: macht das Programm installierbar und offline startfähig.
   Strategie „Netz zuerst“: Solange der Server erreichbar ist, kommt jede Datei von dort – Updates sind also sofort da.
   Der Offline-Speicher wird nur benutzt, wenn keine Verbindung besteht. Steuerdaten liegen hier nicht (die sind im localStorage). */
const CACHE = 'steuer-lux-offline-v1';
const DIRECT = new Set(['/version.json', '/files.json', '/healthz']);   // immer direkt vom Server, nie aus dem Speicher

async function precache() {
  const r = await fetch('files.json', { cache: 'no-store' }); if (!r.ok) throw new Error('files.json ' + r.status);
  const list = (await r.json()).concat(['/', '/version.js']); const c = await caches.open(CACHE); let n = 0;
  for (let i = 0; i < list.length; i += 6) {                              // in kleinen Gruppen laden
    await Promise.all(list.slice(i, i + 6).map(async (p) => { try { const res = await fetch(p, { cache: 'no-cache' }); if (res.ok) { await c.put(p, res); n++; } } catch (e) { /* einzelne Datei später */ } }));
  }
  const keep = new Set(list.map((p) => new URL(p, self.location).href));
  for (const k of await c.keys()) if (!keep.has(k.url)) await c.delete(k);   // Dateien, die es nicht mehr gibt
  return { n, total: list.length };
}
async function tell(msg) { for (const cl of await self.clients.matchAll({ includeUncontrolled: true, type: 'window' })) cl.postMessage(msg); }

self.addEventListener('install', (e) => { e.waitUntil(precache().then((x) => tell({ type: 'offline-ready', n: x.n, total: x.total })).catch(() => {}).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil((async () => { for (const k of await caches.keys()) if (k !== CACHE && k.startsWith('steuer-lux-')) await caches.delete(k); await self.clients.claim(); })()); });
self.addEventListener('message', (e) => { if (e.data && e.data.type === 'precache') e.waitUntil(precache().then((x) => tell({ type: 'offline-ready', n: x.n, total: x.total })).catch(() => tell({ type: 'offline-failed' }))); });

self.addEventListener('fetch', (e) => {
  const req = e.request; if (req.method !== 'GET') return;
  const u = new URL(req.url); if (u.origin !== self.location.origin || DIRECT.has(u.pathname)) return;
  e.respondWith((async () => {
    const key = u.pathname === '/index.html' ? '/' : u.pathname;
    try {
      const res = await fetch(req);
      if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(key, copy)).catch(() => {}); }
      return res;
    } catch (err) {
      const c = await caches.open(CACHE); const hit = (await c.match(key)) || (req.mode === 'navigate' ? await c.match('/') : null);
      if (hit) return hit; throw err;
    }
  })());
});
