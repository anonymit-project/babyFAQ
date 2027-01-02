import { test, expect } from '@playwright/test';
import { pathToFileURL } from 'node:url';
import { readFileSync } from 'node:fs';
import path from 'node:path';

// Reflujo y regurgitación (D131a–D131c). Lee _site: construir antes con Eleventy.
test.use({ viewport: { width: 360, height: 740 } });
test.beforeEach(async ({ page }) => {
  await page.route(/^https?:/, r => r.abort());
  await page.goto(pathToFileURL(path.resolve('_site/reflujo-bebe.html')).href, { waitUntil: 'domcontentloaded' });
});

const T = ['Encaja con la regurgitación habitual', 'Pide cita con tu pediatra', 'Que lo vea un médico hoy', 'Ve a urgencias ahora', 'Llama al 112 ahora'];
const titular = page => page.locator('#titular');
const tocar = (page, id) => page.locator(`.opcion[data-id="${id}"]`).click();
async function edad(page, meses) {
  for (let i = 0; i < 24; i++) await page.locator('#age-minus').press('Enter');
  for (let i = 0; i < meses; i++) await page.locator('#age-plus').press('Enter');
}
async function tranquilo(page) { for (const id of ['leche', 'sola', 'nada']) await tocar(page, id); }

test('no tranquiliza ni manda a pedir cita hasta tener las tres respuestas', async ({ page }) => {
  await expect(titular(page)).toContainText('Responde las 3 preguntas');
  await expect(page.locator('#detalle')).toContainText('llama al 112');
  await tocar(page, 'leche');
  await tocar(page, 'sola');
  await expect(titular(page)).toContainText('Falta por responder: si le pasa algo más');
  await tocar(page, 'peso');
  await expect(titular(page)).toContainText(T[1]);
  await tocar(page, 'nada');
  await expect(titular(page)).toContainText(T[0]);
  await expect(page.locator('.opcion[data-id="peso"]')).toHaveAttribute('aria-pressed', 'false');
  // Quitar «Nada de esto» vuelve a dejarlo sin responder
  await tocar(page, 'nada');
  await expect(titular(page)).toContainText('Falta por responder');
});

test('lo urgente sale con un solo toque y manda lo más grave', async ({ page }) => {
  await tocar(page, 'sangre');
  await expect(titular(page)).toContainText(T[2]);
  await tocar(page, 'verde');
  await expect(titular(page)).toContainText(T[3]);
  await tocar(page, 'respira');
  await expect(titular(page)).toContainText(T[4]);
  await expect(titular(page)).toBeInViewport();
  await expect(page.locator('#detalle li').first()).toContainText('Le cuesta respirar');
});

// [señal, edad en meses, nivel esperado]
const CASOS = [
  ['nores', 2, 4], ['respira', 2, 4], ['pausa', 2, 3], ['deshid', 2, 3], ['fontanela', 2, 3], ['golpe', 2, 3],
  ['fiebre', 0, 3], ['fiebre', 3, 3], ['fiebre', 4, 2], ['llanto', 2, 2], ['llanto', 3, 3],
  ['nocome', 2, 2], ['noretiene', 2, 2], ['barriga', 2, 2], ['caca', 2, 2],
  ['peso', 0, 2], ['peso', 1, 1], ['arquea', 2, 1], ['tos', 2, 1], ['noche', 2, 1], ['mas', 1, 2], ['mas', 2, 1], ['tarde', 6, 1],
  ['alguna', 1, 2], ['alguna', 2, 1], ['mucha', 1, 2], ['mucha', 8, 2], ['verde', 8, 3], ['sangre', 8, 2],
];
test('cada señal da su aviso a cada edad', async ({ page }) => {
  for (const [id, meses, nivel] of CASOS) {
    await page.reload();
    await edad(page, meses);
    await tranquilo(page);
    await expect(titular(page)).toContainText(T[0]);
    await tocar(page, id);
    await expect(titular(page), `${id} a los ${meses} meses`).toContainText(T[nivel]);
  }
  // Ninguna señal de la página se queda sin probar
  const ids = await page.locator('.opcion').evaluateAll(bs => bs.map(b => b.dataset.id));
  expect(ids.filter(i => !['leche', 'sola', 'nada'].includes(i) && !CASOS.some(c => c[0] === i))).toEqual([]);
});

test('desde el año pide cita aunque no haya señales, y la edad no se sale de 0–24 meses', async ({ page }) => {
  await edad(page, 11);
  await tranquilo(page);
  await expect(titular(page)).toContainText(T[0]);
  await page.locator('#age-plus').press('Enter');
  await expect(titular(page)).toContainText(T[1]);
  for (let i = 0; i < 20; i++) await page.locator('#age-plus').press('Enter');
  await expect(page.locator('#age-val')).toHaveText('2 años');
  await edad(page, 0);
  await expect(page.locator('#age-val')).toHaveText('Menos de 1 mes');
  await page.locator('#age-plus').press('Enter');
  await expect(page.locator('#age-val')).toHaveText('1 mes');
});

test('«empezó después de los 6 meses» solo sale desde esa edad y se desmarca al bajar', async ({ page }) => {
  await expect(page.locator('.opcion[data-id="tarde"]')).toBeHidden();
  await edad(page, 7);
  await tocar(page, 'leche');
  await tocar(page, 'sola');
  await tocar(page, 'tarde');
  await expect(titular(page)).toContainText(T[1]);
  await edad(page, 5);
  await expect(titular(page)).toContainText('Falta por responder');
});

test('mantener pulsado sigue sumando meses', async ({ page }) => {
  await page.locator('#age-plus').dispatchEvent('mousedown');
  await page.waitForTimeout(1000);
  await page.locator('#age-plus').dispatchEvent('mouseup');
  const n = parseInt(await page.locator('#age-val').textContent());
  expect(n).toBeGreaterThan(4);
  await page.waitForTimeout(300);
  expect(parseInt(await page.locator('#age-val').textContent())).toBe(n);
});

test('los consejos para casa respetan el sueño seguro y no salen con avisos urgentes', async ({ page }) => {
  await tranquilo(page);
  const d = page.locator('#detalle');
  await expect(d).toContainText('boca arriba y en plano');
  await expect(d).toContainText('20–30 minutos');
  await tocar(page, 'verde');
  await expect(d).not.toContainText('20–30 minutos');
});

test('no contradice a cuando-urgencias ni a ruido-bebe', () => {
  const urg = readFileSync('_site/cuando-urgencias.html', 'utf8'), ruido = readFileSync('_site/ruido-bebe.html', 'utf8');
  expect(urg).toContain('Ir a urgencias siempre que el vómito sea verde es un criterio prudente de babyFAQ');
  expect(ruido).toContain('Tiene 3 meses o menos y fiebre de 38 °C o más.');
  expect(ruido).toContain('Empieza a regurgitar o a vomitar después de los 6 meses (AEP).');
  expect(ruido).toContain('La pausa dura más de 10 segundos');
  // Mismos plazos en las tres páginas (D133a)
  expect(urg).toContain('En un bebé, ve también si es amarillo');
  expect(ruido.match(/Vomita de color verde o amarillo: ve a urgencias/g)).toHaveLength(3);
  for (const s of ['tiene menos de 2 meses: que lo vea un médico hoy', 'No quiere comer o no retiene nada: que lo vea un médico hoy']) expect(ruido).toContain(s);
  // Resto de señales de alarma (D134a–D134b)
  expect(ruido.match(/la tripa sigue hinchada o le duele al tocársela: que lo vea un médico hoy/g)).toHaveLength(2);
  for (const s of ['En un bebé, vómitos y fontanela abombada', 'tiene menos de 2 meses: que lo vea un médico hoy', 'con sangre en la caca, que lo vea un médico hoy',
    'dura más de una semana, que lo vea un médico hoy', 'le duele al tocársela, que lo vea un médico hoy']) expect(urg).toContain(s);
  for (const pag of ['llanto-bebe', 'colicos-bebe']) expect(readFileSync(`_site/${pag}.html`, 'utf8')).toContain('Tiene sangre en la caca o vomita una y otra vez');
  for (const s of ['no retiene nada, que lo vea un médico hoy', 'no quiere comer, que lo vea un médico hoy']) expect(urg).toContain(s);
});

test('no se sale de la pantalla en móviles estrechos', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await tranquilo(page);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});
