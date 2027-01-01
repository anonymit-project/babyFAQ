import { test, expect } from '@playwright/test';
import { pathToFileURL } from 'node:url';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import path from 'node:path';

// Página de privacidad (D93a). Lee _site: construir antes con Eleventy.
const url = f => pathToFileURL(path.resolve(f)).href;

async function open(page, f = '_site/privacidad.html') {
  await page.route(/^https?:/, r => r.abort());
  await page.goto(url(f), { waitUntil: 'domcontentloaded' });
}

test('título, descripción, canonical, contacto y derechos', async ({ page }) => {
  await open(page);
  await expect(page).toHaveTitle('Privacidad · babyFAQ');
  const desc = await page.locator('meta[name="description"]').getAttribute('content');
  expect(desc.length).toBeGreaterThanOrEqual(140);
  expect(desc.length).toBeLessThanOrEqual(155);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://babyfaq.es/privacidad.html');
  await expect(page.locator('h1')).toHaveCount(1);
  const t = await page.locator('body').innerText();
  for (const s of ['babyfaq.es@gmail.com', 'GoatCounter', 'GitHub', 'Google', 'Formspree', 'Agencia Española de Protección de Datos']) expect(t).toContain(s);
});

test('si una página nueva guarda datos en el móvil, hay que contarlo aquí', () => {
  const conGuardado = [
    ...readdirSync('.').filter(f => f.endsWith('.html')),
    ...readdirSync('src/herramientas').filter(f => f.endsWith('.njk')).map(f => `src/herramientas/${f}`),
  ].filter(f => readFileSync(f, 'utf8').includes('localStorage'))
    .map(f => path.basename(f).replace(/\.(html|njk)$/, ''));
  expect(conGuardado.sort()).toEqual(['bolsa-hospital', 'contracciones', 'patadas', 'registro-tomas']);
  const html = readFileSync('_site/privacidad.html', 'utf8');
  for (const s of conGuardado) expect(html, s).toContain(`href="/${s}.html"`);
  // tema.js guarda el modo claro u oscuro en todas las páginas
  expect(html).toContain('botón de sol y luna');
});

test('se llega desde la portada, sugerir y las herramientas', async ({ page }) => {
  for (const f of ['index.html', 'sugerir.html']) {
    await open(page, f);
    await expect(page.locator('a[href="privacidad.html"]'), f).toHaveCount(1);
  }
  expect(readFileSync('compartir.js', 'utf8')).toContain('href="/privacidad.html"');
  expect(existsSync('_site/privacidad.html')).toBe(true);
  expect(readFileSync('sitemap.xml', 'utf8')).toContain('<loc>https://babyfaq.es/privacidad.html</loc>');
});

test('en un móvil de 320 px no se desborda', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await open(page);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});
