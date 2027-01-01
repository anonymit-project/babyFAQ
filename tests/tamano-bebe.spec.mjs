import { test, expect } from '@playwright/test';
import { pathToFileURL } from 'node:url';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const inv = JSON.parse(readFileSync('data/inventario.json', 'utf8')).herramientas.find(h => h.slug === 'tamano-bebe');

async function open(page, hora = '2026-12-30T18:00:00') {
  // Bloquea Analytics y fuentes: los tests no deben contar como visitas en GA4.
  await page.route(/googletagmanager\.com|google-analytics\.com|fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await page.clock.install({ time: new Date(hora) });
  await page.goto(pathToFileURL(path.resolve('_site/tamano-bebe.html')).href, { waitUntil: 'domcontentloaded' });
  await page.clock.runFor(200);
}
const ve = async (page, w) => { await page.evaluate(n => render(n, false), w); await page.clock.runFor(200); };
const miSemana = async (page, fecha) => {
  await page.locator('#fumDate').fill(fecha);
  await page.locator('.date-jump-btn').click();
  await page.clock.runFor(300);
};

test('cada peso y cada longitud coinciden con su cita de la OMS o del NHS en el inventario', async ({ page }) => {
  await open(page);
  const datos = await page.evaluate(() => WEEKS);
  expect(Object.keys(datos).map(Number)).toEqual(Array.from({ length: 37 }, (_, i) => i + 4));
  for (const [w, d] of Object.entries(datos)) {
    const fila = inv.fuentes.map(f => f.cita_literal_breve.replace(/,/g, '').split(' ').map(Number)).find(c => c.length === 10 && c[0] === +w); // semana, 2,5, 5, 10, 25, 50, 75, 90, 95 y 97,5
    if (+w < 14) expect(d.peso, `semana ${w}`).toBeUndefined();
    else expect(d.peso, `semana ${w}`).toEqual([fila[2], fila[5], fila[8]]);
    const cita = inv.fuentes.find(f => f.fuente_url.endsWith(`/week-${w}/`) && /^[\d.]+(mm|cm) long$/.test(f.cita_literal_breve)).cita_literal_breve;
    const mm = cita.includes('mm') ? parseFloat(cita) : Math.round(parseFloat(cita) * 10);
    expect(d.mm, `semana ${w}`).toBe(mm);
  }
});

test('la longitud y el peso nunca bajan de una semana a la siguiente', async ({ page }) => {
  await open(page);
  const d = await page.evaluate(() => WEEKS);
  for (let w = 5; w <= 40; w++) expect(d[w].mm).toBeGreaterThanOrEqual(d[w - 1].mm);
  for (let w = 15; w <= 40; w++) for (const i of [0, 1, 2]) expect(d[w].peso[i]).toBeGreaterThan(d[w - 1].peso[i]);
});

test('en pantalla: medida, peso con margen, trimestre y enlace del NHS de esa semana', async ({ page }) => {
  await open(page);
  const casos = [
    [4, '2 mm', 'Longitud', 'Desde la semana 14', 'empiezan en la semana 14', 't1', '1st-trimester/week-4/'],
    [13, '7,4 cm', 'De cabeza a nalgas', 'Desde la semana 14', 'empiezan en la semana 14', 't1', '2nd-trimester/week-13/'],
    [19, '15,3 cm', 'De cabeza a nalgas', '272 g', 'entre 223 g y 328 g', 't2', '2nd-trimester/week-19/'],
    [20, '25,6 cm', 'De cabeza a pies', '330 g', 'entre 271 g y 399 g', 't2', '2nd-trimester/week-20/'],
    [28, '37,6 cm', 'De cabeza a pies', '1,19 kg', 'entre 977 g y 1,43 kg', 't3', '3rd-trimester/week-28/'],
    [40, '51,2 cm', 'De cabeza a pies', '3,62 kg', 'entre 2,85 kg y 4,31 kg', 't3', '3rd-trimester/week-40/'],
  ];
  for (const [w, largo, etiqueta, peso, margen, tri, url] of casos) {
    await ve(page, w);
    await expect(page.locator('#metricLength')).toHaveText(largo);
    await expect(page.locator('#metricLengthLabel')).toContainText(etiqueta);
    await expect(page.locator('#metricWeight')).toHaveText(peso);
    await expect(page.locator('#weightRange')).toContainText(margen);
    await expect(page.locator('.t-pill.active')).toHaveAttribute('id', tri);
    await expect(page.locator('#devSource')).toHaveAttribute('href', new RegExp(`${url}$`));
  }
});

test('las frutas siguen, rotuladas como orientación de babyFAQ', async ({ page }) => {
  await open(page);
  await expect(page.locator('.fruit-hint')).toHaveText('Comparación orientativa de babyFAQ');
  const nombres = await page.evaluate(() => Object.values(WEEKS).map(d => d.name));
  expect(new Set(nombres).size).toBe(37);
});

test('desde la semana 24 se dice cuándo llamar si se mueve menos', async ({ page }) => {
  await open(page);
  await ve(page, 23);
  await expect(page.locator('#moveNote')).toBeHidden();
  for (const w of [24, 40]) {
    await ve(page, w);
    await expect(page.locator('#moveNote')).toBeVisible();
    await expect(page.locator('#moveNote')).toContainText('sin esperar a mañana');
  }
});

test('«Mi semana» cuenta semanas cumplidas y avisa si la fecha no encaja', async ({ page }) => {
  await open(page);
  await page.locator('.date-jump-btn').click();
  await expect(page.locator('#weekStatus')).toContainText('Pon primero la fecha');
  await miSemana(page, '2026-08-07'); // 145 días
  await expect(page.locator('#weekStatus')).toHaveText('Estás de 20 semanas y 5 días.');
  await expect(page.locator('#weekNum')).toHaveText('20');
  await miSemana(page, '2026-12-16'); // 14 días
  await expect(page.locator('#weekStatus')).toHaveText('Estás de 2 semanas. Esta guía empieza en la 4.');
  await miSemana(page, '2026-03-18'); // 287 días
  await expect(page.locator('#weekStatus')).toContainText('Estás de 41 semanas. Esta guía llega hasta la 40.');
  await expect(page.locator('#weekNum')).toHaveText('40');
  await miSemana(page, '2025-03-18');
  await expect(page.locator('#weekStatus')).toContainText('Revisa la fecha');
});

test.describe('de madrugada en España', () => {
  test.use({ timezoneId: 'Europe/Madrid' });
  test('a las 00:30 cuenta el día nuevo, también tras el cambio de hora', async ({ page }) => {
    await open(page, '2026-12-29T23:30:00Z'); // 30 de diciembre, 00:30
    await miSemana(page, '2026-08-12'); // 140 días
    await expect(page.locator('#weekStatus')).toHaveText('Estás de 20 semanas.');
    await expect(page.locator('#fumDate')).toHaveAttribute('max', '2026-12-30');
  });
});

test('los textos retirados no vuelven', async ({ page }) => {
  await open(page);
  const todo = await page.content();
  for (const t of ['15–20 %', 'Hadlock', 'listo para nacer', 'pulmones están completamente maduros', '5 %</', 'Solo un 5 %', 'distinguen colores', 'www.sego.es"', 'who.int/es"']) expect(todo, t).not.toContain(t);
});
