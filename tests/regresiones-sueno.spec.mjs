import { test, expect } from '@playwright/test';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

async function open(page) {
  // Bloquea Analytics y fuentes: los tests no deben contar como visitas en GA4.
  await page.route(/googletagmanager\.com|google-analytics\.com|fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await page.goto(pathToFileURL(path.resolve('_site/regresiones-sueno.html')).href, { waitUntil: 'domcontentloaded' });
}
async function irACero(page) {
  for (let i = 0; i < 5; i++) await page.locator('#age-minus').click();
  await expect(page.locator('#age-val')).toHaveText('0');
}
const titulo = m => (m <= 3 ? 'Aún no distingue' : m <= 5 ? 'Su sueño está cambiando' : m <= 11 ? 'Te echa de menos' : m <= 17 ? 'Sigue la ansiedad' : m <= 23 ? 'Pasa a una sola siesta' : 'Miedos, pesadillas');
const popular = m => [[4, 5, '4 meses'], [7, 10, '8–10 meses'], [11, 13, 'primer año'], [14, 16, '15 meses'], [17, 20, '18 meses'], [23, 27, '2 años']].find(([a, b]) => m >= a && m <= b)?.[2];

test('cada mes de 0 a 36 tiene respuesta, y la fiebre avisa solo antes de los 3 meses', async ({ page }) => {
  await open(page);
  await irACero(page);
  for (let m = 0; m <= 36; m++) {
    await expect(page.locator('#age-val')).toHaveText(String(m));
    await expect(page.locator('#sh-title'), `${m} meses`).toContainText(titulo(m));
    if (popular(m)) await expect(page.locator('#sh-label'), `${m} meses`).toContainText(`La llaman «regresión`);
    if (popular(m)) await expect(page.locator('#sh-label'), `${m} meses`).toContainText(popular(m));
    else await expect(page.locator('#sh-label'), `${m} meses`).not.toContainText('La llaman');
    await expect(page.locator('.reg-pill.active')).toHaveCount(popular(m) ? 1 : 0);
    expect(await page.locator('.dd-item.do').count()).toBeGreaterThanOrEqual(3);
    expect(await page.locator('.dd-item.dont').count()).toBeGreaterThanOrEqual(2);
    await expect(page.locator('#aviso-fiebre')).toBeVisible({ visible: m < 3 });
    await page.locator('#age-plus').click();
  }
  await expect(page.locator('#age-val')).toHaveText('36');
});

test('los botones y la línea de tiempo llevan a su edad', async ({ page }) => {
  await open(page);
  for (const [i, m] of [4, 8, 12, 15, 18, 24].entries()) {
    await page.locator('.reg-pill').nth(i).click();
    await expect(page.locator('#age-val')).toHaveText(String(m));
    await page.locator('.reg-pill').nth((i + 1) % 6).click();
    await page.locator('.rtl-item').nth(i).click();
    await expect(page.locator('#age-val')).toHaveText(String(m));
  }
});

test('lo que no tiene fuente va rotulado como no oficial', async ({ page }) => {
  await open(page);
  await expect(page.locator('.sh-nota')).toContainText('orientación de babyFAQ, no oficial');
  for (const sel of ['#reg-pills', '#reg-timeline', '.tips-list']) {
    await expect(page.locator('.card', { has: page.locator(sel) }).locator('.no-oficial')).toHaveText('Orientación de babyFAQ, no oficial');
  }
});

test('sueño seguro: sin peluches ni mantas antes del año y sin recomendar la cama de los padres', async ({ page }) => {
  await open(page);
  await irACero(page);
  for (let m = 0; m < 12; m++) {
    await expect(page.locator('.dos-block'), `${m} meses`).not.toContainText(/peluche|mantita|algo favorito/);
    await page.locator('#age-plus').click();
  }
  await expect(page.locator('.tips-list')).toContainText('no en la cama de los padres');
  for (const x of ['hace pausas al respirar', 'llama al 112', 'menos de 3 meses y 38 °C o más']) await expect(page.locator('.info-sections')).toContainText(x);
});

test('no vuelven los datos sin fuente', async ({ page }) => {
  await open(page);
  const html = await page.content();
  for (const t of ['2–6 semanas', '2–4 semanas', 'ocho semanas', 'muy probable que estés', 'única regresión permanente', '45 min', 'colchear', 'thensf.org', 'mscbs.gob.es', 'Babbling']) expect(html, t).not.toContain(t);
});

test('no desborda a 360 px en ninguna edad', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await open(page);
  await irACero(page);
  for (let m = 0; m <= 36; m++) {
    expect(await page.evaluate(() => document.documentElement.scrollWidth), `${m} meses`).toBeLessThanOrEqual(360);
    await page.locator('#age-plus').click();
  }
});
