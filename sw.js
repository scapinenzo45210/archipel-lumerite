// Cache hors ligne (actif seulement quand le jeu est servi en http/https)
const CACHE = 'lumerite-v10';
const FILES = ['./', './index.html', './style.css', './manifest.webmanifest', './icon.svg', './vendor/three.min.js', './audio.js', './data.js', './game.js', './art.js', './systems.js', './battle.js', './world.js', './tutorial.js', './gl.js', './main.js', './features.js', './extras.js', './heroart.js', './live.js', './ui2.js', './tex.js'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))); self.clients.claim(); });
// réseau d'abord (pour recevoir les mises à jour), cache si hors ligne
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(fetch(e.request).then(r => { const cp = r.clone(); caches.open(CACHE).then(c => c.put(e.request, cp)); return r; }).catch(() => caches.match(e.request)));
});
