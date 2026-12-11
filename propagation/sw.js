/* K1KFX Propagation offline helper: keeps the page, its pictures and the paths already
   viewed on the device, so it still works on a weak hotspot in the field.
   Its own cache name, apart from the Globe's, so the two installed apps never clash. */
var CACHE = "k1kfx-propagation-v1";
var SHELL = ["./", "index.html", "app.js", "paths/index.json", "/kit/k1kfx.css"];
var FONT_CSS = "https://fonts.googleapis.com/css2?family=Archivo+Black&family=Inter:wght@400;500;600&family=Instrument+Serif:ital@0;1&family=JetBrains+Mono:wght@400;500&display=swap";
// Pinned versions: these never change, so they are kept for good once fetched.
var LIBS = [
  "https://cdn.jsdelivr.net/npm/globe.gl@2.46.2/dist/globe.gl.min.js",
  "https://cdn.jsdelivr.net/npm/three-globe@2.45.7/example/img/earth-night.jpg",
  "https://cdn.jsdelivr.net/npm/three-globe@2.45.7/example/img/earth-topology.png",
  "https://cdn.jsdelivr.net/npm/three-globe@2.45.7/example/img/night-sky.png",
  "https://cdn.jsdelivr.net/npm/three-globe@2.45.7/example/img/earth-blue-marble.jpg",
  FONT_CSS
];
var CDN = /^https:\/\/(cdn\.jsdelivr\.net|fonts\.googleapis\.com|fonts\.gstatic\.com)\//;
var FONTS = /^https:\/\/fonts\.(googleapis|gstatic)\.com\//;
var PATIENCE = 3500; // ms to wait for the network before using the saved copy

function cdnRequest(u) { return new Request(u, { mode: "cors", credentials: "omit" }); }

self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return Promise.all(SHELL.concat(LIBS).map(function (u) {
      return fetch(CDN.test(u) ? cdnRequest(u) : new Request(u)).then(function (res) { if (res.ok) return c.put(u, res); }).catch(function () {});
    }));
  }).then(function () { return self.skipWaiting(); }));
});
// Only this app's old caches are removed: the Globe's cache is left alone.
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k.indexOf("k1kfx-propagation-") === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
function put(key, res) {
  if (!res || !res.ok) return;
  var copy = res.clone();
  caches.open(CACHE).then(function (c) { c.put(key, copy); });
}
function giveUp(url) {
  if (/fonts\.googleapis\.com/.test(url)) return new Response("", { status: 200, headers: { "Content-Type": "text/css" } });
  if (/fonts\.gstatic\.com/.test(url)) return new Response(null, { status: 504 });
  return null;
}
self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET") return;
  var url = new URL(req.url);
  if (CDN.test(req.url)) {
    e.respondWith(caches.match(req.url, { ignoreVary: true }).then(function (hit) {
      if (hit) return hit;
      var net = fetch(cdnRequest(req.url)).then(function (res) { put(req.url, res); return res; });
      if (!FONTS.test(req.url)) return net;
      return new Promise(function (resolve) {
        var done = false;
        var timer = setTimeout(function () { if (!done) { done = true; resolve(giveUp(req.url)); } }, PATIENCE);
        net.then(function (res) { clearTimeout(timer); if (!done) { done = true; resolve(res); } },
          function () { clearTimeout(timer); if (!done) { done = true; resolve(giveUp(req.url)); } });
      });
    }));
    return;
  }
  // Our own files (the page and the path JSON): network first, saved copy if slow or offline.
  if (url.origin === location.origin) {
    var key = url.origin + url.pathname;
    var net = fetch(req).then(function (res) { put(key, res); return res; });
    e.respondWith(new Promise(function (resolve, reject) {
      var done = false;
      function finish(r) { if (!done && r) { done = true; resolve(r); } }
      function fromCache() { return caches.match(key, { ignoreSearch: true }); }
      var timer = setTimeout(function () { fromCache().then(finish); }, PATIENCE);
      net.then(function (res) {
        clearTimeout(timer);
        if (res.ok || res.status === 404) return finish(res);
        fromCache().then(function (hit) { finish(hit || res); });
      }, function () {
        clearTimeout(timer);
        fromCache().then(function (hit) {
          if (hit) finish(hit);
          else if (!done) { done = true; reject(new Error("offline")); }
        });
      });
    }));
  }
});
