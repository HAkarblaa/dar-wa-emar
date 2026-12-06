const CACHE = "dar-wa-emar-static-v8";
const FILES = [
  "./",
  "./index.html",
  "./style.css",
  "./app.js",
  "./auth-views.js",
  "./nearby.js",
  "./notifications.js",
  "./listing-cloud.js",
  "./supabase.js",
  "./ui.js",
  "./interactions.js",
  "./manifest.webmanifest",
  "./house.jpg",
  "./rent-house.jpg",
  "./home-hero.jpg",
  "./icon.svg",
  "./house-main.jpg",
  "./villa.jpg",
  "./construction-banner.jpg",
  "./Cairo-OFL.txt",
  "./house-second.jpg",
  "./construction.jpg",
  "./project-interior.jpg",
  "./interior.jpg",
  "./rent-interior.jpg",
  "./project-before.jpg",
  "./project-after.jpg",
  "./building.jpg",
  "./facade.jpg",
  "./Cairo.ttf",
  "./leaflet.css",
  "./leaflet.js",
  "./LEAFLET-LICENSE.txt",
];
self.addEventListener("install", (event) =>
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(FILES))
      .then(() => self.skipWaiting()),
  ),
);
self.addEventListener("activate", (event) =>
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter(
              (key) => key.startsWith("dar-wa-emar-static-") && key !== CACHE,
            )
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  ),
);
self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (
    request.method !== "GET" ||
    url.origin !== self.location.origin ||
    !url.href.startsWith(self.registration.scope)
  )
    return;
  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response.ok) {
          const copy = response.clone();
          event.waitUntil(
            caches.open(CACHE).then((cache) => cache.put(request, copy)),
          );
        }
        return response;
      })
      .catch(
        async () =>
          (await caches.match(request)) ||
          (request.mode === "navigate"
            ? caches.match("./index.html")
            : Response.error()),
      ),
  );
});
