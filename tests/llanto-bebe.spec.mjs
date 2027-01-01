import { test, expect } from '@playwright/test';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

async function open(page, meses) {
  // Bloquea Analytics y fuentes: los tests no deben contar como visitas en GA4.
  await page.route(/googletagmanager\.com|google-analytics\.com|fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await page.goto(pathToFileURL(path.resolve('_site/llanto-bebe.html')).href, { waitUntil: 'domcontentloaded' });
  if (meses !== undefined) await page.evaluate(m => { ageMonths = m; render(); }, meses);
}
const causa = (page, nombre) => page.locator('.cause-card', { has: page.locator('.cause-name', { hasText: nombre }) });

test('las causas cambian con la edad y se abren al tocarlas', async ({ page }) => {
  await open(page);
  await page.locator('#age-plus').click();
  await expect(page.locator('#age-val')).toHaveText('3');
  const c = causa(page, 'Hambre');
  await expect(c.locator('.cause-detail')).toBeHidden();
  await c.locator('.cause-top').click();
  await expect(c.locator('.cause-detail')).toBeVisible();
  for (const [m, si, no] of [
    [0, ['Hambre', 'Gases', 'Cólico', 'Quiere brazos'], ['Dolor', 'Ansiedad']],
    [4, ['Cólico', 'Dolor'], ['Ansiedad']],
    [5, ['Gases', 'Dolor'], ['Cólico']],
    [12, ['Ansiedad', 'Dolor'], ['Gases', 'Cólico']],
    [36, ['Hambre', 'Está enfermo'], ['Ansiedad']],
  ]) {
    await open(page, m);
    for (const n of si) await expect(causa(page, n), `${n} a los ${m} meses`).toHaveCount(1);
    for (const n of no) await expect(causa(page, n), `${n} a los ${m} meses`).toHaveCount(0);
  }
});

test('el orden y las etiquetas de las causas van rotulados como no oficiales', async ({ page }) => {
  await open(page);
  await expect(page.locator('.causes-note .no-oficial')).toHaveText('Orientación de babyFAQ, no oficial');
});

test('el texto de cada edad sigue a la fuente', async ({ page }) => {
  for (const [m, texto] of [[0, 'entre 1 y 4 horas al día'], [2, 'hacia el mes y medio'], [5, 'Es raro que el cólico dure más allá de los 4 meses'],
    [9, 'hacia los 9 meses'], [17, 'entre los 10 y los 18 meses'], [18, 'entre los 2 y los 4 años']]) {
    await open(page, m);
    await expect(page.locator('#ab-desc')).toContainText(texto);
  }
});

test('la fiebre no se atribuye a los dientes, como en denticion-alivio (AEP)', async ({ page }) => {
  await open(page, 8);
  await expect(causa(page, 'Dolor')).toContainText('Si tiene fiebre, no es por los dientes');
  expect(await page.content()).not.toMatch(/fiebre leve|febrícula/i);
});

test('señales de alarma visibles a cualquier edad, con el 112 aparte', async ({ page }) => {
  for (const m of [0, 36]) {
    await open(page, m);
    await expect(page.locator('#rf-112')).toContainText('Le cuesta respirar');
    await expect(page.locator('#rf-112')).toContainText('No responde');
    const lista = page.locator('#rf-list');
    for (const t of ['menos de 3 meses y 38 °C o más: a urgencias', 'sin parar más de 2 horas', 'más de 8 horas', 'manchas rojas o moradas'])
      await expect(lista).toContainText(t);
  }
  await expect(page.locator('.selfcare-note')).toContainText('Sacudirlo, sí');
});

test('no vuelven los datos retirados', async ({ page }) => {
  await open(page);
  const html = await page.content();
  for (const t of ['17:00', '6–8 horas', 'lóbulo', 'cortisol', 'analgésico', 'burnout', 'reflejo de Moro', 'reflejo calmante', 'semanas 6 y 8', 'cuarto mes', 'mscbs.gob.es'])
    expect(html).not.toContain(t);
});
