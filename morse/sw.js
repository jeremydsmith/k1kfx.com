/* K1KFX Morse offline helper: keeps the page on the device so the installed app opens
   without a connection. Network first (so updates show up), saved copy when offline.
   Its own cache name so it never touches the other K1KFX apps' caches. */
var CACHE = "k1kfx-morse-v2";
var SHELL = ["./", "manifest.webmanifest", "icon-192.png", "/kit/k1kfx.css"];

self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(SHELL).catch(function () {}); })
    .then(function () { return self.skipWaiting(); }));
});
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k.indexOf("k1kfx-morse-") === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET") return;
  var url = new URL(req.url);
  var fonts = /^https:\/\/fonts\.(googleapis|gstatic)\.com$/.test(url.origin);
  if (url.origin !== location.origin && !fonts) return;
  var key = fonts ? req.url : url.origin + url.pathname;
  e.respondWith(fetch(req).then(function (res) {
    if (res.ok || res.type === "opaque") { var copy = res.clone(); caches.open(CACHE).then(function (c) { c.put(key, copy); }); }
    return res;
  }).catch(function () {
    return caches.match(key, { ignoreSearch: true }).then(function (hit) {
      return hit || (fonts ? new Response("", { status: 200, headers: { "Content-Type": "text/css" } }) : Response.error());
    });
  }));
});
