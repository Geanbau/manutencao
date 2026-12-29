// Guarda as telas do app para abrir mesmo sem internet. Os dados vêm do servidor (não ficam aqui).
var CACHE = 'manutencao-v19';
var ARQUIVOS = ['./', 'index.html', 'style.css?v=12', 'app.js?v=18', 'manifest.json', 'logo-marca.png', 'manut-icone-192.png', 'manut-icone-512.png', 'manut-icone-180.png'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(ARQUIVOS.map(function (u) { return new Request(u, { cache: 'reload' }); })); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return; // servidor de dados: sempre direto
  // tenta a versão nova primeiro; sem internet, usa a guardada
  // a página do app sempre pergunta ao servidor se mudou (o GitHub deixaria guardada por até 10 minutos)
  var busca = e.request.mode === 'navigate'
    ? fetch(e.request.url, { cache: 'no-cache', credentials: 'same-origin' }).then(function (r) { return r.redirected || !r.ok ? fetch(e.request) : r; })
    : fetch(e.request);
  e.respondWith(busca.then(function (r) {
    var copia = r.clone();
    caches.open(CACHE).then(function (c) { c.put(e.request, copia); });
    return r;
  }).catch(function () {
    return caches.match(e.request).then(function (r) { return r || caches.match('index.html'); });
  }));
});
