const CACHE = "genesis-hq-shell-v0.7";
const SHELL = ["/", "/app.js", "/manifest.webmanifest", "/icons/icon-192.png", "/icons/icon-512.png"];
self.addEventListener("install", event => event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(SHELL))));
self.addEventListener("activate", event => event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))));
self.addEventListener("fetch", event => {
  const url = new URL(event.request.url);
  if (event.request.method !== "GET" || url.origin !== self.location.origin) return;
  const privatePrefixes = ["/commands", "/work-items", "/reviews", "/overview", "/audit", "/tasks", "/performance", "/approvals"];
  if (privatePrefixes.some(prefix => url.pathname.startsWith(prefix))) return;
  if (event.request.mode === "navigate") {
    // Only the public app shell may be cached as the offline root.
    // Never cache authenticated JSON or other navigation responses under "/".
    if (url.pathname !== "/") return;
    event.respondWith(fetch(event.request).then(response => {
      if (response.ok) { const copy = response.clone(); caches.open(CACHE).then(cache => cache.put("/", copy)); }
      return response;
    }).catch(() => caches.match("/")));
    return;
  }
  if (SHELL.includes(url.pathname)) event.respondWith(caches.match(event.request).then(hit => hit || fetch(event.request)));
});
