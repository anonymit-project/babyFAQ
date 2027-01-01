import { test, expect } from '@playwright/test';
import { pathToFileURL } from 'node:url';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const URL_PAGE = pathToFileURL(path.resolve('_site/silla-coche.html')).href;

async function open(page) {
  // Bloquea Analytics y fuentes: los tests no deben contar como visitas en GA4.
  await page.route(/googletagmanager\.com|google-analytics\.com|fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await page.goto(URL_PAGE, { waitUntil: 'domcontentloaded' });
}
const ver = (page, m, v) => page.evaluate(([m, v]) => {
  if (m === 'talla') tallaVal = v; else if (m === 'peso') pesoVal = v; else edadVal = v;
  setMode(m);
  return {
    titulo: document.querySelector('.silla-name').textContent,
    ley: document.querySelector('.silla-range').textContent,
    tipos: [...document.querySelectorAll('.opcion-n')].map(e => e.textContent),
    texto: document.getElementById('silla-result').innerText,
  };
}, [m, v]);
const PB = 'Portabebés', ATRAS = 'Silla con arnés, mirando hacia atrás', DEL = 'Silla con arnés, mirando hacia delante', EL = 'Elevador con respaldo', CI = 'Cinturón del coche';

test('por talla: cortes de 76, 87, 100, 135 y 150 cm (R129, artículo 117 y DGT)', async ({ page }) => {
  await open(page);
  const casos = [
    [45, 'Silla mirando hacia atrás', [PB, ATRAS]],
    [75, 'Silla mirando hacia atrás', [PB, ATRAS]],
    [76, 'Silla con arnés, mejor hacia atrás', [PB, ATRAS, DEL]],
    [87, 'Silla con arnés, mejor hacia atrás', [PB, ATRAS, DEL]],
    [88, 'Silla con arnés, mejor hacia atrás', [ATRAS, DEL]],
    [99, 'Silla con arnés, mejor hacia atrás', [ATRAS, DEL]],
    [100, 'Silla con arnés o elevador con respaldo', [ATRAS, DEL, EL]],
    [135, 'Silla con arnés o elevador con respaldo', [ATRAS, DEL, EL]],
    [136, 'Elevador, aún recomendable', [EL, CI]],
    [150, 'Elevador, aún recomendable', [EL, CI]],
    [151, 'Cinturón del coche', [CI]],
  ];
  for (const [cm, titulo, tipos] of casos) {
    const r = await ver(page, 'talla', cm);
    expect(r.titulo, `${cm} cm`).toBe(titulo);
    expect(r.tipos, `${cm} cm`).toEqual(tipos);
  }
});

test('obligatoria hasta 135 cm incluidos, nunca por edad', async ({ page }) => {
  await open(page);
  for (let cm = 45; cm <= 160; cm++) {
    const { ley } = await ver(page, 'talla', cm);
    expect(ley.startsWith('Silla obligatoria'), `${cm} cm`).toBe(cm <= 135);
  }
  expect(await page.locator('body').innerText()).not.toMatch(/12 años/);
});

test('por peso: grupos R44 de la DGT, con los solapes', async ({ page }) => {
  await open(page);
  const nums = async kg => (await ver(page, 'peso', kg)).tipos.map(t => t.split(' · ')[0]);
  expect(await nums(8)).toEqual(['Grupo 0', 'Grupo 0+']);
  expect(await nums(9)).toEqual(['Grupo 0', 'Grupo 0+', 'Grupo I']);
  expect(await nums(10)).toEqual(['Grupo 0', 'Grupo 0+', 'Grupo I']);
  expect(await nums(13)).toEqual(['Grupo 0+', 'Grupo I']);
  expect(await nums(14)).toEqual(['Grupo I']);
  expect(await nums(15)).toEqual(['Grupo I', 'Grupos II y III']);
  expect(await nums(18)).toEqual(['Grupo I', 'Grupos II y III']);
  expect(await nums(19)).toEqual(['Grupos II y III']);
  expect(await nums(36)).toEqual(['Grupos II y III']);
});

test('por edad: hasta los 15 meses nunca ofrece ir hacia delante y siempre avisa de que es una estimación', async ({ page }) => {
  await open(page);
  for (let m = 0; m <= 60; m++) {
    const r = await ver(page, 'edad', m);
    expect(r.texto).toContain('Estimación de babyFAQ');
    expect(r.texto).toContain('mide a tu hijo antes de decidir');
    if (m <= 15) {
      expect(r.tipos, `${m} meses`).not.toContain(DEL);
      expect(r.titulo, `${m} meses`).toBe('Silla mirando hacia atrás');
    }
  }
  expect((await ver(page, 'edad', 16)).tipos).toContain(DEL);
});

test('la estimación por edad sale de las tablas de talla de la OMS de percentil (P3–P97)', async ({ page }) => {
  await open(page);
  const src = readFileSync('src/herramientas/percentil.njk', 'utf8');
  const filas = k => JSON.parse(src.match(new RegExp(`${k}: (\\[\\[.*?\\]\\])`, 's'))[1]);
  const b = filas('HAB'), g = filas('HAG'), z = 1.880794;
  const esperado = b.map((r, i) => [
    Math.min(...[r, g[i]].map(x => Math.floor(x[2] * (1 - z * x[3])))),
    Math.max(...[r, g[i]].map(x => Math.ceil(x[2] * (1 + z * x[3])))),
  ]);
  expect(esperado).toHaveLength(61);
  expect(await page.evaluate(() => TALLA_OMS)).toEqual(esperado);
});

test('botones: cambian de modo, suman y respetan los topes', async ({ page }) => {
  await open(page);
  await expect(page.locator('#talla-v')).toHaveText('68');
  await page.locator('#talla-p').click();
  await expect(page.locator('.silla-group')).toHaveText('69 cm');
  await page.locator('#btn-edad').click();
  await expect(page.locator('#sel-edad')).toBeVisible();
  await expect(page.locator('#sel-talla')).toBeHidden();
  await expect(page.locator('#btn-edad')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.silla-group')).toHaveText('6 meses');
  await page.evaluate(() => { edadVal = 60; });
  await page.locator('#edad-p').click();
  await expect(page.locator('.silla-group')).toHaveText('5 años');
});

test('no vuelven los datos retirados por falta de fuente', async ({ page }) => {
  await open(page);
  const t = await page.locator('body').innerText();
  for (const x of [/70\s?%/, /dos dedos/i, /microfracturas/i, /esternón/i, /más vendida/i, /Isofix obligatorio/i]) expect(t).not.toMatch(x);
  await expect(page.locator('.fuentes-card a[href="https://www.race.es"], .fuentes-card a[href="https://www.adac.de"], .fuentes-card a[href="https://www.dgt.es"]')).toHaveCount(0);
});

test('sin desbordar en móvil de 360 px', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await open(page);
  for (const m of ['talla', 'peso', 'edad']) {
    await page.evaluate(x => setMode(x), m);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  }
});
