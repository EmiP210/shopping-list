"use strict";

// Keeps a copy of the app on the device, so that it opens without a connection.
// The shopping list itself is not stored here. See app.js for that.

// IMPORTANT: raise this number whenever any file below changes. Otherwise phones
// keep using the copy they already have. Raise APP_VERSION in app.js to match.
const VERSION = 5;

const PREFIX = "shopping-list-app-";
const CACHE = PREFIX + VERSION;
const FILES = [
  "./",
  "index.html",
  "styles.css",
  "departments.js",
  "app.js",
  "manifest.webmanifest",
  "icon-192.png",
  "icon-512.png",
];

self.addEventListener("install", (event) => {
  // "reload" skips the browser's own stored copies, which may be out of date.
  const requests = FILES.map((file) => new Request(file, { cache: "reload" }));
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(requests))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(
          names
            .filter((name) => name.startsWith(PREFIX) && name !== CACHE)
            .map((name) => caches.delete(name))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  event.respondWith(
    caches
      .open(CACHE)
      .then((cache) => cache.match(event.request, { ignoreSearch: true }))
      .then((saved) => saved || fetch(event.request))
  );
});