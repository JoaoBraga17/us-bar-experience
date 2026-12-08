/* Service worker mínimo: habilita o ciclo de vida do PWA sem armazenar dados. */
self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});
