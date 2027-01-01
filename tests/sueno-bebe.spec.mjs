import { test, expect } from '@playwright/test';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

async function open(page) {
  // Bloquea Analytics y fuentes: los tests no deben contar como visitas en GA4.
  await page.route(/googletagmanager\.com|google-analytics\.com|fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await page.goto(pathToFileURL(path.resolve('_site/sueno-bebe.html')).href, { waitUntil: 'domcontentloaded' });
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
  const filas = await page.locator('.seo-table tbody tr').evaluateAll(trs => trs.map(tr => [...tr.cells].slice(0, 3).map(c => c.textContent)));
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
  for (const t of ['cortisol', 'sobrecansancio', 'NSF', 'National Sleep Foundation', 'arquitectura del sueño', '2–6 semanas', 'guia_trastornos_sueno']) expect(html, t).not.toContain(t);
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

test('ventana de sueño y hora de acostarse: rotuladas como no oficiales y con los valores esperados', async ({ page }) => {
  await open(page);
  await expect(page.locator('.orientacion .no-oficial')).toHaveText('Orientación de babyFAQ, no oficial');
  await expect(page.locator('.orientacion #r-window')).toHaveCount(1);
  await expect(page.locator('.orientacion #r-bedtime')).toHaveCount(1);
  const esperado = { 0: '45–60 min', 1: '45–60 min', 2: '1–1,5 h', 3: '1,5–2 h', 4: '1,5–2 h', 5: '2 h', 6: '2–2,5 h', 7: '2,5–3 h', 8: '3 h', 9: '3 h', 10: '3–3,5 h', 11: '3,5 h', 12: '3,5–4 h', 13: '4 h', 14: '4–5 h', 17: '5 h', 18: '5–6 h', 23: '5–6 h', 24: '6 h' };
  await irACero(page);
  for (let m = 0; m <= 24; m++) {
    if (esperado[m]) await expect(page.locator('#r-window'), `${m} meses`).toHaveText(esperado[m]);
    await expect(page.locator('#r-bedtime')).toHaveText(/^\d\d:\d\d–\d\d:\d\d$/);
    await page.locator('#age-plus').click();
  }
});

test('día de ejemplo: desde los 6 meses, llena 24 h y cuadra con la ventana, las siestas y las horas de la OMS', async ({ page }) => {
  await open(page);
  await irACero(page);
  for (let m = 0; m <= 24; m++) {
    await expect(page.locator('#schedule-wrap'), `${m} meses`).toBeVisible({ visible: m >= 6 });
    await expect(page.locator('#schedule-none')).toBeVisible({ visible: m < 6 });
    if (m >= 6) {
      const t = await page.locator('.bar-segment').evaluateAll(s => s.map(x => ({ tipo: x.classList[1], ini: parseFloat(x.style.left) * 0.24, dur: parseFloat(x.style.width) * 0.24 })));
      let fin = 0;
      for (const s of t) { expect(s.ini, `${m} meses, hueco`).toBeCloseTo(fin, 2); fin = s.ini + s.dur; }
      expect(fin).toBeCloseTo(24, 2);
      const suma = k => t.filter(s => s.tipo === k).reduce((a, s) => a + s.dur, 0);
      const [min, max] = horas(m).match(/\d+/g).map(Number);
      const total = suma('night') + suma('nap');
      expect(total, `${m} meses, horas`).toBeGreaterThanOrEqual(min);
      expect(total, `${m} meses, horas`).toBeLessThanOrEqual(max);
      const n = t.filter(s => s.tipo === 'nap').length, rango = siestas(m).split('–').map(Number);
      expect(n >= rango[0] && n <= rango[rango.length - 1], `${m} meses, ${n} siestas`).toBe(true);
      // Hasta media hora de margen: la ventana es aproximada.
      const [a, b] = await page.evaluate(x => tramo(VENTANAS, x).horas, m);
      for (const s of t.filter(s => s.tipo === 'awake')) expect(s.dur >= a - 0.5 && s.dur <= b + 0.5, `${m} meses: ${s.dur} h despierto`).toBe(true);
    }
    await page.locator('#age-plus').click();
  }
});
