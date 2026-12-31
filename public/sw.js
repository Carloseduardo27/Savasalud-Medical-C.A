/**
 * @file /public/sw.js
 * @description Service Worker pasivo (Fase 5.1). Registra el SW para que
 * la PWA sea instalable. Las estrategias de cache (cache-first, stale-while-
 * revalidate, network-only), Background Sync y push notifications se
 * implementan en Fase 6.
 */

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', () => {
  // Fase 5.1: passthrough total. Fase 6 reemplaza este handler.
  // No llamamos event.respondWith para no interceptar; default behavior.
});
