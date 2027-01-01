import { test, expect } from '@playwright/test';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

async function open(page, fichero = '_site/desarrollo.html') {
  // Bloquea Analytics y fuentes: los tests no deben contar como visitas en GA4.
  await page.route(/googletagmanager\.com|google-analytics\.com|fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await page.goto(pathToFileURL(path.resolve(fichero)).href, { waitUntil: 'domcontentloaded' });
}
const poner = (page, m) => page.evaluate(m => { currentAge = m; render(); }, m);

test('cada edad de 1 a 36 meses usa su último tramo y anuncia el siguiente', async ({ page }) => {
  await open(page);
  const t = await page.evaluate(() => Array.from({ length: 36 }, (_, i) => [tramo(i + 1), siguiente(i + 1) ?? null]));
  const edades = [1, 2, 3, 4, 6, 9, 12, 15, 18, 24, 30, 36];
  t.forEach(([a, b], i) => {
    expect(a).toBe(edades.filter(e => e <= i + 1).pop());
    expect(b).toBe(edades.find(e => e > i + 1) ?? null);
  });
  for (let m = 1; m <= 36; m++) {
    await poner(page, m);
    await expect(page.locator('#milestones-wrap .card')).toHaveCount(5); // ningún área vacía
    expect(await page.locator('.container').innerText(), `${m} meses`).not.toMatch(/undefined|NaN|null/);
  }
  await expect(page.locator('.next-row')).toHaveCount(0); // a los 36 meses no hay siguiente
});

test('andar solo: señal de alerta desde los 18 meses, no antes (AEPap y AEP)', async ({ page }) => {
  await open(page);
  for (const m of [12, 15, 16, 17]) {
    await poner(page, m);
    await expect(page.locator('#rf-list')).not.toContainText('No anda solo');
    await expect(page.locator('#ah-desc')).toContainText('pasa a serlo a los 18 meses');
  }
  await poner(page, 18);
  await expect(page.locator('#rf-list')).toContainText('No anda solo');
  await expect(page.locator('#ah-desc')).not.toContainText('Todavía no anda solo');
  // Misma edad en las otras dos páginas que lo dicen.
  await open(page, '_site/edad-corregida.html');
  expect(await page.evaluate(() => CONSULTAR.find(c => c.text === 'no camina solo').m)).toBe(18);
});

test('señales de alerta con la edad de la fuente', async ({ page }) => {
  await open(page);
  const desde = await page.evaluate(() => Object.fromEntries(ALERTAS.map(a => [a.text, a.de])));
  for (const [t, m] of [
    ['No sonríe a las personas', 3], ['No sostiene la cabeza', 3], ['No coge objetos', 6], ['No se sienta sin apoyo', 9],
    ['No responde a su nombre', 9], ['No se pone de pie', 12], ['No señala para pedir o compartir cosas (AEP)', 12],
    ['No responde a «no» ni a «adiós»', 15], ['No dice ninguna palabra', 16], ['No junta dos palabras', 24], ['No dice frases sencillas de dos palabras', 36],
  ]) expect(desde[t], t).toBe(m);
  for (let m = 1; m <= 36; m++) {
    await poner(page, m);
    await expect(page.locator('#rf-list')).toContainText('Ha perdido habilidades que ya tenía');
    expect(await page.locator('.rf-item').count(), `${m} meses`).toBeGreaterThanOrEqual(5);
  }
});

test('todos los hitos llevan fuente', async ({ page }) => {
  await open(page);
  const malos = await page.evaluate(() => Object.values(HITOS).flat().filter(h => !/^(CDC|AEPap|AEP)( y (AEPap|AEP))?$/.test(h.s)).map(h => h.text));
  expect(malos).toEqual([]);
});

test('botones, filtro y textos retirados', async ({ page }) => {
  await open(page);
  await expect(page.locator('#ah-title')).toHaveText('Lo habitual a los 6 meses');
  await page.locator('#age-plus').click();
  await expect(page.locator('#age-val')).toHaveText('7');
  await expect(page.locator('#ah-desc')).toContainText('con 7 meses');
  await page.locator('.cat-pill', { hasText: 'Lenguaje' }).click();
  await expect(page.locator('#milestones-wrap .card')).toHaveCount(1);
  await page.locator('#age-plus').click(); // el filtro se conserva al cambiar de edad
  await expect(page.locator('#milestones-wrap .card')).toHaveCount(1);
  await expect(page.locator('.disclaimer a[href="/como-verificamos.html"]')).toBeVisible();
  const html = await page.content();
  for (const r of ['15–16 meses', 'año y medio', 'vuelven solas', 'fundamental para el desarrollo neurológico', 'déficit de vinculación', 'menos de 50 palabras', '18–24 meses; la interacción']) expect(html).not.toContain(r);
});
