import { test, expect } from '@playwright/test';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

async function open(page, fichero = '_site/hora-acostarse.html') {
  // Bloquea Analytics y fuentes: los tests no deben contar como visitas en GA4.
  await page.route(/googletagmanager\.com|google-analytics\.com|fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await page.goto(pathToFileURL(path.resolve(fichero)).href, { waitUntil: 'domcontentloaded' });
}
const edad = (page, label) => page.locator('.age-pill', { hasText: new RegExp(`^${label}$`) }).click();
async function despertar(page, h) {
  for (let i = 0; i < 70 && (await page.locator('#time-val').textContent()) !== h; i++) {
    const [a, b] = [await page.locator('#time-val').textContent(), h].map(t => { const [x, y] = t.split(':').map(Number); return x * 60 + y; });
    await page.locator(a < b ? '#time-plus' : '#time-minus').click();
  }
  await expect(page.locator('#time-val')).toHaveText(h);
}
const ETIQUETAS = ['0–1 m', '2–3 m', '4–5 m', '6–8 m', '9–11 m', '12–14 m', '15–17 m', '18–23 m', '2 años', '3–5 años'];

test('mismas ventanas, siestas, horas y noche que sueno-bebe en cada mes de 0 a 24', async ({ page }) => {
  await open(page, '_site/sueno-bebe.html');
  const sueno = await page.evaluate(() => [...Array(25).keys()].map(m => {
    const v = tramo(VENTANAS, m);
    return { m, horas: v.horas, cama: v.cama, dia: v.dia, oms: tramo(HORAS, m).rango, naps: tramo(ETAPAS, m).naps };
  }));
  await open(page);
  const grupos = await page.evaluate(() => AGE_GROUPS);
  expect(grupos.map(g => g.label)).toEqual(ETIQUETAS);
  let mes = 0;
  for (const g of grupos) { expect(g.desde, g.label).toBe(mes); mes = g.hasta + 1; } // sin huecos ni solapes
  for (const g of grupos.filter(g => g.desde <= 24)) {
    const s = sueno.filter(x => x.m >= g.desde && x.m <= g.hasta);
    expect(g.horas, g.label).toEqual([Math.min(...s.map(x => x.horas[0])), Math.max(...s.map(x => x.horas[1]))]);
    for (const x of s) {
      expect([g.oms, g.naps], `${x.m} meses`).toEqual([x.oms, x.naps]);
      expect(!!g.dia, `${x.m} meses`).toBe(!!x.dia);
      if (x.dia) expect(g.noche, `${x.m} meses`).toBe(x.dia.noche);
      else { // sin día de ejemplo: a las 7:00, la hora cae dentro de la de sueno-bebe
        const [a, b] = x.cama.split('–').map(t => { const [h, m] = t.split(':').map(Number); return h + m / 60; });
        expect(31 - g.noche >= a && 31 - g.noche <= b, `${x.m} meses`).toBe(true);
      }
    }
    if (g.dia) expect(s.map(x => `${x.dia.siestas}×${x.dia.siesta}`), g.label).toContain(`${g.dia.siestas}×${g.dia.siesta}`);
  }
});

test('hora de acostarse con valores esperados', async ({ page }) => {
  await open(page);
  const a7 = { '0–1 m': '22:00', '2–3 m': '21:00', '4–5 m': '20:00', '6–8 m': '20:00', '9–11 m': '20:00', '12–14 m': '20:00', '15–17 m': '19:30', '18–23 m': '19:30', '2 años': '19:30', '3–5 años': '20:00' };
  for (const e of ETIQUETAS) { await edad(page, e); await expect(page.locator('#bh-time'), e).toHaveText(a7[e]); }
  await edad(page, '9–11 m');
  await expect(page.locator('#bh-range')).toHaveText('Entre 19:30 y 20:30');
  await expect(page.locator('.nap-time')).toHaveText(['10:20', '15:10']);
  await expect(page.locator('#nap-total')).toHaveText('Noche y siestas suman 14 h. La OMS indica 12–16 h al día.');
});

test('el horario cuadra con la ventana, las 24 h y las horas de la OMS', async ({ page }) => {
  await open(page);
  for (const h of ['5:00', '7:35', '10:00']) {
    await despertar(page, h);
    for (const e of ETIQUETAS.slice(3)) {
      await edad(page, e);
      const g = await page.evaluate(() => AGE_GROUPS.find(a => a.id === selectedAge));
      const t = await page.locator('.bar-seg').evaluateAll(s => s.map(x => ({ tipo: x.classList[1], ini: parseFloat(x.style.left) * 0.24, dur: parseFloat(x.style.width) * 0.24 })));
      let fin = 0;
      for (const s of t) { expect(s.ini, `${e}, hueco`).toBeCloseTo(fin, 2); fin = s.ini + s.dur; }
      expect(fin).toBeCloseTo(24, 2);
      const total = t.filter(s => s.tipo !== 'seg-awake').reduce((a, s) => a + s.dur, 0);
      const [min, max] = g.oms.split('–').map(Number);
      expect(total >= min && total <= max, `${e}: ${total} h`).toBe(true);
      // Hasta media hora de margen: la ventana es aproximada.
      if (g.horas) for (const s of t.filter(s => s.tipo === 'seg-awake')) expect(s.dur >= g.horas[0] - 0.5 && s.dur <= g.horas[1] + 0.5, `${e}: ${s.dur} h despierto`).toBe(true);
    }
  }
});

test('antes de los 6 meses: primer sueño según la ventana, sin día cerrado', async ({ page }) => {
  await open(page);
  for (const [e, h] of [['0–1 m', '7:45–8:00'], ['2–3 m', '8:00–9:00'], ['4–5 m', '8:30–9:00']]) {
    await edad(page, e);
    await expect(page.locator('.nap-time')).toHaveText([h]);
    await expect(page.locator('#timeline')).toBeHidden();
  }
  await edad(page, '6–8 m');
  await expect(page.locator('#timeline')).toBeVisible();
});

test('despertar tarde: una hora de madrugada no se toma por temprana', async ({ page }) => {
  await open(page);
  await despertar(page, '10:00');
  await edad(page, '0–1 m');
  await expect(page.locator('#bh-time')).toHaveText('1:00');
  await expect(page.locator('#bh-note')).not.toContainText('Sale temprano');
  await edad(page, '9–11 m');
  await expect(page.locator('#window-alert')).toContainText('la última siesta acaba hacia las');
  await despertar(page, '5:00');
  await expect(page.locator('#window-alert')).toBeHidden();
  await expect(page.locator('#bh-note')).toContainText('Sale temprano');
});

test('rótulo no oficial, sueño seguro hasta el año y cuándo consultar', async ({ page }) => {
  await open(page);
  await expect(page.locator('.orientacion .no-oficial')).toHaveText('Orientación de babyFAQ, no oficial');
  for (const id of ['#bh-time', '#stat-window', '#nap-grid', '#day-bar']) await expect(page.locator(`.orientacion ${id}`)).toHaveCount(1);
  for (const id of ['#f-total', '#f-naps']) await expect(page.locator(`.orientacion ${id}`)).toHaveCount(0);
  for (const [i, e] of ETIQUETAS.entries()) {
    await edad(page, e);
    await expect(page.locator('#sueno-seguro'), e).toContainText(i < 5 ? 'Siempre boca arriba' : 'hace pausas al respirar');
  }
  await expect(page.locator('.info-grid')).toContainText('llama al 112');
  await expect(page.locator('.disclaimer a[href="/como-verificamos.html"]')).toHaveCount(1);
});

test('no vuelven los datos sin fuente', async ({ page }) => {
  await open(page);
  const html = await page.content();
  for (const t of ['cortisol', 'sobrecansancio', 'NSF', 'National Sleep Foundation', 'saludable', 'hora ideal', '30 minutos exactos', 'es permanente', 'physical-activity', 'href="https://www.aeped.es"']) expect(html, t).not.toContain(t);
});

test('no desborda a 360 px en ninguna edad', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await open(page);
  for (const e of ETIQUETAS) {
    await edad(page, e);
    expect(await page.evaluate(() => document.documentElement.scrollWidth), e).toBeLessThanOrEqual(360);
    expect(await page.locator('.stat-block, .sign-block, .nap-block').evaluateAll(b => b.every(x => x.scrollWidth <= x.clientWidth)), e).toBe(true);
  }
});
