import { test, expect } from '@playwright/test';
import { existsSync, readFileSync, readdirSync } from 'node:fs';

// Contador de visitas sin cookies (D91a). Lee también _site: construir antes con Eleventy.
const paginas = [
  ...readdirSync('.').filter(f => f.endsWith('.html') && !existsSync(`_site/${f}`)),
  ...readdirSync('_site').filter(f => f.endsWith('.html')).map(f => `_site/${f}`),
];
const fichero = ruta => {
  const f = ruta === '/' ? 'index.html' : ruta.slice(1).replace(/(\.html)?$/, '.html');
  return existsSync(`_site/${f}`) ? `_site/${f}` : f;
};

// Sirve los ficheros locales como si fueran la web y apunta lo que se intenta enviar. No sale nada a internet.
async function preparar(context, { robot = false } = {}) {
  const enviados = [], ajenos = [];
  if (!robot) await context.addInitScript(() => Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false }));
  await context.route('**/*', r => {
    const u = new URL(r.request().url());
    if (u.hostname.endsWith('goatcounter.com')) {
      enviados.push(u);
      return r.fulfill({ status: 200, contentType: 'image/gif', body: '' });
    }
    if (u.hostname === 'buscador.example') return r.fulfill({ contentType: 'text/html', body: '<a href="https://babyfaq.es/patadas.html?fbclid=abc">ir</a>', headers: { 'referrer-policy': 'unsafe-url' } });
    if (!/^(babyfaq\.es|copia\.example)$/.test(u.hostname)) {
      ajenos.push(u.hostname);
      return r.abort();
    }
    if (u.pathname === '/contador.js') return r.fulfill({ contentType: 'text/javascript', body: readFileSync('contador.js') });
    if (u.pathname === '/' || /^\/[\w-]+(\.html)?$/.test(u.pathname)) return r.fulfill({ contentType: 'text/html; charset=utf-8', body: readFileSync(fichero(u.pathname)) });
    return r.fulfill({ status: 404, body: '' });
  });
  return { enviados, ajenos };
}

test('todas las páginas llevan el contador una vez y ninguna Google Analytics', () => {
  expect(paginas.length).toBeGreaterThan(40);
  const fallan = paginas.filter(p => {
    const html = readFileSync(p, 'utf8');
    return html.split('<script defer src="/contador.js"></script>').length !== 2 || /googletagmanager|google-analytics|gtag|dataLayer/.test(html);
  });
  expect(fallan).toEqual([]);
  expect(readFileSync('.github/workflows/pages.yml', 'utf8')).toContain('contador.js');
});

test('al abrir cada página se envía una visita y no se guarda nada en el navegador', async ({ page, context }) => {
  test.setTimeout(120000);
  const { enviados, ajenos } = await preparar(context);
  const errores = [];
  page.on('pageerror', e => errores.push(e.message));
  for (const p of paginas) {
    const f = p.replace('_site/', '');
    enviados.length = 0;
    await page.goto(`https://babyfaq.es/${f}`);
    await expect.poll(() => enviados.length, f).toBe(1);
    expect(Object.fromEntries(enviados[0].searchParams), f).toEqual({ p: f === 'index.html' ? '/' : `/${f}`, t: await page.title() });
    expect(await page.evaluate(() => document.cookie), f).toBe('');
  }
  expect(await context.cookies()).toEqual([]);
  expect(errores).toEqual([]);
  expect(ajenos.filter(h => !/^fonts\.(googleapis|gstatic)\.com$/.test(h))).toEqual([]);
});

test('el contador no usa cookies ni el almacenamiento del navegador', () => {
  const codigo = readFileSync('contador.js', 'utf8').replace(/\/\/.*$/gm, '');
  expect(codigo).not.toMatch(/cookie|localStorage|sessionStorage|indexedDB|caches/);
});

test('apunta de qué web se viene, sin lo que va detrás de «?»; entre páginas propias, no', async ({ page, context }) => {
  const { enviados } = await preparar(context);
  await page.goto('https://buscador.example/resultados?q=privado');
  await page.click('a');
  await expect.poll(() => enviados.length).toBe(1);
  expect(enviados[0].searchParams.get('p')).toBe('/patadas.html');
  expect(enviados[0].searchParams.get('r')).toBe('https://buscador.example/resultados');
  await page.evaluate(() => { location.href = '/tomas-leche'; });
  await expect.poll(() => enviados.length).toBe(2);
  expect(enviados[1].searchParams.get('p')).toBe('/tomas-leche.html');
  expect(enviados[1].searchParams.has('r')).toBe(false);
});

test('no cuenta copias de la web en otra dirección', async ({ page, context }) => {
  const { enviados } = await preparar(context);
  await page.goto('https://copia.example/patadas.html');
  await page.waitForTimeout(300);
  expect(enviados).toEqual([]);
});

test('no cuenta navegadores automáticos', async ({ page, context }) => {
  const { enviados } = await preparar(context, { robot: true });
  await page.goto('https://babyfaq.es/patadas.html');
  await page.waitForTimeout(300);
  expect(enviados).toEqual([]);
});
