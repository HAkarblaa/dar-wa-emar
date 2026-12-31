const CACHE = "dar-wa-emar-independent-v3";
const FILES = [
  "./",
  "./index.html",
  "./privacy.html",
  "./delete-account.html",
  "./style.css",
  "./app.js?v=regions-1",
  "./site-controls.css?v=1",
  "./site-language.js?v=1",
  "./site-install.js?v=1",
  "./pwa-192.png",
  "./pwa-512.png",
  "./auth-views.js",
  "./nearby.js?v=regions-1",
  "./notifications.js",
  "./platform.js",
  "./pros.js?v=1",
  "./platform-config.js",
  "./device-push.js",
  "./listing-cloud.js",
  "./dar-api.js",
  "./ui.js?v=regions-1",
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
              (key) => (key.startsWith("dar-wa-emar-static-") || key.startsWith("dar-wa-emar-independent-")) && key !== CACHE,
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

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const hash = event.notification.data?.link;
  const safe =
    /^#(?:home|sale|rent|map|projects|account|manage|property\/[a-zA-Z0-9_.%~-]+)$/.test(
      hash || "",
    )
      ? hash
      : "#notifications";
  event.waitUntil(
    self.clients.openWindow(
      new URL("./index.html" + safe, self.registration.scope).href,
    ),
  );
});

importScripts("./platform-config.js");
if (self.DAR_PLATFORM_CONFIG?.firebase) {
  importScripts(
    "https://www.gstatic.com/firebasejs/12.7.0/firebase-app-compat.js",
    "https://www.gstatic.com/firebasejs/12.7.0/firebase-messaging-compat.js",
  );
  firebase.initializeApp(self.DAR_PLATFORM_CONFIG.firebase);
  firebase.messaging().onBackgroundMessage(async (payload) => {
    const d = payload.data || {};
    const cache = await caches.open("dar-push-context-v9");
    const binding = await cache.match(
      new URL("dar-push-context", self.registration.scope).href,
    );
    const context = binding ? await binding.json() : null;
    if (!context?.userId || d.subscriber !== context.userId) return;
    return self.registration.showNotification(d.title || "عقارات", {
      body: d.body || "",
      icon: "./icon.svg",
      tag: "dar-" + (d.id || "notice"),
      data: { link: d.link || "#notifications" },
    });
  });
}
