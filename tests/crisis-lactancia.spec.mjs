import { test, expect } from '@playwright/test';
import { pathToFileURL } from 'node:url';
import { readFileSync } from 'node:fs';
import path from 'node:path';

// Crisis de lactancia (D135a–D135c). Lee _site: construir antes con Eleventy.
test.use({ viewport: { width: 360, height: 740 } });
test.beforeEach(async ({ page }) => {
  await page.route(/^https?:/, r => r.abort());
  await page.goto(pathToFileURL(path.resolve('_site/crisis-lactancia.html')).href, { waitUntil: 'domcontentloaded' });
});

const T = [/Encaja con|No has marcado señales de alarma/, 'Pide cita con tu pediatra o tu matrona', 'Consulta hoy con un médico', 'Ve a urgencias ahora', 'Llama al 112 ahora'];
const YA = 'Llama ahora a tu pediatra';
const titular = page => page.locator('#titular');
const tocar = (page, id, q = '') => page.locator(`.opcion[data-id="${id}"]${q && `[data-q="${q}"]`}`).click();
// Pasos del selector: semanas 0–16 y, después, meses 4–24
const S = n => n, M = n => n + 13;
async function edad(page, p) { await page.evaluate(n => { paso = n; render(); }, p); }

test('con solo la edad ya dice qué crisis toca y cuánto dura', async ({ page }) => {
  const nombre = page.locator('#tramo-nombre'), texto = page.locator('#tramo-texto');
  await expect(nombre).toHaveText('Crisis de las 3 semanas');
  await expect(texto).toContainText('3–4 días');
  const CASOS = [
    [S(0), 'Menos de 1 semana', 'Los primeros días'], [S(1), '1 semana', 'Los primeros días'], [S(2), '2 semanas', 'Crisis de las 3 semanas'], [S(4), '4 semanas', 'Crisis de las 3 semanas'],
    [S(5), '5 semanas', 'Crisis del mes y medio'], [S(7), '7 semanas', 'Crisis del mes y medio'], [S(8), '8 semanas', 'Estirón de los 2 meses'], [S(11), '11 semanas', 'Crisis de los 3 meses'],
    [S(16), '16 semanas', 'Crisis de los 3 meses'], [M(4), '4 meses', 'Final de la crisis de los 3 meses'], [M(5), '5 meses', 'Sin una crisis descrita'], [M(6), '6 meses', 'Estirón de los 6 meses'],
    [M(7), '7 meses', 'Sin una crisis descrita'], [M(12), '12 meses', 'Crisis del año'], [M(20), '20 meses', 'Sin una crisis descrita'], [M(24), '2 años', 'Crisis de los 2 años'],
  ];
  for (const [p, e, n] of CASOS) {
    await edad(page, p);
    await expect(page.locator('#age-val')).toHaveText(e);
    await expect(nombre).toContainText(n);
    await expect(texto).not.toContainText('undefined');
  }
  await edad(page, S(6));
  await expect(texto).toContainText('en una semana');
  await edad(page, S(13));
  await expect(texto).toContainText('de 3 semanas a un mes');
});

test('no dice que encaja hasta responder las dos preguntas', async ({ page }) => {
  await expect(titular(page)).toContainText('Responde las 2 preguntas');
  await expect(page.locator('#detalle')).toContainText('llama al 112');
  await tocar(page, 'pide');
  await expect(titular(page)).toContainText('Falta por responder: si pasa algo más');
  await tocar(page, 'nada', 'senales');
  await expect(titular(page)).toContainText('Encaja con la crisis de las 3 semanas');
  await expect(page.locator('#detalle')).toContainText('más de una semana, pide que lo pesen');
  // «Nada de esto» se quita al marcar una señal, y al revés
  await tocar(page, 'dolor');
  await expect(titular(page)).toContainText(T[1]);
  await tocar(page, 'nada', 'senales');
  await expect(page.locator('.opcion[data-id="dolor"]')).toHaveAttribute('aria-pressed', 'false');
  await tocar(page, 'nada', 'senales');
  await expect(titular(page)).toContainText('Falta por responder');
});

test('«encaja» solo si lo que nota es propio de esa edad', async ({ page }) => {
  await tocar(page, 'blandos');
  await tocar(page, 'nada', 'senales');
  await expect(titular(page)).toContainText('No has marcado señales de alarma');
  await edad(page, S(13));
  await expect(titular(page)).toContainText('Encaja con la crisis de los 3 meses');
  await edad(page, M(8));
  await expect(titular(page)).toContainText('No has marcado señales de alarma');
});

// [señal, paso, nivel esperado]
const CASOS = [
  ['nores', S(3), 4], ['respira', S(3), 4], ['deshid', S(3), 3], ['sinpis', S(3), 3], ['sinpis', S(0), 3],
  ['fiebre', S(0), 3], ['fiebre', S(16), 3], ['fiebre', M(4), 2], ['llanto', S(12), 2], ['llanto', S(13), 3], ['llanto', M(4), 3],
  ['ocho', S(3), 'ya'], ['panales', S(0), 2], ['panales', S(3), 2], ['panales', M(8), 2], ['orina', S(3), 2], ['cacas', S(3), 2],
  ['peso', S(0), 2], ['peso', S(4), 2], ['peso', S(5), 1], ['duerme', S(3), 2], ['duerme', S(6), 1], ['subida', S(1), 2], ['color', S(3), 'ya'],
  ['vomita', S(8), 2], ['vomita', S(9), 1], ['caca', M(6), 2], ['mastitis', S(3), 2], ['dolor', S(3), 1], ['hambre', S(1), 1],
  ['dura', S(3), 1], ['dura', S(13), 1], ['corto', S(8), 1], ['corto', S(9), 0], ['rechaza', S(4), 2], ['rechaza', S(5), 1],
];
test('cada señal da su aviso a cada edad', async ({ page }) => {
  const ids = await page.locator('.opcion').evaluateAll(bs => bs.map(b => b.dataset.id));
  for (const [id, p, nivel] of CASOS) {
    await page.reload();
    await edad(page, p);
    await tocar(page, 'pide');
    await tocar(page, 'nada', 'senales');
    await expect(titular(page)).toContainText(T[0]);
    await tocar(page, id);
    await expect(titular(page), `${id} en el paso ${p}`).toContainText(nivel === 'ya' ? YA : T[nivel]);
    await expect(page.locator('#detalle')).not.toContainText('undefined');
    await expect(page.locator('#detalle')).not.toContainText('=>');
  }
  expect(ids.filter(i => !['pide', 'nervioso', 'blandos', 'nada'].includes(i) && !CASOS.some(c => c[0] === i))).toEqual([]);
});

test('lo urgente sale con un toque, manda lo más grave y no mezcla consejos de casa', async ({ page }) => {
  await tocar(page, 'panales');
  await expect(titular(page)).toContainText(T[2]);
  await tocar(page, 'ocho');
  await expect(titular(page)).toContainText(YA);
  await tocar(page, 'deshid');
  await expect(titular(page)).toContainText(T[3]);
  await tocar(page, 'respira');
  await expect(titular(page)).toContainText(T[4]);
  await expect(titular(page)).toBeInViewport();
  await expect(page.locator('#detalle li').first()).toContainText('Le cuesta respirar');
  await expect(page.locator('#detalle')).not.toContainText('No empieces con biberones');
});

test('vomitar y no querer mamar, juntos, es para hoy (como en reflujo-bebe)', async ({ page }) => {
  await edad(page, S(12));
  await tocar(page, 'rechaza');
  await tocar(page, 'vomita');
  await expect(titular(page)).toContainText(T[2]);
  await expect(page.locator('#detalle')).toContainText('si es verde o amarillo, ve a urgencias');
});

test('las señales de una edad se ocultan y se desmarcan en las demás', async ({ page }) => {
  await edad(page, S(1));
  await tocar(page, 'pide');
  await tocar(page, 'subida');
  await expect(titular(page)).toContainText(T[2]);
  await edad(page, S(6));
  await expect(page.locator('.opcion[data-id="subida"]')).toBeHidden();
  await expect(titular(page)).toContainText('Falta por responder');
  await expect(page.locator('.opcion[data-id="dura"]')).toHaveText('Lleva así más de dos semanas');
  await edad(page, S(13));
  await expect(page.locator('.opcion[data-id="dura"]')).toHaveText('Lleva así más de un mes');
  await edad(page, M(12));
  await expect(page.locator('.opcion[data-id="dura"]')).toBeHidden();
});

test('el selector va de 0 semanas a 2 años, no se sale y se puede mantener pulsado', async ({ page }) => {
  for (let i = 0; i < 5; i++) await page.locator('#age-minus').press('Enter');
  await expect(page.locator('#age-val')).toHaveText('Menos de 1 semana');
  for (let i = 0; i < 17; i++) await page.locator('#age-plus').press('Enter');
  await expect(page.locator('#age-val')).toHaveText('4 meses');
  await page.locator('#age-plus').dispatchEvent('mousedown');
  await page.waitForTimeout(1000);
  await page.locator('#age-plus').dispatchEvent('mouseup');
  const n = parseInt(await page.locator('#age-val').textContent());
  expect(n).toBeGreaterThan(6);
  for (let i = 0; i < 25; i++) await page.locator('#age-plus').press('Enter');
  await expect(page.locator('#age-val')).toHaveText('2 años');
});

test('no contradice a reflujo-bebe, llanto-bebe, cuando-urgencias, ruido-bebe ni tomas-leche', () => {
  const lee = p => readFileSync(`_site/${p}.html`, 'utf8');
  const reflujo = lee('reflujo-bebe');
  for (const s of ["id: 'fiebre', n: m => m <= 3 ? 3 : 2", "id: 'llanto', n: m => m >= 3 ? 3 : 2", "id: 'deshid', n: 3", "id: 'caca', n: 2", "id: 'nocome', n: 2", "id: 'peso', n: m => m < 1 ? 2 : 1"]) expect(reflujo).toContain(s);
  for (const p of ['llanto-bebe', 'colicos-bebe']) {
    expect(lee(p)).toContain('Lleva más de 8 horas sin mojar el pañal: a urgencias');
    expect(lee(p)).toContain('Lleva más de 8 horas sin querer beber o bebiendo muy poco');
  }
  expect(lee('colicos-bebe')).toContain('en el primer mes, que lo vean hoy');
  expect(lee('ruido-bebe')).toContain('Si no gana peso en el primer mes, que lo vea un médico hoy');
  expect(lee('cuando-urgencias')).toContain('Bebé que lleva más de 8 horas sin mojar el pañal');
  expect(lee('cuando-urgencias')).toContain('lleva más de 8 horas sin querer beber o bebiendo muy poco: llama ahora a tu pediatra');
  expect(lee('cuando-urgencias')).toContain('Si rechaza las tomas y no sabes por qué, consulta con tu pediatra');
  expect(lee('ruido-bebe')).toContain('Te duele el pecho o el pezón.');
  expect(lee('tomas-leche')).toContain('6 pañales mojados al día');
  expect(lee('tomas-leche')).not.toContain('5–6 pañales mojados al día');
});

test('no se sale de la pantalla en móviles estrechos', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await tocar(page, 'pide');
  await tocar(page, 'nada', 'senales');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});
