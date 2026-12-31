/* Retraced service worker.
 *
 * Caches the app shell and the ONNX runtime payload so a repeat visit can run
 * the scanner without a network. Model weights are handled by the page's own
 * Cache API layer, not here.
 */
const SHELL_CACHE = "retraced-shell-v1";
// Bumped when the runtime file set changes. A returning visitor otherwise keeps
// serving the previous onnxruntime-web glue module from cache forever, which is
// a version mismatch against whatever binary the page now asks for.
const RUNTIME_CACHE = "retraced-runtime-v3";

const SHELL_ASSETS = ["/", "/studio", "/lab", "/security", "/dashboard", "/brief", "/deck", "/retraced-deck.html", "/manifest.webmanifest", "/gms-logo.png", "/icon.svg"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then((cache) => cache.addAll(SHELL_ASSETS).catch(() => undefined)),
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== SHELL_CACHE && key !== RUNTIME_CACHE)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Never cache Supabase calls or the auth callback.
  if (url.pathname.startsWith("/auth/")) return;

  // Runtime binaries and samples: cache first, they never change in place.
  if (url.pathname.startsWith("/ort/") || url.pathname.startsWith("/samples/")) {
    event.respondWith(
      caches.open(RUNTIME_CACHE).then(async (cache) => {
        const hit = await cache.match(request);
        if (hit) return hit;
        const response = await fetch(request);
        if (response.ok) cache.put(request, response.clone());
        return response;
      }),
    );
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(SHELL_CACHE).then((cache) => cache.put(request, copy)).catch(() => undefined);
          return response;
        })
        .catch(() => caches.match(request).then((hit) => hit || caches.match("/"))),
    );
    return;
  }

  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(
      caches.open(RUNTIME_CACHE).then(async (cache) => {
        const hit = await cache.match(request);
        if (hit) return hit;
        const response = await fetch(request);
        if (response.ok) cache.put(request, response.clone());
        return response;
      }),
    );
  }
});
