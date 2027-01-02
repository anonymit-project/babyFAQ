import { test, expect } from '@playwright/test';
import { createServer } from 'node:http';
import { existsSync, readFileSync } from 'node:fs';

// Un service worker no funciona con file://: se usa un servidor local con páginas de prueba
// (sin Analytics ni fuentes) y el sw.js real. «Sin conexión» = servidor apagado.
const SW = readFileSync('sw.js', 'utf8');
const PRECACHE = [...SW.match(/PRECACHE_URLS = \[([\s\S]*?)\]/)[1].matchAll(/'([^']+)'/g)].map(m => m[1]);

let server, base, version, delay;

function start(port = 0) {
  server = createServer((req, res) => {
    // Misma caducidad que GitHub Pages: 10 minutos
    res.setHeader('Cache-Control', 'max-age=600');
    if (req.url === '/sw.js') {
      res.setHeader('Content-Type', 'text/javascript');
      return res.end(SW);
    }
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    const html = `<!DOCTYPE html><p>${req.url} v${version}</p>`;
    setTimeout(() => res.end(html), delay);
  });
  return new Promise(ok => server.listen(port, '127.0.0.1', () => {
    base = `http://127.0.0.1:${server.address().port}`;
    ok();
  }));
}

function stop() {
  return new Promise(ok => { server.close(ok); server.closeAllConnections(); });
}

// Abre una página, registra sw.js y espera a que controle la web.
async function install(page) {
  await page.goto(`${base}/dosis-fiebre.html`);
  await page.evaluate(async () => {
    const controla = new Promise(ok => navigator.serviceWorker.addEventListener('controllerchange', ok, { once: true }));
    await navigator.serviceWorker.register('/sw.js');
    await controla;
  });
}

const texto = page => page.locator('p').textContent();

test.beforeEach(async () => { version = 1; delay = 0; await start(); });
test.afterEach(async () => { if (server.listening) await stop(); });

test('con internet se carga la versión nueva a la primera', async ({ page }) => {
  await install(page);
  await page.goto(`${base}/fiebre.html`);
  expect(await texto(page)).toBe('/fiebre.html v1');
  version = 2;
  // fiebre: visitada hace un momento; primeros-auxilios: guardada al instalar, sin visitar
  for (const url of ['/fiebre.html', '/primeros-auxilios.html']) {
    await page.goto(base + url);
    expect(await texto(page)).toBe(`${url} v2`);
  }
});

test('sin conexión se abre la última copia guardada, y al volver la red, la nueva', async ({ page }) => {
  await install(page);
  version = 2;
  await page.goto(`${base}/vacunas.html`);
  await expect.poll(() => page.evaluate(async () => (await caches.match('/vacunas.html'))?.status)).toBe(200);
  const { port } = server.address();
  await stop();
  await page.goto(`${base}/vacunas.html`);
  expect(await texto(page)).toBe('/vacunas.html v2');
  version = 3;
  await start(port);
  await page.goto(`${base}/vacunas.html`);
  expect(await texto(page)).toBe('/vacunas.html v3');
});

test('sin conexión se abren las páginas de emergencia sin haberlas visitado, y el resto lleva a la portada', async ({ page }) => {
  await install(page);
  await stop();
  for (const url of ['/primeros-auxilios.html', '/cuando-urgencias.html', '/fiebre.html', '/dosis-fiebre.html']) {
    await page.goto(base + url);
    expect(await texto(page)).toBe(`${url} v1`);
  }
  await page.goto(`${base}/patadas.html`);
  expect(await texto(page)).toBe('/index.html v1');
});

test('con la red muy lenta se abre la copia a los 5 segundos y se guarda la nueva para después', async ({ page }) => {
  await install(page);
  version = 2;
  delay = 7000;
  await page.goto(`${base}/fiebre.html`);
  expect(await texto(page)).toBe('/fiebre.html v1');
  await expect.poll(() => page.evaluate(async () => (await caches.match('/fiebre.html')).text()), { timeout: 10000 })
    .toContain('/fiebre.html v2');
  // Sin copia guardada no hay nada que enseñar: se espera a la red
  await page.goto(`${base}/patadas.html`);
  expect(await texto(page)).toBe('/patadas.html v2');
});

test('al activarse borra las copias de versiones anteriores', async ({ page }) => {
  await page.goto(`${base}/dosis-fiebre.html`);
  await page.evaluate(async () => (await caches.open('babyfaq-v2')).put('/fiebre.html', new Response('antigua')));
  await install(page);
  expect(await page.evaluate(() => caches.keys())).toEqual(['babyfaq-v10']);
});

test('todas las páginas de la lista existen (si falta una, el navegador no instala la versión nueva)', () => {
  expect(PRECACHE.length).toBeGreaterThan(10);
  const faltan = PRECACHE.filter(u => u !== '/' && !existsSync(`_site${u}`) && !existsSync(`.${u}`));
  expect(faltan).toEqual([]);
});
