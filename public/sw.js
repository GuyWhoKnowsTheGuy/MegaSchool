const shell = [
  "/",
  "/personal-tv.js", "/receiver.css", "/spots.js", "/air.js", "/app.js", "/traffic.js", "/broadcast.js", "/station.js",
  "/halls.js", "/fed.js", "/lease.js", "/silver.js",
  "/campus.js", "/schoolverse.js",
  "/eligibility.js",
  "/art.js",
  "/pilot.js",
  "/style.css",
  "/192.png",
  "/512.png",
  "/app.webmanifest",
];
const shellCache = "eville-pilot3";
self.oninstall = (e) =>
  e.waitUntil(caches.open(shellCache).then((c) => c.addAll(shell)).then(() => self.skipWaiting()));
self.onactivate = (e) => e.waitUntil(Promise.all([caches.delete("eville-pilot1"),caches.delete("eville-pilot2")]));
self.onfetch = (e) => {
  if (
    e.request.method === "GET" &&
    shell.includes(new URL(e.request.url).pathname)
  )
    e.respondWith(fetch(e.request).catch(() => caches.match(e.request, {cacheName: shellCache})));
};
