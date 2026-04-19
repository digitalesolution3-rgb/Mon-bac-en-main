// Service Worker pour Réussite Bac Burkina
const CACHE_NAME = 'bac-burkina-v1.0.0';
const OFFLINE_URL = '/';

// Ressources à mettre en cache
const urlsToCache = [
  '/',
  '/index.html',
  '/manifest.json',
  'https://cdn.tailwindcss.com',
  'https://unpkg.com/react@18.2.0/umd/react.development.js',
  'https://unpkg.com/react-dom@18.2.0/umd/react-dom.development.js'
];

// Installation - mise en cache des ressources
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => {
        console.log('Cache ouvert');
        return cache.addAll(urlsToCache);
      })
      .then(() => self.skipWaiting())
  );
});

// Activation - nettoyage des anciens caches
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(cacheNames => {
      return Promise.all(
        cacheNames.map(cacheName => {
          if (cacheName !== CACHE_NAME) {
            console.log('Suppression ancien cache:', cacheName);
            return caches.delete(cacheName);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

// Stratégie de cache : Network First avec fallback cache
self.addEventListener('fetch', event => {
  const requestUrl = new URL(event.request.url);
  
  // Ne pas mettre en cache les requêtes Firebase
  if (requestUrl.hostname.includes('firebase') || 
      requestUrl.hostname.includes('googleapis') && requestUrl.pathname.includes('/v1/')) {
    event.respondWith(fetch(event.request));
    return;
  }
  
  // Pour les requêtes API externes
  if (requestUrl.origin !== self.location.origin) {
    event.respondWith(
      caches.match(event.request).then(response => {
        return response || fetch(event.request).catch(() => {
          // Fallback pour les requêtes échouées
          if (event.request.mode === 'navigate') {
            return caches.match(OFFLINE_URL);
          }
        });
      })
    );
    return;
  }
  
  // Pour les ressources locales - Network First
  event.respondWith(
    fetch(event.request)
      .then(response => {
        // Mettre en cache la nouvelle version
        if (response && response.status === 200) {
          const responseToCache = response.clone();
          caches.open(CACHE_NAME).then(cache => {
            cache.put(event.request, responseToCache);
          });
        }
        return response;
      })
      .catch(() => {
        // Si réseau indisponible, aller chercher dans le cache
        return caches.match(event.request).then(response => {
          if (response) return response;
          
          // Si c'est une navigation, retourner la page d'accueil
          if (event.request.mode === 'navigate') {
            return caches.match(OFFLINE_URL);
          }
          return response;
        });
      })
  );
});

// Gestion des notifications push (optionnel)
self.addEventListener('push', event => {
  const data = event.data.json();
  const options = {
    body: data.body,
    icon: '/icons/icon-192x192.png',
    badge: '/icons/icon-72x72.png',
    vibrate: [200, 100, 200],
    data: { url: data.url || '/' }
  };
  
  event.waitUntil(
    self.registration.showNotification(data.title || 'Réussite Bac Burkina', options)
  );
});

// Gestion du clic sur notification
self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil(
    clients.openWindow(event.notification.data.url)
  );
});