import { test, expect } from '@playwright/test';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

async function open(page) {
  // Bloquea Analytics y fuentes: los tests no deben contar como visitas en GA4.
  await page.route(/googletagmanager\.com|google-analytics\.com|fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await page.goto(pathToFileURL(path.resolve('_site/denticion.html')).href, { waitUntil: 'domcontentloaded' });
}
const edad = (page, m) => page.evaluate(n => { ageMonths = n; render(); }, m);

// ADA, Baby Teeth Eruption Chart: sale (meses) y se cae (años). Media: AEPap 2005, tabla I (niños, niñas), en meses.
const TABLA = {
  'upper-central': { sale: [8, 12], cae: [6, 7], media: [10.01, 10.47] },
  'upper-lateral': { sale: [9, 13], cae: [7, 8], media: [11.20, 11.55] },
  'upper-canine': { sale: [16, 22], cae: [10, 12], media: [19.30, 19.18] },
  'upper-molar1': { sale: [13, 19], cae: [9, 11], media: [16.08, 15.93] },
  'upper-molar2': { sale: [25, 33], cae: [10, 12], media: [28.89, 29.35] },
  'lower-central': { sale: [6, 10], cae: [6, 7], media: [7.88, 8.20] },
  'lower-lateral': { sale: [10, 16], cae: [7, 8], media: [13.23, 13.11] },
  'lower-canine': { sale: [17, 23], cae: [9, 12], media: [19.92, 19.47] },
  'lower-molar1': { sale: [14, 18], cae: [9, 11], media: [16.12] }, // la de niños lleva una errata en el PDF (166,39)
  'lower-molar2': { sale: [23, 31], cae: [10, 12], media: [27.14, 27.07] },
};

test('cada diente sale y se cae cuando dice la ADA, y las medias de la AEPap caen dentro', async ({ page }) => {
  await open(page);
  const dientes = await page.evaluate(() => TEETH);
  expect(dientes).toHaveLength(20);
  for (const d of dientes) {
    const t = TABLA[`${d.jaw}-${d.type}`];
    expect([d.eruptMin, d.eruptMax], d.name).toEqual(t.sale);
    expect([d.fallMin / 12, d.fallMax / 12], d.name).toEqual(t.cae);
    for (const m of t.media) { expect(m).toBeGreaterThanOrEqual(t.sale[0]); expect(m).toBeLessThanOrEqual(t.sale[1]); }
  }
  // La lista de la derecha usa las mismas edades que el diagrama.
  const grupos = await page.evaluate(() => GROUPS.map(g => g.ids.every(id => { const d = TEETH.find(x => x.id === id); return d.eruptMin === g.eruptMin && d.eruptMax === g.eruptMax; })));
  expect(grupos).toEqual(Array(10).fill(true));
});

test('el resumen cuenta los dientes que suelen haber salido, sin afirmar que los tenga', async ({ page }) => {
  await open(page);
  await expect(page.locator('.count-label')).toHaveText('dientes de leche suelen haber salido a esta edad');
  for (const [m, n] of [[0, 0], [10, 0], [11, 2], [13, 4], [14, 6], [17, 8], [20, 12], [24, 16], [33, 18], [34, 20]]) {
    await edad(page, m);
    await expect(page.locator('#count-num')).toHaveText(String(n));
  }
});

test('al tocar un diente sale su margen', async ({ page }) => {
  await open(page);
  await page.locator('#svgt-ucr').click();
  await expect(page.locator('#sel-erupt')).toHaveText('16–22m');
  await expect(page.locator('#sel-fall')).toHaveText('10–12 años');
  await expect(page.locator('#sel-status')).toHaveText('⬜ Aún no toca');
});

test('sin ningún diente: avisa desde los 12 meses y manda consultar desde los 15 (AEPap)', async ({ page }) => {
  await open(page);
  const nota = page.locator('#late-note');
  await edad(page, 11);
  await expect(nota).toBeHidden();
  for (const m of [12, 14]) { await edad(page, m); await expect(nota).toContainText('Si llega a los 15 sin ninguno'); }
  for (const m of [15, 18, 48]) { await edad(page, m); await expect(nota).toContainText('hacia los 15–16 meses'); }
});

test.describe('en el móvil', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });
  test('tocar elige el diente y deslizar sobre el diagrama no bloquea la página', async ({ page }) => {
    await open(page);
    await page.locator('#svgt-lcir').tap();
    await expect(page.locator('#sel-name')).toHaveText('Inc. central inferior derecho');
    const bloqueado = await page.locator('#svgt-ucr').evaluate(el => {
      const t = new Touch({ identifier: 1, target: el, clientX: 50, clientY: 50 });
      return !el.dispatchEvent(new TouchEvent('touchstart', { touches: [t], cancelable: true, bubbles: true }));
    });
    expect(bloqueado).toBe(false);
    await expect(page.locator('#sel-name')).toHaveText('Inc. central inferior derecho');
  });
});

test('no vuelven los datos retirados', async ({ page }) => {
  await open(page);
  const html = await page.content();
  for (const t of ['±3 meses', 'peso al nacer', 'tipo de alimentación', 'mantenedor de espacio', 'romper la raíz', 'entre los 5 y los 7', 'sin prescripción', 'dientes de leche han salido'])
    expect(html).not.toContain(t);
});
