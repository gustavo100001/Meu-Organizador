"use strict";

const CACHE_NAME = 'meu-organizador-v31';
const ARQUIVOS_BASE = [
  './',
  './index.html',
  './manifest.json',
  './icon.svg',
  './css/style.css',
  './css/responsive.css',
  './js/armazenamento.js',
  './js/tema.js',
  './js/utils.js',
  './js/projetos.js',
  './js/ambiente.js',
  './js/financas.js',
  './js/ajustes.js',
  './js/rede.js',
  './js/mensagens.js',
  './js/admin.js',
  './js/app.js'
];


/* Instala e salva os arquivos essenciais para uso offline */
self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => Promise.allSettled(ARQUIVOS_BASE.map(url => cache.add(url))))
      .then(() => self.skipWaiting())
  );
});

/* Limpa caches antigos ao atualizar versão */
self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

/* Prioriza a rede (pega atualizações do Cloudflare) e usa o cache quando offline */
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/')) return;

  e.respondWith(
    fetch(e.request)
      .then(res => {
        if (res && res.ok) {
          const copia = res.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(e.request, copia));
        }
        return res;
      })
      .catch(() =>
        caches.match(e.request).then(cached => cached || (e.request.mode === 'navigate' ? caches.match('./index.html') : undefined))
      )
  );
});
