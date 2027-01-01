import { test, expect } from '@playwright/test';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

const url = f => pathToFileURL(path.resolve(f)).href;

async function open(page, f = '_site/revisiones-pediatra.html') {
  // Bloquea Analytics y fuentes: los tests no deben contar como visitas en GA4.
  await page.route(/googletagmanager\.com|google-analytics\.com|fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await page.goto(url(f), { waitUntil: 'domcontentloaded' });
}
const ver = (page, edad) => page.getByRole('tab', { name: `Revisión ${edad}`, exact: true }).click();

// Transcrito del calendario común 2027 (Ministerio de Sanidad). No copiar de la página.
const GRIPE = 'Gripe · 1 dosis cada temporada';
const VISITAS = [
  ['Recién nacido', ['VRS · 1 dosis (anticuerpo, no es una vacuna)', 'Hepatitis B · solo en algunos casos']],
  ['1 mes', []],
  ['2 meses', ['Hexavalente · 1.ª dosis (difteria, tétanos, tosferina, polio, Hib y hepatitis B)', 'Meningococo B · 1.ª dosis', 'Neumococo · 1.ª dosis', 'Rotavirus · 1.ª dosis (oral)']],
  ['4 meses', ['Hexavalente · 2.ª dosis', 'Meningococo B · 2.ª dosis', 'Meningococo C · 1.ª dosis (en muchas comunidades, ACWY)', 'Neumococo · 2.ª dosis', 'Rotavirus · 2.ª dosis (oral)']],
  ['6 meses', ['Neumococo · 3.ª dosis (solo con la vacuna VNC20)', 'Rotavirus · 3.ª dosis (solo con RotaTeq)', GRIPE]],
  ['9 meses', []],
  ['11 meses', ['Hexavalente · 3.ª dosis (última)', 'Neumococo · refuerzo', GRIPE]],
  ['12 meses', ['Meningococo B · 3.ª dosis (última)', 'Meningococo C · 2.ª dosis (en muchas comunidades, ACWY)', 'Triple vírica · 1.ª dosis (sarampión, rubeola y parotiditis)', GRIPE]],
  ['15 meses', ['Varicela · 1.ª dosis', GRIPE]],
  ['18 meses', []],
  ['2 años', []],
  ['3–4 años', ['Triple vírica · 2.ª dosis', 'Varicela · 2.ª dosis', `${GRIPE} (hasta los 59 meses)`]],
  ['6 años', ['DTPa/VPI · refuerzo (difteria, tétanos, tosferina y polio)']],
];

test('cada visita muestra las vacunas del calendario común 2027', async ({ page }) => {
  await open(page);
  await expect(page.locator('.timeline-item')).toHaveCount(VISITAS.length);
  for (const [edad, vacunas] of VISITAS) {
    await ver(page, edad);
    await expect(page.locator('#v-age')).toHaveText(edad);
    expect(await page.locator('.vaccine-pill').allTextContents(), edad).toEqual(vacunas);
    if (!vacunas.length) await expect(page.locator('.no-vaccine')).toContainText('No toca ninguna vacuna');
  }
});

test('las vacunas de edad fija son las mismas que en vacunas.html', async ({ page }) => {
  const clave = s => ['VRS', 'Hepatitis B', 'Hexavalente', 'Meningococo B', 'Meningococo C', 'Neumococo', 'Rotavirus', 'Triple vírica', 'Varicela'].find(k => s.includes(k)) ?? (/DTPa|Difteria/.test(s) ? 'DTPa/VPI' : s);
  await open(page, '_site/vacunas.html');
  const oficial = {};
  for (const [edad] of VISITAS) {
    const b = page.getByRole('button', { name: `Ver vacunas: ${edad}`, exact: true });
    if (!(await b.count())) continue;
    await b.click();
    oficial[edad] = (await page.locator('.vc-name').allTextContents()).filter(n => n !== 'Gripe').map(clave).sort();
  }
  expect(Object.keys(oficial)).toHaveLength(9);
  await open(page);
  for (const [edad] of VISITAS) {
    await ver(page, edad);
    const aqui = (await page.locator('.vaccine-pill').allTextContents()).filter(n => !n.startsWith('Gripe')).map(clave).sort();
    expect(aqui, edad).toEqual(oficial[edad] ?? []);
  }
});

test('fiebre por debajo de 3 meses: urgencias en la visita de los 2 meses y en el texto', async ({ page }) => {
  await open(page);
  await ver(page, '2 meses');
  await expect(page.locator('#v-note')).toContainText('Con menos de 3 meses, si llega a 38 °C hay que ir a urgencias');
  await expect(page.locator('body')).toContainText('Con menos de 3 meses y 38 °C o más, acude a urgencias');
});

test('no quedan datos retirados en la auditoría', async ({ page }) => {
  await open(page);
  let t = await page.locator('body').innerText();
  for (const [edad] of VISITAS) {
    await ver(page, edad);
    t += await page.locator('#visit-card').textContent();
  }
  for (const s of ['2024', '4.ª dosis', 'hasta un 10%', '10–20 palabras', '5–10 palabras', 'entre los 9 y los 18 meses', 'fiebre leve', 'dosis adecuadas al peso', 'no está financiada', 'regresión del sueño de los 4 meses es muy real', 'terrible two', 'antes de los 6 años', 'Td ·', 'seguras y altamente efectivas', 'undefined']) expect(t, s).not.toContain(s);
});

test('los botones de anterior y siguiente recorren todas las visitas', async ({ page }) => {
  await open(page);
  await expect(page.locator('#btn-prev')).toBeDisabled();
  for (const [edad] of VISITAS.slice(1)) {
    await page.locator('#btn-next').click();
    await expect(page.locator('#v-age')).toHaveText(edad);
  }
  await expect(page.locator('#btn-next')).toBeDisabled();
});

test('en un móvil de 320 px no se desborda ninguna visita', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await open(page);
  for (const [edad] of VISITAS) {
    await ver(page, edad);
    expect(await page.evaluate(() => document.documentElement.scrollWidth), edad).toBeLessThanOrEqual(320);
  }
});
