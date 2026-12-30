/* ============================================================
   CalmPocket — One-Screen Focus Planner · Service Worker
   Cache-first, 100% offline. No network, no analytics, no push.
   Relative paths so it works at a domain root AND under a
   sub-path such as https://<user>.github.io/calmpocket/
   ============================================================ */
'use strict';

/* Bump this version whenever index.html (or any cached file) changes. */
const CACHE = 'calmpocket-v2-1';

const ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icons/apple-touch-icon.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-512-maskable.png'
];

/* Install: pre-cache the whole app. */
self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE)
      .then(function (cache) { return cache.addAll(ASSETS); })
      .then(function () { return self.skipWaiting(); })
  );
});

/* Activate: remove caches from older versions, take over open tabs. */
self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys()
      .then(function (keys) {
        return Promise.all(keys.map(function (key) {
          if (key !== CACHE) return caches.delete(key);
        }));
      })
      .then(function () { return self.clients.claim(); })
  );
});

/* Fetch: cache-first for same-origin GET requests.
   Anything not in the cache is fetched once and then stored;
   if the network is unavailable, navigations fall back to index.html. */
self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;

  var url;
  try { url = new URL(req.url); } catch (e) { return; }
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    caches.open(CACHE).then(function (cache) {
      var lookup = req.mode === 'navigate'
        ? cache.match(req, { ignoreSearch: true })
            .then(function (hit) { return hit || cache.match('./index.html') || cache.match('./'); })
        : cache.match(req, { ignoreSearch: true });

      return lookup.then(function (hit) {
        if (hit) return hit;
        return fetch(req).then(function (res) {
          if (res && res.ok && res.type === 'basic') {
            cache.put(req, res.clone());
          }
          return res;
        }).catch(function (err) {
          if (req.mode === 'navigate') {
            return cache.match('./index.html').then(function (fallback) {
              if (fallback) return fallback;
              throw err;
            });
          }
          throw err;
        });
      });
    })
  );
});
