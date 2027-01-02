import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';

// Fallos ya corregidos (D129a): «1 meses», la línea de años fuera del selector y pantallas de 320 px que se mueven de lado.
const leer = slug => readFileSync(new URL(`../_site/${slug}.html`, import.meta.url), 'utf8');
async function abrir(page, slug) {
  await page.route('http://babyfaq.test/**', r => r.request().url().endsWith('.html')
    ? r.fulfill({ contentType: 'text/html', body: leer(slug) }) : r.abort());
  await page.goto(`http://babyfaq.test/${slug}.html`);
}
const pulsar = (page, id, veces) => page.evaluate(([id, veces]) => {
  for (let i = 0; i < veces; i++) for (const e of ['mousedown', 'mouseup']) document.getElementById(id).dispatchEvent(new MouseEvent(e));
}, [id, veces]);

// [herramienta, botón, pulsaciones, elemento de la unidad, texto]
const SINGULARES = [
  ['tallas-ropa', 'age-m', 5, 'age-unit', 'mes'],
  ['tomas-leche', 'age-plus', 0, 'age-unit', 'mes'],
  ['tomas-leche', 'age-plus', 1, 'age-unit', 'meses'],
  ['solidos-agua', 'age-minus', 5, 'age-unit', 'mes'],
  ['edad-corregida', 'am-m', 3, 'am-u', 'mes'],
  ['edad-corregida', 'aw-p', 1, 'aw-u', 'semana'],
  ['semanas-a-meses', 'week-m', 11, 'week-unit', 'semana'],
];
for (const [slug, boton, veces, unidad, texto] of SINGULARES) {
  test(`${slug}: «${texto}» tras pulsar ${veces} veces ${boton}`, async ({ page }) => {
    await abrir(page, slug);
    await pulsar(page, boton, veces);
    await expect(page.locator(`#${unidad}`)).toHaveText(texto);
  });
}

for (const [slug, boton, veces] of [['control-esfinteres', 'age-plus', 5], ['cuna-a-cama', 'age-plus', 5], ['denticion', 'age-plus', 30], ['desarrollo', 'age-plus', 30], ['llanto-bebe', 'age-plus', 30], ['regresiones-sueno', 'age-plus', 30], ['solidos-agua', 'age-plus', 30], ['sueno-bebe', 'age-plus', 30], ['tomas-leche', 'age-plus', 0]]) {
  test(`${slug}: la línea bajo la edad queda dentro del selector`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    await abrir(page, slug);
    await pulsar(page, boton, veces);
    const sobra = await page.evaluate(() => {
      const sub = document.getElementById('age-sub');
      return sub.getBoundingClientRect().bottom - sub.closest('.age-selector, .hold-sel').getBoundingClientRect().bottom;
    });
    expect(sobra).toBeLessThanOrEqual(0);
  });
}

for (const slug of ['edad-corregida', 'percentil', 'peso-embarazo', 'dosis-fiebre']) {
  test(`${slug}: no se mueve de lado a 320 px`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    await abrir(page, slug);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  });
}
