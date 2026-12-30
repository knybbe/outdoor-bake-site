const CACHE_NAME = "outdoor-bake-v0.1.1";
const APP_SHELL = new Set(["", "index.html", "manifest.webmanifest", "icon.svg", "icon-192.png", "icon-512.png"]);
function scopeBase() { return new URL(self.registration.scope); }
function appShellKey(requestUrl) {
  const base = scopeBase();
  if (requestUrl.origin !== base.origin || !requestUrl.pathname.startsWith(base.pathname)) return null;
  const rel = requestUrl.pathname.slice(base.pathname.length);
  if (!APP_SHELL.has(rel)) return null;
  if (requestUrl.search && rel !== "" && rel !== "index.html") return null;
  return rel === "" ? "index.html" : rel;
}
self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    const base = scopeBase();
    await Promise.allSettled(["index.html", "manifest.webmanifest", "icon.svg", "icon-192.png", "icon-512.png"].map(async (name) => {
      const url = new URL(name, base).href;
      const res = await fetch(url, { cache: "no-store" });
      if (res.ok) await cache.put(url, res);
    }));
    await self.skipWaiting();
  })());
});
self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});
self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  let url;
  try { url = new URL(req.url); } catch { return; }
  const key = appShellKey(url);
  if (!key) return;
  const cacheUrl = new URL(key, scopeBase()).href;
  event.respondWith((async () => {
    try {
      const res = await fetch(req);
      if (res.ok && res.type === "basic") {
        const cache = await caches.open(CACHE_NAME);
        cache.put(cacheUrl, res.clone()).catch(() => {});
      }
      return res;
    } catch (err) {
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(cacheUrl);
      if (cached) return cached;
      throw err;
    }
  })());
});
