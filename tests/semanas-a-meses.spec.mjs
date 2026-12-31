import { test, expect } from '@playwright/test';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

async function open(page, fichero = 'semanas-a-meses.html') {
  // Bloquea Analytics y fuentes: los tests no deben contar como visitas en GA4.
  await page.route(/googletagmanager\.com|google-analytics\.com|fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await page.goto(pathToFileURL(path.resolve(fichero)).href, { waitUntil: 'domcontentloaded' });
}
const ve = (page, w) => page.evaluate(n => { week = n; render(); }, w);

// Mes en el que está cada semana (1–42), contado a mano con meses de 30,4 días.
const MES = [1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 6, 6, 6, 6, 6, 7, 7, 7, 7, 8, 8, 8, 8, 9, 9, 9, 9, 9, 9, 9, 9];

test('cada semana da su mes y su trimestre, arriba y en la tabla', async ({ page }) => {
  await open(page);
  for (let w = 1; w <= 42; w++) {
    await ve(page, w);
    const tri = w < 14 ? 1 : w < 28 ? 2 : 3; // Ministerio de Sanidad: 14 + 0 y 28 + 0
    await expect(page.locator('#res-month')).toHaveText(String(MES[w - 1]));
    await expect(page.locator('#res-tri')).toHaveText(`T${tri}`);
    const fila = page.locator(`#table-body tr[data-week="${w}"] td`);
    await expect(fila.nth(1)).toHaveText(w >= 40 ? '9 cumplidos' : new RegExp(`^${MES[w - 1]}\\.`));
    await expect(fila.nth(2)).toHaveText(`T${tri}`);
  }
});

test('40 semanas son 9 meses y 1 semana, como la regla del Ministerio (9 meses + 7 días)', async ({ page }) => {
  await open(page);
  const casos = { 1: '1 semana', 4: 'casi 1 mes', 5: '1 mes y 1 semana', 9: '2 meses', 13: 'casi 3 meses', 20: '4 meses y 3 semanas', 26: 'casi 6 meses', 39: 'casi 9 meses', 40: '9 meses y 1 semana', 42: '9 meses y 3 semanas' };
  for (const [w, texto] of Object.entries(casos)) {
    await ve(page, +w);
    await expect(page.locator('#summary strong').first()).toHaveText(texto);
  }
  // Con fechas reales: la regla del Ministerio y los 280 días no se separan más de 3 días.
  for (let m = 0; m < 12; m++) {
    const naegele = Date.UTC(2027, m + 9, 1 + 7), d280 = Date.UTC(2027, m, 1 + 280);
    expect(Math.abs(naegele - d280) / 86400000).toBeLessThanOrEqual(3);
  }
  await expect(page.locator('body')).not.toContainText('10.º mes');
});

test('los trimestres coinciden con fecha-parto y tamano-bebe', async ({ page }) => {
  await open(page);
  const aqui = await page.evaluate(() => Array.from({ length: 37 }, (_, i) => getTrimester(i + 4).num));
  await open(page, 'tamano-bebe.html');
  for (let w = 4; w <= 40; w++) {
    await page.evaluate(n => render(n, false), w);
    await expect(page.locator('.t-pill.active')).toHaveAttribute('id', `t${aqui[w - 4]}`);
  }
  await page.clock.setFixedTime(new Date('2027-06-15T10:00:00'));
  await open(page, 'fecha-parto.html');
  for (let w = 4; w <= 40; w++) {
    await page.locator('#lmp-date').fill(new Date(Date.UTC(2027, 5, 15) - w * 7 * 86400000).toISOString().slice(0, 10));
    await expect(page.locator('#sv-tri')).toHaveText(`${aqui[w - 4]}.º`);
  }
});

test('cada semana tiene texto, qué toca ahora y enlace a su fuente', async ({ page }) => {
  await open(page);
  for (let w = 1; w <= 42; w++) {
    await ve(page, w);
    await expect(page.locator('#milestone-text')).toHaveText(/\S.{20,}/);
    await expect(page.locator('#context-note')).toContainText(/Qué toca ahora: .{20,}/);
    const url = w <= 3 ? /medlineplus\.gov/ : w >= 41 ? /sego\.es/ : new RegExp(`/${w <= 12 ? '1st' : w <= 27 ? '2nd' : '3rd'}-trimester/week-${w}/$`);
    await expect(page.locator('#milestone-source')).toHaveAttribute('href', url);
    await expect(page.locator('#move-note')).toBeVisible({ visible: w >= 24 });
  }
  await ve(page, 42);
  await expect(page.locator('#context-note')).toContainText('contacta hoy mismo');
});

test('la barra, los botones y la tabla funcionan', async ({ page }) => {
  await open(page);
  const anchos = () => page.evaluate(() => ['seg1', 'seg2', 'seg3'].map(i => document.getElementById(i).style.width));
  await ve(page, 14); expect(await anchos()).toEqual(['35%', '0%', '0%']);
  await ve(page, 28); expect(await anchos()).toEqual(['35%', '35%', '0%']);
  await ve(page, 42); expect(await anchos()).toEqual(['35%', '35%', '30%']);
  await expect(page.locator('#stat-pct')).toHaveText('100%');
  await page.locator('#week-p').click();
  await expect(page.locator('#week-val')).toHaveText('42');
  await page.locator('#week-m').click();
  await expect(page.locator('#week-val')).toHaveText('41');
  await page.locator('#table-toggle').click();
  await page.locator('#table-body tr[data-week="20"]').click();
  await expect(page.locator('#week-val')).toHaveText('20');
  await expect(page.locator('#stat-days')).toHaveText('140');
});

test('los textos retirados no vuelven', async ({ page }) => {
  await open(page);
  const todo = await page.content();
  for (const t of ['rolados', '10.º', 'Solo el 5%', 'muy altas con cuidados', 'casi maduros', 'riesgo de aborto', 'Término precoz', 'término tardío', 'mes obstétrico', 'www.acog.org', 'mscbs.gob.es', 'who.int/es"']) expect(todo, t).not.toContain(t);
});
