const scope = new URL(self.registration.scope);
const cachePrefix = `orbit:${scope.pathname}:`;
const cacheName = cachePrefix + version;
const shell = new URL("index.html", scope).href;
const staticUrls = new Set(assets.map((asset) => new URL(asset, scope).href));

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    await cache.addAll([...staticUrls].map((url) => new Request(url, { cache: "reload" })));
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names
      .filter((name) => name.startsWith(cachePrefix) && name !== cacheName)
      .map((name) => caches.delete(name)));
    await self.clients.claim();
  })());
});

async function serveAsset(request) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request.url);
  if (!cached) return fetch(request);

  const range = request.headers.get("Range");
  if (!range) return cached;

  const bounds = /^bytes=(\d*)-(\d*)$/.exec(range);
  if (!bounds || (!bounds[1] && !bounds[2])) return fetch(request);

  const file = await cached.blob();
  const start = bounds[1] ? Number(bounds[1]) : Math.max(0, file.size - Number(bounds[2]));
  const end = bounds[1] && bounds[2] ? Math.min(Number(bounds[2]), file.size - 1) : file.size - 1;
  if (start > end || start >= file.size) {
    return new Response(null, {
      status: 416,
      headers: { "Content-Range": `bytes */${file.size}` },
    });
  }

  return new Response(file.slice(start, end + 1), {
    status: 206,
    headers: {
      "Content-Type": file.type,
      "Content-Range": `bytes ${start}-${end}/${file.size}`,
      "Content-Length": String(end - start + 1),
      "Accept-Ranges": "bytes",
    },
  });
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== scope.origin) return;

  if (staticUrls.has(url.href)) {
    event.respondWith(serveAsset(request));
    return;
  }

  const isAppPage = url.pathname.startsWith(scope.pathname)
    && /^(?:$|orbit-type\/(?:grid|add)\/?$|auth\/?$)/.test(url.pathname.slice(scope.pathname.length));
  if (request.mode === "navigate" && isAppPage) {
    event.respondWith((async () => {
      const cache = await caches.open(cacheName);
      return (await cache.match(shell)) ?? fetch(request);
    })());
  }
});
