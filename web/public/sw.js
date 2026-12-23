// Keeps the game's versioned files (src/util.js versioned(): data, models, textures, photos with ?v=<content hash>) on
// the disk. A URL's file never changes, so a kept one is answered without asking GitHub Pages (whose cache lasts
// 10 minutes, and every deploy used to change every URL). Taking in a new version of a file drops its older ones.
// On Safari the game's own page is handed on marked not to be stored (no-store): a page so marked is not kept whole in
// memory for the back button when it is left. Nothing else a page can do keeps Safari from it (src/onepage.js).
// Everything else (the pages, vite's own hashed scripts) goes to the network as before.
const CACHE = 'y97-files-1';

const WEBKIT = /AppleWebKit/.test(self.navigator.userAgent) && !/Chrome\//.test(self.navigator.userAgent);   // (Safari, and every browser on an iPhone)
const UNKEPT = /\/play(\.html)?(\?|$)|\/devtest\.html\?bf=1$/;       // the game, and the phone trial of this very thing

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || req.headers.has('range')) return;
  const u = new URL(req.url);
  if (req.mode === 'navigate' && u.origin === self.location.origin && UNKEPT.test(u.pathname + u.search) && WEBKIT) {
    e.respondWith(unkept(req));
    return;
  }
  if (u.origin !== self.location.origin || !u.searchParams.has('v')) return;
  e.respondWith(answer(e, req, u));
});

async function unkept(req) {
  const res = await fetch(req);
  if (!res.ok || res.type !== 'basic') return res;       // (a redirect or an error page: as it came)
  const headers = new Headers(res.headers);
  headers.set('cache-control', 'no-store');
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
}

async function answer(e, req, u) {
  let cache;
  try {
    cache = await caches.open(CACHE);
    const hit = await cache.match(u.href, { ignoreVary: true });
    if (hit) return hit;
  } catch { /* storage blocked: the network alone */ }
  const res = await fetch(req);
  if (cache && res.ok && res.type === 'basic') e.waitUntil(keep(cache, u, res.clone()));
  return res;
}

async function keep(cache, u, res) {
  try {
    const path = u.origin + u.pathname;
    for (const old of await cache.keys(path, { ignoreSearch: true, ignoreVary: true })) {
      if (old.url !== u.href) await cache.delete(old, { ignoreVary: true });
    }
    await cache.put(u.href, res);
  } catch { /* full (quota): the network next time */ }
}
