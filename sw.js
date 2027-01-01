/* 單機遊戲 SW：cache-first shell，完全離線 */
var VERSION = "solo-v1";
var SHELL = [
  "./", "./index.html", "./style.css?v=1", "./boot.js?v=1", "./app.js?v=1", "./main.js?v=1",
  "./games/sudoku.js?v=1", "./games/g2048.js?v=1", "./games/minesweeper.js?v=1",
  "./games/match3.js?v=1", "./games/solitaire.js?v=1", "./games/snake.js?v=1",
  "./games/memory.js?v=1", "./games/puzzle.js?v=1",
  "./icon.svg", "./manifest.webmanifest","./icon-180.png","./icon-192.png","./icon-512.png"
];
self.addEventListener("install", function (e) {
  e.waitUntil(
    caches.open(VERSION).then(function (c) {
      return Promise.allSettled(SHELL.map(function (url) { return c.add(url); }));
    }).then(function () { return self.skipWaiting(); })
  );
});
self.addEventListener("activate", function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== VERSION; })
        .map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});
self.addEventListener("fetch", function (e) {
  var url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  if (e.request.mode === "navigate") {
    e.respondWith(
      fetch(e.request).then(function (res) {
        var copy = res.clone();
        caches.open(VERSION).then(function (c) { c.put("./index.html", copy); });
        return res;
      }).catch(function () { return caches.match("./index.html"); })
    );
    return;
  }
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then(function (cached) {
      var network = fetch(e.request).then(function (res) {
        if (res.ok) {
          var copy = res.clone();
          caches.open(VERSION).then(function (c) { c.put(e.request, copy); });
        }
        return res;
      }).catch(function () { return cached; });
      return cached || network;
    })
  );
});
