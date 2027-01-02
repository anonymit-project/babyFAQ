// babyFAQ Service Worker
// Con internet: siempre la versión nueva. Sin conexión, o si la red
// tarda más de 5 segundos: la copia guardada (D55f, D56b)

const CACHE_NAME = 'babyfaq-v11';
const NETWORK_TIMEOUT_MS = 5000;

// Páginas y assets a precachear en la instalación
const PRECACHE_URLS = [
  '/',
  '/index.html',
  '/primeros-auxilios.html',
  '/cuando-urgencias.html',
  '/fiebre.html',
  '/reflujo-bebe.html',
  '/crisis-lactancia.html',
  '/alimentacion-embarazo.html',
  '/dosis-fiebre.html',
  '/tomas-leche.html',
  '/registro-tomas.html',
  '/alimentos-edad.html',
  '/percentil.html',
  '/talla-zapato.html',
  '/tallas-ropa.html',
  '/sueno-bebe.html',
  '/checker-productos.html',
  '/calculadora-lactancia.html',
  '/sugerir.html',
  '/vigencia.js',
  '/tema.js',
  '/favicon.svg',
  '/manifest.json',
  '/fonts/letras.css',
  '/fonts/letras-opsz.css',
  '/fonts/dm-sans-latin.woff2',
  '/fonts/fraunces-latin.woff2',
  '/fonts/fraunces-italica-latin.woff2',
  '/fonts/fraunces-opsz-latin.woff2',
  '/fonts/fraunces-italica-opsz-latin.woff2',
];

// ── Install: precachear todo ──────────────────────────────────────
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(
        // 'reload': no reutilizar copias antiguas de la caché del navegador
        PRECACHE_URLS.map(url => new Request(url, { cache: 'reload' }))
      ))
      .then(() => self.skipWaiting())
  );
});

// ── Activate: limpiar caches antiguas ─────────────────────────────
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(cacheNames =>
        Promise.all(
          cacheNames
            .filter(name => name !== CACHE_NAME)
            .map(name => caches.delete(name))
        )
      )
      .then(() => self.clients.claim())
  );
});

// ── Fetch: red primero; sin conexión, copia guardada o index ──────
self.addEventListener('fetch', event => {
  // Solo GET
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);
  const isSameOrigin  = url.origin === self.location.origin;

  // Solo interceptar mismo origen (el contador de visitas va directo a la red)
  if (!isSameOrigin) return;

  event.respondWith(url.pathname.startsWith('/fonts/') ? cacheFirst(event) : networkFirst(event));
});

// Páginas y ficheros de babyfaq.es: la copia guardada solo se usa si la red falla o tarda
async function networkFirst(event) {
  const { request } = event;
  // 'no-cache': preguntar siempre al servidor si hay una versión nueva
  const fromNetwork = fetch(request, { cache: 'no-cache' })
    .then(response => {
      if (response.status === 200) {
        const copy = response.clone();
        event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.put(request, copy)));
      }
      return response;
    })
    .catch(() => null);
  // Aunque se muestre la copia, la versión nueva se guarda cuando llegue
  event.waitUntil(fromNetwork);

  const timeout = new Promise(resolve => setTimeout(resolve, NETWORK_TIMEOUT_MS, null));
  const response = await Promise.race([fromNetwork, timeout]);
  if (response) return response;

  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(request);
  if (cached) return cached;

  // Sin copia guardada: seguir esperando a la red
  const late = await fromNetwork;
  if (late) return late;
  // Fallback offline: devolver index para páginas HTML
  if (request.headers.get('accept')?.includes('text/html')) {
    const index = await cache.match('/index.html');
    if (index) return index;
  }
  return new Response('', { status: 408, statusText: 'Sin conexión' });
}

// Tipos de letra: copia guardada al momento y actualización en background
async function cacheFirst(event) {
  const { request } = event;
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(request);
  const fromNetwork = fetch(request)
    .then(response => {
      if (response.status === 200) cache.put(request, response.clone());
      return response;
    })
    .catch(() => null);
  if (cached) return cached;
  return (await fromNetwork) || new Response('', { status: 408, statusText: 'Sin conexión' });
}
