const CACHE = "dar-wa-emar-static-reference-v2";
const FILES = [
  "./",
  "./index.html",
  "./style.css",
  "./app.js",
  "./ui.js",
  "./interactions.js",
  "./manifest.webmanifest",
  "./assets/house.jpg",
  "./assets/rent-house.jpg",
  "./assets/home-hero.jpg",
  "./assets/icon.svg",
  "./assets/house-main.jpg",
  "./assets/villa.jpg",
  "./assets/construction-banner.jpg",
  "./assets/Cairo-OFL.txt",
  "./assets/house-second.jpg",
  "./assets/construction.jpg",
  "./assets/project-interior.jpg",
  "./assets/interior.jpg",
  "./assets/rent-interior.jpg",
  "./assets/project-before.jpg",
  "./assets/project-after.jpg",
  "./assets/building.jpg",
  "./assets/facade.jpg",
  "./assets/Cairo.ttf",
  "./vendor/leaflet.css",
  "./vendor/leaflet.js",
  "./vendor/LEAFLET-LICENSE.txt",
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
