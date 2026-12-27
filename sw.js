// Knit with me – hält die App auf dem Gerät vor, damit sie ohne Internet läuft.
// Wer Dateien ändert, erhöht hier die Nummer. Dann holen sich Handys die neue Fassung.
const FASSUNG = 'maschenplan-v16';
const DATEIEN = [
  './', 'index.html', 'styles.css', 'thema.js', 'app.js', 'daten.js', 'format.js', 'fortschritt.js',
  'glossar.js', 'beispiel.js', 'original.js', 'probe.js', 'zeichnung.js', 'pdf.min.js', 'pdf.worker.min.js', 'manifest.webmanifest',
  'icon-180.png', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(FASSUNG).then(c => c.addAll(DATEIEN.map(d => new Request(d, { cache: 'reload' })))));
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const name of await caches.keys()) if (name.startsWith('maschenplan-') && name !== FASSUNG) await caches.delete(name);
    await self.clients.claim();
  })());
});

self.addEventListener('message', e => { if (e.data === 'jetzt-aktualisieren') self.skipWaiting(); });

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || !url.href.startsWith(self.registration.scope)) return;
  e.respondWith((async () => {
    const c = await caches.open(FASSUNG);
    const treffer = await c.match(e.request, { ignoreSearch: true });
    if (treffer) return treffer;
    try {
      return await fetch(e.request);
    } catch (fehler) {
      if (e.request.mode === 'navigate') return c.match('index.html');
      throw fehler;
    }
  })());
});
