import { test, expect } from '@playwright/test';
import { existsSync, readFileSync } from 'node:fs';

// Botón «Compartir» (D92a). Lee también _site: construir antes con Eleventy.
const slugs = JSON.parse(readFileSync('data/inventario.json', 'utf8')).herramientas.map(h => h.slug);
const fichero = slug => existsSync(`_site/${slug}.html`) ? `_site/${slug}.html` : `${slug}.html`;
const ETIQUETA = '<script defer src="/compartir.js"></script>';

// Sirve los ficheros locales como si fueran la web y apunta los eventos. No sale nada a internet.
async function preparar(context, { menu } = {}) {
  const enviados = [];
  await context.addInitScript(menu => {
    Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false });
    window.compartido = [];
    window.copiado = [];
    Object.defineProperty(Navigator.prototype, 'share', {
      configurable: true,
      value: menu === 'sin' ? undefined : async datos => {
        window.compartido.push(datos);
        if (menu) throw new DOMException('', menu);
      },
    });
    Object.defineProperty(Navigator.prototype, 'clipboard', {
      get: () => ({ writeText: async t => { if (window.sinPortapapeles) throw new Error('no'); window.copiado.push(t); } }),
    });
  }, menu);
  await context.route('**/*', r => {
    const u = new URL(r.request().url());
    if (u.hostname.endsWith('goatcounter.com')) {
      if (u.searchParams.has('e')) enviados.push(Object.fromEntries(u.searchParams));
      return r.fulfill({ status: 200, body: '' });
    }
    if (u.hostname !== 'babyfaq.es') return r.abort();
    if (u.pathname.endsWith('.js')) return r.fulfill({ contentType: 'text/javascript', body: readFileSync(u.pathname.slice(1)) });
    if (u.pathname.endsWith('.html')) return r.fulfill({ contentType: 'text/html; charset=utf-8', body: readFileSync(fichero(u.pathname.slice(1, -5))) });
    return r.fulfill({ status: 404, body: '' });
  });
  return enviados;
}
const boton = page => page.getByRole('button', { name: 'Compartir esta herramienta' });

test('las 46 herramientas lo llevan una vez y se publica', () => {
  expect(slugs.length).toBe(46);
  expect(slugs.filter(s => readFileSync(fichero(s), 'utf8').split(ETIQUETA).length !== 2)).toEqual([]);
  expect(readFileSync('.github/workflows/pages.yml', 'utf8')).toContain('compartir.js');
});

test('en el móvil, todas abren el menú solo con su dirección oficial y se cuenta', async ({ page, context }) => {
  test.setTimeout(120000);
  await page.setViewportSize({ width: 360, height: 740 });
  const enviados = await preparar(context);
  for (const slug of slugs) {
    enviados.length = 0;
    // Con datos detrás de «?» y «#»: no deben compartirse
    await page.goto(`https://babyfaq.es/${slug}.html?peso=62#edad=3`);
    await expect(boton(page), slug).toBeVisible();
    await boton(page).click();
    expect(await page.evaluate(() => window.compartido), slug).toEqual([{ url: `https://babyfaq.es/${slug}.html` }]);
    await expect.poll(() => enviados.length, slug).toBe(1);
    expect(enviados[0], slug).toEqual({ p: `compartir-${slug}`, t: `Compartir: ${await page.title()}`, e: 'true' });
  }
});

test('cerrar el menú sin compartir no copia ni cuenta', async ({ page, context }) => {
  const enviados = await preparar(context, { menu: 'AbortError' });
  await page.goto('https://babyfaq.es/calculadora-lactancia.html');
  await boton(page).click();
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => window.copiado)).toEqual([]);
  expect(enviados).toEqual([]);
});

for (const [caso, menu] of [['sin menú de compartir', 'sin'], ['si el menú falla', 'NotAllowedError']]) {
  test(`${caso}, copia el enlace, lo dice y lo cuenta`, async ({ page, context }) => {
    const enviados = await preparar(context, { menu });
    await page.goto('https://babyfaq.es/tomas-leche.html');
    await boton(page).click();
    await expect(page.getByText('Enlace copiado')).toBeVisible();
    expect(await page.evaluate(() => window.copiado)).toEqual(['https://babyfaq.es/tomas-leche.html']);
    await expect.poll(() => enviados.length).toBe(1);
  });
}

test('si tampoco se puede copiar, enseña el enlace', async ({ page, context }) => {
  const enviados = await preparar(context, { menu: 'sin' });
  await page.goto('https://babyfaq.es/fiebre.html');
  await page.evaluate(() => { window.sinPortapapeles = true; });
  await boton(page).click();
  await expect(page.getByLabel('Enlace a esta herramienta')).toHaveValue('https://babyfaq.es/fiebre.html');
  expect(enviados).toEqual([]);
});
