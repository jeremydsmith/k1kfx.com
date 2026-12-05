/* K1KFX Globe offline helper: keeps the globe, its pictures and the last log
   on the device so live mode still works on a weak hotspot. */
var CACHE = "k1kfx-globe-v2";
var SHELL = ["./", "index.html", "app.js", "geo.js", "qrz.js", "/kit/k1kfx.css", "../logs/qsos.json"];
// Pinned versions: these files never change, so they are kept for good once fetched.
var LIBS = [
  "https://cdn.jsdelivr.net/npm/globe.gl@2.46.2/dist/globe.gl.min.js",
  "https://cdn.jsdelivr.net/npm/three-globe@2.45.7/example/img/earth-night.jpg",
  "https://cdn.jsdelivr.net/npm/three-globe@2.45.7/example/img/earth-topology.png",
  "https://cdn.jsdelivr.net/npm/three-globe@2.45.7/example/img/night-sky.png"
];
var CDN = /^https:\/\/(cdn\.jsdelivr\.net|fonts\.googleapis\.com|fonts\.gstatic\.com)\//;
var PATIENCE = 3500; // ms to wait for the network before using the saved copy

self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) {
    // Each file on its own, so one failure doesn't leave everything uncached.
    return Promise.all(SHELL.concat(LIBS).map(function (u) {
      var req = CDN.test(u) ? new Request(u, { mode: "cors", credentials: "omit" }) : new Request(u);
      return fetch(req).then(function (res) { if (res.ok) return c.put(u, res); }).catch(function () {});
    }));
  }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
// Only good answers are kept, so a hotspot's error page never replaces a working copy.
function put(key, res) {
  if (!res || !res.ok) return;
  var copy = res.clone();
  caches.open(CACHE).then(function (c) { c.put(key, copy); });
}
self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET") return;
  var url = new URL(req.url);
  // Libraries, fonts and earth pictures: cache first (they never change).
  if (CDN.test(req.url)) {
    e.respondWith(caches.match(req.url, { ignoreVary: true }).then(function (hit) {
      return hit || fetch(req).then(function (res) { put(req.url, res); return res; });
    }));
    return;
  }
  // Our own pages and the log: try the network, but if it is slow or down, use the saved
  // copy (the fresh one is still stored for next time when it does arrive).
  if (url.origin === location.origin) {
    var key = url.pathname.endsWith("/qsos.json") ? url.origin + url.pathname : req;
    var net = fetch(req).then(function (res) { put(key, res); return res; });
    e.respondWith(new Promise(function (resolve, reject) {
      var done = false;
      function finish(r) { if (!done && r) { done = true; resolve(r); } }
      function fromCache() { return caches.match(key, { ignoreSearch: true }); }
      var timer = setTimeout(function () { fromCache().then(finish); }, PATIENCE);
      net.then(function (res) { clearTimeout(timer); finish(res); }, function () {
        clearTimeout(timer);
        fromCache().then(function (hit) {
          if (hit) finish(hit);
          else if (!done) { done = true; reject(new Error("offline")); }
        });
      });
    }));
  }
});
