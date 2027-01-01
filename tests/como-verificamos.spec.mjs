import { test, expect } from '@playwright/test';
import { pathToFileURL } from 'node:url';
import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const url = f => pathToFileURL(path.resolve(f)).href;
const PAGINA = '/como-verificamos.html';
const { herramientas } = JSON.parse(readFileSync('data/inventario.json', 'utf8'));
const salud = herramientas.filter(h => h.nivel_riesgo <= 2);
const revisadas = salud.filter(h => h.ultima_revision);
const generada = f => (existsSync(`_site/${f}`) ? `_site/${f}` : f);

async function open(page, f = '_site/como-verificamos.html') {
  // Bloquea Analytics y fuentes: los tests no deben contar como visitas en GA4.
  await page.route(/googletagmanager\.com|google-analytics\.com|fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await page.goto(url(f), { waitUntil: 'domcontentloaded' });
}

test('cabecera: título, descripción, canonical y un solo h1', async ({ page }) => {
  await open(page);
  await expect(page).toHaveTitle('Cómo verificamos la información · babyFAQ');
  const desc = await page.locator('meta[name="description"]').getAttribute('content');
  expect(desc.length).toBeGreaterThanOrEqual(140);
  expect(desc.length).toBeLessThanOrEqual(155);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `https://babyfaq.es${PAGINA}`);
  await expect(page.locator('h1')).toHaveCount(1);
  const ld = JSON.parse(await page.locator('script[type="application/ld+json"]').textContent());
  expect(ld['@type']).toBe('AboutPage');
});

test('las tres listas suman todas las herramientas y ninguna sin revisar sale como revisada', async ({ page }) => {
  await open(page);
  // evaluateAll no espera: una vez, en GitHub, leyó la lista vacía antes de que la página estuviera montada
  await expect(page.locator('#revisadas a')).toHaveCount(revisadas.length);
  const enlaces = id => page.locator(`#${id} a`).evaluateAll(as => as.map(a => a.getAttribute('href').slice(1)));
  const [si, no, practicas] = [await enlaces('revisadas'), await enlaces('sin-revisar'), await enlaces('practicas')];
  expect(si).toEqual(revisadas.map(h => h.archivo));
  expect(no).toEqual(salud.filter(h => !h.ultima_revision).map(h => h.archivo));
  expect(practicas).toEqual(herramientas.filter(h => h.nivel_riesgo === 3).map(h => h.archivo));
  expect(new Set([...si, ...no, ...practicas]).size).toBe(herramientas.length);
  for (const f of [...si, ...no, ...practicas]) expect(existsSync(generada(f)), f).toBe(true);
});

test('dice los límites: sin revisor médico, IA, citas en PDF y posibles errores', async ({ page }) => {
  await open(page);
  const t = await page.locator('body').innerText();
  for (const s of ['no tiene revisor médico', 'inteligencia artificial', 'Puede haber errores', 'no las ha repasado a mano', 'no sustituye', '112']) expect(t).toContain(s);
  const lower = t.toLowerCase();
  for (const s of ['es seguro', 'no pasa nada', 'garantizado', 'sin riesgo', 'avalado']) expect(lower).not.toContain(s);
});

test('se llega desde la portada y desde las revisadas, con la misma fecha; no desde las demás', async ({ page }) => {
  await open(page, 'index.html');
  await expect(page.locator('footer a[href="como-verificamos.html"]')).toHaveCount(1);
  await open(page);
  const fechas = await page.locator('#revisadas li').evaluateAll(ls => ls.map(l => [l.querySelector('a').getAttribute('href').slice(1), l.querySelector('span').textContent]));
  for (const [f, fecha] of fechas) {
    const html = readFileSync(generada(f), 'utf8');
    expect(html, f).toContain(`href="${PAGINA}"`);
    expect(html, f).toContain(fecha);
  }
  for (const h of herramientas.filter(h => !revisadas.includes(h))) {
    expect(readFileSync(generada(h.archivo), 'utf8'), h.slug).not.toContain(`href="${PAGINA}"`);
  }
});

test('en un móvil de 320 px no se desborda', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await open(page);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});
