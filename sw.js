const CACHE = "dar-wa-emar-static-v3";
const FILES = [
  "./",
  "./index.html",
  "./css/style.css",
  "./js/app.js",
  "./js/ui.js",
  "./js/interactions.js",
  "./manifest.webmanifest",
  "./assets/images/house.jpg",
  "./assets/images/rent-house.jpg",
  "./assets/images/home-hero.jpg",
  "./assets/icon.svg",
  "./assets/images/house-main.jpg",
  "./assets/images/villa.jpg",
  "./assets/images/construction-banner.jpg",
  "./assets/fonts/Cairo-OFL.txt",
  "./assets/images/house-second.jpg",
  "./assets/images/construction.jpg",
  "./assets/images/project-interior.jpg",
  "./assets/images/interior.jpg",
  "./assets/images/rent-interior.jpg",
  "./assets/images/project-before.jpg",
  "./assets/images/project-after.jpg",
  "./assets/images/building.jpg",
  "./assets/images/facade.jpg",
  "./assets/fonts/Cairo.ttf",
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
