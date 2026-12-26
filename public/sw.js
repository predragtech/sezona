// Rad bez interneta. Stranica: prvo mreža, pa keš. Fajlovi iz assets/ imaju heš u imenu, pa ide prvo keš.
const CACHE = 'sezona-v1';

async function precache() {
  const cache = await caches.open(CACHE);
  const page = await fetch('./', { cache: 'no-cache' });
  const html = await page.clone().text();
  await cache.put('./', page);
  const assets = [...html.matchAll(/(?:src|href)="(\.\/[^"]+)"/g)].map((m) => m[1]);
  await cache.addAll([...new Set(assets)]);
  // Fontovi su navedeni tek u CSS-u.
  for (const css of assets.filter((a) => a.endsWith('.css'))) {
    const url = new URL(css, self.registration.scope);
    const text = await (await cache.match(css)).text();
    const fonts = [...text.matchAll(/url\(["']?([^"')]+\.woff2)/g)].map((m) => new URL(m[1], url).href);
    await cache.addAll([...new Set(fonts)]);
  }
}

self.addEventListener('install', (e) => e.waitUntil(precache().then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  if (e.request.mode === 'navigate') {
    e.respondWith(
      fetch(e.request)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            e.waitUntil(caches.open(CACHE).then((c) => c.put('./', copy)));
          }
          return res;
        })
        .catch(async () => (await caches.match('./', { ignoreVary: true })) ?? Response.error()),
    );
    return;
  }
  e.respondWith(
    // ignoreVary: neki serveri šalju "Vary: Origin", pa se isti fajl inače ne bi prepoznao.
    caches.match(e.request, { ignoreVary: true }).then(async (hit) => {
      if (hit) return hit;
      const res = await fetch(e.request);
      if (res.ok && url.pathname.includes('/assets/')) (await caches.open(CACHE)).put(e.request, res.clone());
      return res;
    }),
  );
});
