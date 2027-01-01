import { test, expect } from '@playwright/test';
import { pathToFileURL } from 'node:url';
import { readFileSync } from 'node:fs';
import path from 'node:path';

async function open(page) {
  // Bloquea Analytics y fuentes: los tests no deben contar como visitas en GA4.
  await page.route(/googletagmanager\.com|google-analytics\.com|fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await page.goto(pathToFileURL(path.resolve('_site/cuna-a-cama.html')).href, { waitUntil: 'domcontentloaded' });
}
const pulsa = async (page, id, n) => { for (let i = 0; i < n; i++) await page.locator(id).click(); };

test('la lista y el porcentaje siguen, rotulados como no oficiales', async ({ page }) => {
  await open(page);
  await expect(page.locator('.check-item')).toHaveCount(9);
  await expect(page.locator('.no-oficial')).toHaveText('Orientación de babyFAQ, no oficial');
  await page.locator('#ci-c2').click();
  await page.locator('#ci-c5').click();
  await expect(page.locator('#score-text')).toHaveText('2 de 8 señales marcadas');
  await expect(page.locator('#score-pct')).toHaveText('25%');
  await expect(page.locator('#rh-title')).toHaveText('Entre los 2 y los 3 años es lo más común');
});

test('resultado por edad en los límites', async ({ page }) => {
  await open(page);
  const t = page.locator('#rh-title');
  await pulsa(page, '#age-minus', 1); // 23
  await expect(t).toHaveText('Mejor esperar a los 2 años, si se puede');
  await pulsa(page, '#age-minus', 5); // 18
  await expect(t).toHaveText('Mejor esperar a los 2 años, si se puede');
  await pulsa(page, '#age-minus', 1); // 17
  await expect(t).toHaveText('Por ahora, mejor la cuna');
  await pulsa(page, '#age-plus', 19); // 36
  await expect(t).toHaveText('Entre los 2 y los 3 años es lo más común');
  await pulsa(page, '#age-plus', 1); // 37
  await expect(t).toHaveText('Mídele: seguramente ya toca');
});

test('las dos señales de seguridad mandan a cualquier edad, también al cambiar la edad después', async ({ page }) => {
  await open(page);
  const t = page.locator('#rh-title');
  await page.locator('#ci-c9').click();
  await expect(t).toHaveText('Mide 89 cm o más: toca cambiar');
  await page.locator('#ci-c1').click();
  await expect(t).toHaveText('Sale de la cuna: toca cambiar ya');
  await pulsa(page, '#age-minus', 12);
  await expect(page.locator('#age-val')).toHaveText('12');
  await expect(t).toHaveText('Sale de la cuna: toca cambiar ya');
  await page.locator('#ci-c1').click();
  await page.locator('#ci-c9').click();
  await expect(t).toHaveText('Por ahora, mejor la cuna');
});

test('89 cm: las edades cuadran con las tablas de la OMS de percentil', async () => {
  const src = readFileSync('src/herramientas/percentil.njk', 'utf8');
  const tabla = k => JSON.parse(src.match(new RegExp(`${k}: (\\[\\[.*?\\]\\])`, 's'))[1]);
  for (const k of ['HAB', 'HAG']) {
    const t = tabla(k);
    // La mediana pasa de 89 cm entre los 26 y los 28 meses.
    const mes = t.find(f => f[0] >= 24 && f[2] >= 89)[0];
    expect(mes).toBeGreaterThanOrEqual(26);
    expect(mes).toBeLessThanOrEqual(28);
    // Desde los 36 meses, el percentil 10 (z = -1,2816) ya supera los 89 cm.
    for (const [, , m, s] of t.filter(f => f[0] >= 36)) expect(m * (1 - 1.2816 * s)).toBeGreaterThan(89);
  }
});

test.describe('en el móvil', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
  test('un toque marca una sola vez y se puede deslizar sobre la lista', async ({ page }) => {
    await open(page);
    await page.locator('#ci-c2').tap();
    await expect(page.locator('#ci-c2')).toHaveAttribute('aria-checked', 'true');
    const frenado = await page.locator('#ci-c3').evaluate(el => {
      const e = new Event('touchstart', { bubbles: true, cancelable: true });
      el.dispatchEvent(e);
      return e.defaultPrevented;
    });
    expect(frenado).toBe(false);
  });
});

test('no vuelven los datos retirados', async ({ page }) => {
  await open(page);
  const html = await page.content();
  for (const t of ['La AAP y la AEP', 'Cero riesgo', 'cero riesgo', 'no hay riesgo', '50–60 cm', '1–3 semanas', 'dos a tres semanas', 'Espera 4–6 semanas', 'El cerebro aprende', 'luz roja', 'antipídia', 'sleepfoundation', 'mscbs'])
    expect(html).not.toContain(t);
});
