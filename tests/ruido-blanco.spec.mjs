import { test, expect } from '@playwright/test';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

const url = f => pathToFileURL(path.resolve(f)).href;
const FUENTES = [
  'https://publications.aap.org/pediatrics/article/152/5/e2023063752/194468/Preventing-Excessive-Noise-Exposure-in-Infants',
  'https://www.aap.org/en/patient-care/environmental-health/promoting-healthy-environments-for-children/noise/',
];
// Ninguna cifra de volumen, distancia o duración (D50c)
const CIFRAS = /\d+\s*(?:[-–]\s*\d+\s*)?(?:dBA?\b|decibel|cm\b|m\b|metros?\b|pies\b|horas?\b|h\b|min(?:utos)?\b)/i;

async function open(page, f = '_site/ruido-blanco.html') {
  // Bloquea Analytics y fuentes: los tests no deben contar como visitas en GA4.
  await page.route(/googletagmanager\.com|google-analytics\.com|fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await page.goto(url(f), { waitUntil: 'domcontentloaded' });
}
const elegir = async (page, ids) => {
  for (const [p, i] of Object.entries(ids)) await page.locator(`.opcion[data-p="${p}"][data-i="${i}"]`).click();
};

test('sin respuestas: estado vacío; a medias: dice cuántas faltan', async ({ page }) => {
  await open(page);
  await expect(page.locator('#res-titulo')).toHaveText('Empieza por la primera pregunta');
  await expect(page.locator('.res-item')).toHaveCount(0);
  await expect(page.locator('#reiniciar')).toBeHidden();
  await elegir(page, { lugar: 0 });
  await expect(page.locator('#res-titulo')).toHaveText('Te faltan 2 preguntas');
  await elegir(page, { volumen: 2 });
  await expect(page.locator('#res-titulo')).toHaveText('Te falta 1 pregunta');
});

test('las 27 combinaciones: solo la última opción de cada pregunta coincide con la AAP', async ({ page }) => {
  await open(page);
  for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) for (let c = 0; c < 3; c++) {
    await elegir(page, { lugar: a, volumen: b, tiempo: c });
    const n = [a, b, c].filter(x => x !== 2).length;
    await expect(page.locator('.res-item.ajustar')).toHaveCount(n);
    await expect(page.locator('.res-item.coincide')).toHaveCount(3 - n);
    await expect(page.locator('#res-titulo')).toHaveText(
      n === 0 ? 'Tus respuestas coinciden con las 3 pautas de la AAP' : n === 1 ? 'Puedes ajustar 1 cosa' : `Puedes ajustar ${n} cosas`);
  }
});

test('cada ajuste da la pauta de la AAP y se puede cambiar o borrar la respuesta', async ({ page }) => {
  await open(page);
  await elegir(page, { lugar: 0, volumen: 0, tiempo: 0 });
  const t = await page.locator('#res-lista').innerText();
  expect(t).toContain('lo más lejos posible del bebé');
  expect(t).toContain('el volumen más bajo posible');
  expect(t).toContain('limitar el tiempo de uso');
  await elegir(page, { lugar: 2 });
  await expect(page.locator('.opcion[data-p="lugar"][aria-pressed="true"]')).toHaveCount(1);
  await expect(page.locator('.res-item.ajustar')).toHaveCount(2);
  await page.locator('#reiniciar').click();
  await expect(page.locator('.opcion[aria-pressed="true"]')).toHaveCount(0);
  await expect(page.locator('#res-titulo')).toHaveText('Empieza por la primera pregunta');
});

test('sin cifras de volumen, distancia o tiempo, ni promesas de seguridad', async ({ page }) => {
  await open(page);
  const datos = await page.evaluate(() => JSON.stringify(PREGUNTAS));
  const todo = `${await page.locator('body').innerText()} ${datos} ${await page.locator('meta[name="description"]').getAttribute('content')}`;
  expect(todo).not.toMatch(CIFRAS);
  expect(todo).not.toMatch(/es segur[oa]|sin riesgo|garantiza|no pasa nada/i);
});

test('página: 2 fuentes, revisión, disclaimer, aria-label, FAQ idéntica al JSON-LD y sin desbordar en móvil', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await open(page);
  for (const f of FUENTES) await expect(page.locator(`a[href="${f}"]`)).toHaveCount(1);
  const body = (await page.locator('body').innerText()).replace(/\s+/g, ' ');
  expect(body).toContain('Última revisión: 28 de diciembre de 2026');
  expect(body).toContain('No sustituye');
  expect(body).toContain('fuente estadounidense, no normativa española');
  await expect(page.locator('button:not([aria-label])')).toHaveCount(0);
  const faq = await page.evaluate(() => [...document.querySelectorAll('script[type="application/ld+json"]')]
    .map(s => JSON.parse(s.textContent)).find(x => x['@type'] === 'FAQPage').mainEntity.map(q => [q.name, q.acceptedAnswer.text]));
  expect(faq).toHaveLength(5);
  for (const [q, a] of faq) { expect(body).toContain(q); expect(body).toContain(a); }
  await elegir(page, { lugar: 0, volumen: 0, tiempo: 0 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('las otras páginas no contradicen a la AAP sobre el ruido blanco (D57b)', async ({ page }) => {
  for (const [f, re] of [
    ['_site/llanto-bebe.html', /«shhh» fuerte|Ruido blanco intenso/],
    ['_site/colicos-bebe.html', /50 cm del bebé|secador/],
    ['_site/regresiones-sueno.html', /40–50 dB/],
  ]) {
    await open(page, f);
    const html = await page.content();
    expect(html, f).not.toMatch(re);
    expect(html, f).toContain('más bajo posible');
  }
});
