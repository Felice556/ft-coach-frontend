// Service worker di Liftio: serve SOLO a mostrare la notifica di fine recupero.
// Non salva pagine né dati (niente cache): l'app si carica sempre dal sito, come prima.
//
// Il server manda la notifica quando il recupero finisce e il cliente è fuori dall'app
// (vedi src/notifiche.ts). Qui la mostriamo e, toccandola, riapriamo Liftio.

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

self.addEventListener('push', (event) => {
  let dati = {};
  try {
    dati = event.data ? event.data.json() : {};
  } catch {
    dati = {};
  }
  const titolo = dati.titolo || 'Recupero finito';
  event.waitUntil(
    self.registration.showNotification(titolo, {
      body: dati.testo || '',
      icon: '/icona-192.png',
      badge: '/icona-192.png',
      tag: 'liftio-recupero', // una nuova prende il posto della precedente, non si accumulano
      renotify: true, // ...ma suona e vibra lo stesso
      vibrate: [200, 100, 200],
      data: { url: '/' },
    }),
  );
});

// Tocco sulla notifica: torna su Liftio se è già aperta, altrimenti la apre.
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    (async () => {
      const finestre = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      for (const f of finestre) {
        if ('focus' in f) return f.focus();
      }
      return self.clients.openWindow('/');
    })(),
  );
});
