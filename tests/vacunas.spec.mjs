import { test, expect } from '@playwright/test';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

const URL_PAGE = pathToFileURL(path.resolve('_site/vacunas.html')).href;

async function open(page) {
  // Bloquea Analytics y fuentes: los tests no deben contar como visitas en GA4.
  await page.route(/googletagmanager\.com|google-analytics\.com|fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await page.goto(URL_PAGE, { waitUntil: 'domcontentloaded' });
}

// Transcrito de la tabla del calendario común 2027 (Ministerio de Sanidad), columna a columna. No copiar de la página.
const CALENDARIO = [
  ['Recién nacido', [['Virus respiratorio sincitial (VRS)', '1 dosis'], ['Hepatitis B', 'Solo algunos casos']]],
  ['2 meses', [['Hexavalente', '1.ª dosis'], ['Meningococo B', '1.ª dosis'], ['Neumococo', '1.ª dosis'], ['Rotavirus', '1.ª dosis (oral)']]],
  ['4 meses', [['Hexavalente', '2.ª dosis'], ['Meningococo B', '2.ª dosis'], ['Meningococo C', '1.ª dosis'], ['Neumococo', '2.ª dosis'], ['Rotavirus', '2.ª dosis (oral)']]],
  ['6 meses', [['Neumococo', 'Según la vacuna'], ['Rotavirus', 'Según la vacuna'], ['Gripe', 'Cada temporada']]],
  ['11 meses', [['Hexavalente', '3.ª dosis'], ['Neumococo', 'Refuerzo']]],
  ['12 meses', [['Meningococo B', '3.ª dosis'], ['Meningococo C', '2.ª dosis'], ['Triple vírica', '1.ª dosis']]],
  ['15 meses', [['Varicela', '1.ª dosis']]],
  ['3–4 años', [['Triple vírica', '2.ª dosis'], ['Varicela', '2.ª dosis']]],
  ['6 años', [['Difteria, tétanos, tosferina y polio', 'Refuerzo']]],
  ['12 años', [['Meningococo ACWY', '1 dosis'], ['Virus del papiloma humano', '1 dosis']]],
  ['14 años', [['Tétanos y difteria', 'Refuerzo']]],
];

test('cada edad muestra las vacunas y dosis del calendario común 2027', async ({ page }) => {
  await open(page);
  await expect(page.locator('.age-pill')).toHaveText(CALENDARIO.map(([edad]) => edad));
  for (const [edad, vacunas] of CALENDARIO) {
    await page.getByRole('button', { name: `Ver vacunas: ${edad}`, exact: true }).click();
    const fichas = await page.locator('.vaccine-card').evaluateAll(cs => cs.map(c => [c.querySelector('.vc-name').textContent, c.querySelector('.vc-dose-badge').textContent]));
    expect(fichas, edad).toEqual(vacunas);
  }
});

test('la tabla completa coincide con el calendario común 2027', async ({ page }) => {
  await open(page);
  await page.locator('.table-toggle').click();
  const filas = await page.locator('#sched-table tr').evaluateAll(trs => trs.map(tr => [...tr.children].map(c => c.textContent.trim())));
  expect(filas).toEqual([
    ['Edad', 'VRS', 'Hepatitis B', 'Hexavalente', 'Men B', 'Men C / ACWY', 'Neumococo', 'Rotavirus', 'Gripe', 'Triple vírica', 'Varicela', 'DTPa/VPI o Td', 'Papiloma'],
    ['RN', '1 dosis', '*', '—', '—', '—', '—', '—', '—', '—', '—', '—', '—'],
    ['2 m', '—', '—', 'D1', 'D1', '—', 'D1', 'D1', '—', '—', '—', '—', '—'],
    ['4 m', '—', '—', 'D2', 'D2', 'D1', 'D2', 'D2', '—', '—', '—', '—', '—'],
    ['6 m', '—', '—', '—', '—', '—', 'D3*', 'D3*', 'cada temporada', '—', '—', '—', '—'],
    ['11 m', '—', '—', 'D3', '—', '—', 'R', '—', '—', '—', '—', '—', '—'],
    ['12 m', '—', '—', '—', 'D3', 'D2', '—', '—', '—', 'D1', '—', '—', '—'],
    ['15 m', '—', '—', '—', '—', '—', '—', '—', '—', '—', 'D1', '—', '—'],
    ['3–4 a', '—', '—', '—', '—', '—', '—', '—', '—', 'D2', 'D2', '—', '—'],
    ['6 a', '—', '—', '—', '—', '—', '—', '—', '—', '—', '—', 'R', '—'],
    ['12 a', '—', '—', '—', '—', '1 dosis', '—', '—', '—', '—', '—', '—', '1 dosis'],
    ['14 a', '—', '—', '—', '—', '—', '—', '—', '—', '—', '—', 'R', '—'],
  ]);
});

test('la hepatitis B al nacer es solo para algunos casos', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'Ver vacunas: Recién nacido', exact: true }).click();
  const ficha = page.locator('.vaccine-card', { hasText: 'Hepatitis B' });
  await ficha.click();
  await expect(ficha).toContainText('solo si la madre tiene hepatitis B');
});

test('fiebre por debajo de 3 meses: urgencias en la ficha, en la visita y en las señales de alerta', async ({ page }) => {
  await open(page);
  await expect(page.locator('.visit-sub')).toContainText('si llega a 38 °C hay que ir a urgencias');
  const menb = page.locator('.vaccine-card', { hasText: 'Meningococo B' });
  await menb.click();
  await expect(menb).toHaveAttribute('aria-expanded', 'true');
  await expect(menb).toContainText('menos de 3 meses y llega a 38 °C, acude a urgencias');
  await expect(page.locator('.alarm-list').last()).toContainText('Menor de 3 meses con 38 °C o más: acude a urgencias');
});

test('no quedan datos retirados en la auditoría', async ({ page }) => {
  await open(page);
  let t = await page.locator('body').innerText();
  for (const [edad] of CALENDARIO) {
    await page.getByRole('button', { name: `Ver vacunas: ${edad}`, exact: true }).click();
    t += await page.locator('#results-wrap').textContent();
  }
  for (const s of ['2024', '39,5', '37,5', '>98', '90–95', 'de por vida', 'paracetamol profiláctico', 'Muslo derecho', 'Muslo izquierdo', 'completamente normal', 'undefined']) expect(t, s).not.toContain(s);
});

test('en un móvil de 320 px no se desborda, tampoco con la tabla abierta', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await open(page);
  await page.locator('.table-toggle').click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});
