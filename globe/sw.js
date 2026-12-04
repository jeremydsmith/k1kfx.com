/* K1KFX Globe offline helper: keeps the globe, its pictures and the last log
   on the device so live mode still works on a weak hotspot. */
var CACHE = "k1kfx-globe-v1";
var SHELL = ["./", "index.html", "app.js", "geo.js", "qrz.js", "/kit/k1kfx.css", "../logs/qsos.json"];
var CDN = /^https:\/\/(cdn\.jsdelivr\.net|fonts\.googleapis\.com|fonts\.gstatic\.com)\//;

self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(SHELL).catch(function () {}); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET") return;
  var url = new URL(req.url);
  // Libraries, fonts and earth pictures: cache first (they never change).
  if (CDN.test(req.url)) {
    e.respondWith(caches.match(req).then(function (hit) {
      return hit || fetch(req).then(function (res) {
        if (res.ok || res.type === "opaque") { var copy = res.clone(); caches.open(CACHE).then(function (c) { c.put(req, copy); }); }
        return res;
      });
    }));
    return;
  }
  // Our own pages and the log: network first, fall back to the saved copy.
  if (url.origin === location.origin) {
    var key = url.pathname.endsWith("/qsos.json") ? url.origin + url.pathname : req;
    e.respondWith(fetch(req).then(function (res) {
      if (res.ok) { var copy = res.clone(); caches.open(CACHE).then(function (c) { c.put(key, copy); }); }
      return res;
    }).catch(function () { return caches.match(key, { ignoreSearch: true }); }));
  }
});
