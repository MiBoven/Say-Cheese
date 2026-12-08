/* Say Cheese service worker - offline cache + Android share target
 * Network first for everything of this site (so updates arrive right away),
 * the cache is only used when offline.
 */
const CACHE = 'cheese-v0.19.0';
const SHARE_CACHE = 'cheese-share';
const SHELL = [
  '/',
  '/index.html',
  '/style.css',
  '/app.js',
  '/site.webmanifest',
  '/favicon.ico',
  '/android-chrome-192x192.png',
  '/android-chrome-512x512.png',
  '/icons/logo-512.png',
  '/icons/favicon-16x16.png',
  '/icons/favicon-32x32.png',
  '/icons/apple-touch-icon.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' }))))
      .catch(() => { /* offline during install: cache fills on use */ })
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k !== SHARE_CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Photos shared to the installed app arrive as a POST; park them in a cache
// and redirect to the app, which picks them up on load.
async function handleShare(request) {
  try {
    const form = await request.formData();
    const files = form.getAll('file');
    const cache = await caches.open(SHARE_CACHE);
    let i = 0;
    for (const f of files) {
      if (!f || typeof f === 'string') continue;
      await cache.put('/shared/' + Date.now() + '-' + (i++), new Response(f, {
        headers: { 'Content-Type': f.type || 'application/octet-stream', 'X-Name': encodeURIComponent(f.name || '') }
      }));
    }
  } catch (err) { /* fall through to the app */ }
  return Response.redirect('/?share=1', 303);
}

async function networkFirst(req) {
  const cache = await caches.open(CACHE);
  const key = req.mode === 'navigate' ? '/index.html' : req;
  try {
    const res = await fetch(req, { cache: 'no-cache' });
    if (res && res.ok && res.type === 'basic') cache.put(key, res.clone());
    return res;
  } catch (err) {
    const cached = await cache.match(key, { ignoreSearch: req.mode === 'navigate' });
    if (cached) return cached;
    throw err;
  }
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method === 'POST' && url.pathname === '/share-target/') {
    e.respondWith(handleShare(req));
    return;
  }
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  e.respondWith(networkFirst(req));
});
