import { test, expect } from '@playwright/test';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

async function open(page) {
  // Bloquea Analytics y fuentes: los tests no deben contar como visitas en GA4.
  await page.route(/googletagmanager\.com|google-analytics\.com|fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await page.goto(pathToFileURL(path.resolve('_site/peso-embarazo.html')).href, { waitUntil: 'domcontentloaded' });
}
const poner = async (page, peso, altura, semana) => {
  await page.locator('#valPeso').fill(String(peso));
  await page.locator('#valAltura').fill(String(altura));
  await page.locator('#valSemana').fill(String(semana));
};

// Transcrito del IOM (2009), tablas S-1 y 7-3. No copiar de la página.
// Con altura 200 cm, IMC = peso / 4.
const TRAMOS = [
  ['Bajo peso', [140, 73.6], '18,4', '12,5–18 kg', '0,44–0,58 kg', [12.5, 18]],
  ['Peso normal', [74, 99.6], '24,9', '11,5–16 kg', '0,35–0,50 kg', [11.5, 16]],
  ['Sobrepeso', [100, 119.6], '29,9', '7–11,5 kg', '0,23–0,33 kg', [7, 11.5]],
  ['Obesidad', [120, 180], '45,0', '5–9 kg', '0,17–0,27 kg', [5, 9]],
];
const es = n => n.toFixed(1).replace('.', ',');

test('cada tramo de IMC da el total y el ritmo del IOM, también en los límites', async ({ page }) => {
  await open(page);
  for (const [nombre, pesos, imcAlto, total, ritmo] of TRAMOS) {
    for (const peso of nombre === 'Bajo peso' ? [60, pesos[1]] : pesos) {
      await poner(page, peso, 200, 20);
      await expect(page.locator('#imcCat')).toHaveText(nombre);
      await expect(page.locator('#totalRange')).toHaveText(total);
      await expect(page.locator('#weekRate')).toHaveText(ritmo);
    }
    await expect(page.locator('#imcVal')).toHaveText(imcAlto);
  }
});

test('el tramo coincide con el IMC que se ve en pantalla', async ({ page }) => {
  await open(page);
  await poner(page, 99.9, 200, 20); // 24,975: se muestra 25,0
  await expect(page.locator('#imcVal')).toHaveText('25,0');
  await expect(page.locator('#imcCat')).toHaveText('Sobrepeso');
});

test('la estimación por semana acaba en el total oficial y no se sale de los dos anclajes', async ({ page }) => {
  await open(page);
  for (const [, pesos, , , , [min, max]] of TRAMOS) {
    let antes = [0.5, 2];
    for (let s = 14; s <= 40; s++) {
      await poner(page, pesos[1], 200, s);
      const txt = await page.locator('#wsDesc').textContent();
      expect(txt).toContain('estimación de babyFAQ');
      const v = txt.match(/Entre (\d+,\d) y (\d+,\d) kg/).slice(1).map(x => parseFloat(x.replace(',', '.')));
      expect(v[0]).toBeGreaterThanOrEqual(antes[0]);
      expect(v[1]).toBeGreaterThanOrEqual(antes[1]);
      antes = v;
    }
    expect(antes.map(es)).toEqual([es(min), es(max)]);
  }
  await poner(page, 65, 165, 20); // 0,5 + 11 × 7/27 y 2 + 14 × 7/27
  await expect(page.locator('#wsDesc')).toContainText('Entre 3,4 y 5,6 kg');
});

test('primer trimestre: 0,5–2 kg en total, sin cifra por semana', async ({ page }) => {
  await open(page);
  for (const s of [4, 13]) {
    await poner(page, 65, 165, s);
    await expect(page.locator('#wsDesc')).toContainText('0,5 a 2 kg en todo el trimestre');
    await expect(page.locator('#wsDesc')).not.toContainText('Entre');
  }
});

test('con datos vacíos o fuera de rango no calcula', async ({ page }) => {
  await open(page);
  for (const [p, a, s] of [['', 165, 20], [65, '', 20], [65, 165, ''], [65, 165, 41], [20, 165, 20], [65, 1.65, 20]]) {
    await poner(page, p, a, s);
    await expect(page.locator('#totalRange')).toHaveText('—');
    await expect(page.locator('#weekRate')).toHaveText('—');
    await expect(page.locator('#wsTitle')).toHaveText('Faltan datos');
  }
  await poner(page, 65, 165, 20);
  await expect(page.locator('#totalRange')).toHaveText('11,5–16 kg');
});

test('aviso de preeclampsia y textos retirados', async ({ page }) => {
  await open(page);
  const aviso = page.locator('#avisoPreeclampsia');
  for (const t of ['de inmediato', 'más de 0,9 kg en una semana', 'manos, la cara', 'dolor de cabeza', 'visión']) await expect(aviso).toContainText(t);
  const body = await page.locator('body').textContent();
  for (const t of ['más de 2 kg', '16–24 kg', '300 y 500 kcal', 'AEP', 'diabetes', 'deberías haber ganado']) expect(body.split('// ──')[0], t).not.toContain(t);
});

test('sin desbordes a 360 px con las tablas abiertas', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await open(page);
  for (const b of await page.locator('.expand-toggle').all()) await b.click();
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  for (const id of ['iomTableBody', 'whyBody']) {
    expect(await page.locator(`#${id}`).evaluate(e => e.scrollHeight - e.clientHeight), id).toBeLessThanOrEqual(1);
  }
});
