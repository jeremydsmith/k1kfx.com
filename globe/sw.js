/* K1KFX Globe offline helper: keeps the globe, its pictures and the last log
   on the device so live mode still works on a weak hotspot. */
var CACHE = "k1kfx-globe-v12";
var SHELL = ["./", "index.html", "app.js", "geo.js", "qrz.js", "/kit/k1kfx.css", "../logs/qsos.json", "../logs/kg0ane.json"];
// The site stylesheet @imports this one; without it a weak signal can hold the page blank.
var FONT_CSS = "https://fonts.googleapis.com/css2?family=Archivo+Black&family=Inter:wght@400;500;600&family=Instrument+Serif:ital@0;1&family=JetBrains+Mono:wght@400;500&display=swap";
// Pinned versions: these files never change, so they are kept for good once fetched.
var LIBS = [
  "https://cdn.jsdelivr.net/npm/globe.gl@2.46.2/dist/globe.gl.min.js",
  "https://cdn.jsdelivr.net/npm/three-globe@2.45.7/example/img/earth-night.jpg",
  "https://cdn.jsdelivr.net/npm/three-globe@2.45.7/example/img/earth-topology.png",
  "https://cdn.jsdelivr.net/npm/three-globe@2.45.7/example/img/night-sky.png",
  "https://cdn.jsdelivr.net/npm/world-atlas@2.0.2/land-110m.json",
  "https://cdn.jsdelivr.net/npm/three-globe@2.45.7/example/img/earth-blue-marble.jpg",
  FONT_CSS
];
var CDN = /^https:\/\/(cdn\.jsdelivr\.net|fonts\.googleapis\.com|fonts\.gstatic\.com)\//;
var FONTS = /^https:\/\/fonts\.(googleapis|gstatic)\.com\//;
var PATIENCE = 3500; // ms to wait for the network before using the saved copy

// Fetched with CORS so the answer is readable (and its status known), never with cookies.
function cdnRequest(u) { return new Request(u, { mode: "cors", credentials: "omit" }); }

self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) {
    // Each file on its own, so one failure doesn't leave everything uncached.
    return Promise.all(SHELL.concat(LIBS).map(function (u) {
      return fetch(CDN.test(u) ? cdnRequest(u) : new Request(u)).then(function (res) { if (res.ok) return c.put(u, res); }).catch(function () {});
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
// Nothing saved and no answer in time: fonts give way (the page uses its fallback fonts),
// anything else keeps waiting for the network.
function giveUp(url) {
  if (/fonts\.googleapis\.com/.test(url)) return new Response("", { status: 200, headers: { "Content-Type": "text/css" } });
  if (/fonts\.gstatic\.com/.test(url)) return new Response(null, { status: 504 });
  return null;
}
self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET") return;
  var url = new URL(req.url);
  // Libraries, fonts and earth pictures: cache first (they never change).
  if (CDN.test(req.url)) {
    e.respondWith(caches.match(req.url, { ignoreVary: true }).then(function (hit) {
      if (hit) return hit;
      var net = fetch(cdnRequest(req.url)).then(function (res) { put(req.url, res); return res; });
      if (!FONTS.test(req.url)) return net;
      // Fonts are nice to have: don't let a crawling connection hold the page up for them.
      return new Promise(function (resolve) {
        var done = false;
        var timer = setTimeout(function () { if (!done) { done = true; resolve(giveUp(req.url)); } }, PATIENCE);
        net.then(function (res) { clearTimeout(timer); if (!done) { done = true; resolve(res); } },
          function () { clearTimeout(timer); if (!done) { done = true; resolve(giveUp(req.url)); } });
      });
    }));
    return;
  }
  // Our own pages and the log: try the network, but if it is slow, down or answers with an
  // error, use the saved copy (a fresh one is still stored for next time when it does arrive).
  if (url.origin === location.origin) {
    var key = url.origin + url.pathname; // one saved copy each, whatever day a shared link asks for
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
