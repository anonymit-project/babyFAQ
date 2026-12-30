import { test, expect } from '@playwright/test';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

async function open(page) {
  // Bloquea Analytics y fuentes: los tests no deben contar como visitas en GA4.
  await page.route(/googletagmanager\.com|google-analytics\.com|fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await page.goto(pathToFileURL(path.resolve('sueno-bebe.html')).href, { waitUntil: 'domcontentloaded' });
}
async function irACero(page) {
  for (let i = 0; i < 5; i++) await page.locator('#age-minus').click();
  await expect(page.locator('#age-val')).toHaveText('0');
}
const horas = m => (m <= 3 ? '14–17 h' : m <= 11 ? '12–16 h' : '11–14 h'); // OMS
const siestas = m => (m <= 5 ? 'Sin número fijo' : m <= 8 ? '2–3' : m <= 11 ? '2' : m <= 17 ? '1–2' : '1'); // AEPap y Ministerio

test('cada mes de 0 a 24: horas de la OMS, siestas y aviso de sueño seguro hasta el año', async ({ page }) => {
  await open(page);
  await irACero(page);
  for (let m = 0; m <= 24; m++) {
    await expect(page.locator('#age-val')).toHaveText(String(m));
    await expect(page.locator('#r-total'), `${m} meses`).toHaveText(horas(m));
    await expect(page.locator('#r-naps'), `${m} meses`).toHaveText(siestas(m));
    await expect(page.locator('#r-night')).not.toHaveText('—');
    await expect(page.locator('#sueno-seguro')).toContainText(m < 12 ? 'Siempre boca arriba' : 'hace pausas al respirar');
    await page.locator('#age-plus').click();
  }
  await expect(page.locator('#age-val')).toHaveText('24');
});

test('la tabla coincide con el selector', async ({ page }) => {
  await open(page);
  const filas = await page.locator('.seo-table tbody tr').evaluateAll(trs => trs.map(tr => [...tr.cells].map(c => c.textContent)));
  const vistos = [];
  for (const [edad, h, s] of filas) {
    const [a, b] = edad.match(/\d+/g).map(Number);
    for (let m = a; m <= b; m++) {
      expect([h, s], `${m} meses`).toEqual([horas(m), siestas(m)]);
      vistos.push(m);
    }
  }
  expect(vistos).toEqual([...Array(25).keys()]);
});

test('sueño seguro y cuándo consultar', async ({ page }) => {
  await open(page);
  const t = page.locator('.seo-section');
  for (const x of ['boca arriba cada vez que duerma', 'hasta que cumpla 1 año', 'pero no en su cama', 'hace pausas al respirar', 'llama al 112']) await expect(t).toContainText(x);
});

test('no vuelven los datos sin fuente', async ({ page }) => {
  await open(page);
  const html = await page.content();
  for (const t of ['cortisol', 'sobrecansancio', 'NSF', 'National Sleep Foundation', '45–60 min', '19:00', '20:30', 'arquitectura del sueño', '2–6 semanas', 'guia_trastornos_sueno', 'schedule-bar']) expect(html, t).not.toContain(t);
});

test('no desborda a 360 px en ninguna edad', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await open(page);
  await irACero(page);
  for (let m = 0; m <= 24; m++) {
    expect(await page.evaluate(() => document.documentElement.scrollWidth), `${m} meses`).toBeLessThanOrEqual(360);
    expect(await page.locator('.result-block').evaluateAll(b => b.every(x => x.scrollWidth <= x.clientWidth)), `${m} meses`).toBe(true);
    await page.locator('#age-plus').click();
  }
});
