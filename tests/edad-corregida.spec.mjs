import { test, expect } from '@playwright/test';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

async function open(page) {
  // Bloquea Analytics y fuentes: los tests no deben contar como visitas en GA4.
  await page.route(/googletagmanager\.com|google-analytics\.com|fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await page.goto(pathToFileURL(path.resolve('_site/edad-corregida.html')).href, { waitUntil: 'domcontentloaded' });
}
const poner = (page, g, m, w = 0) => page.evaluate(([g, m, w]) => { gestWeeks = g; ageMonths = m; ageExtraWeeks = w; render(); }, [g, m, w]);

test('edad corregida con valores esperados', async ({ page }) => {
  await open(page);
  // Primero, el ejemplo de la AAP (semana 32, 4 meses: 2 meses) tal como abre la página.
  await expect(page.locator('#corr-val')).toHaveText('2 meses');
  for (const [g, m, w, esperado, semanas] of [
    [32, 6, 0, '4 meses', 18], // ejemplo de la AEP: aproximadamente 4 meses
    [28, 6, 0, '3m 1sem.', 14],
    [36, 1, 0, '0 sem.', 0], [36, 12, 0, '11 meses', 48], [24, 12, 0, '8m 1sem.', 36], [35, 2, 1, '1 mes', 4],
  ]) {
    await poner(page, g, m, w);
    const v = await page.locator('#corr-val').textContent();
    expect(v, `sem. ${g}, ${m} m`).toBe(esperado);
    await expect(page.locator('#corr-sub')).toContainText(`(${semanas} semanas corregidas`);
  }
});

test('la cuenta es edad menos (40 − semanas) en todas las combinaciones, sin textos rotos', async ({ page }) => {
  await open(page);
  const malos = await page.evaluate(() => {
    const out = [];
    for (let g = 24; g <= 36; g++) for (let m = 0; m <= 30; m++) for (let w = 0; w <= 3; w++) {
      gestWeeks = g; ageMonths = m; ageExtraWeeks = w; render();
      const corr = m * 365.25 / 84 + w - (40 - g);
      const ve = id => document.getElementById(id).style.display !== 'none';
      const caso = `${g}/${m}/${w}`;
      if (ve('notice-preterm') !== corr < 0) out.push(caso + ' aviso semana 40');
      if (ve('notice-exceeded') !== corr > 24 * 365.25 / 84) out.push(caso + ' aviso 2 años');
      if (ve('alert-block') !== corr >= 0) out.push(caso + ' cuándo consultar');
      if (corr < 0 && +document.getElementById('pre-week').textContent !== Math.floor(40 + corr + 1e-6)) out.push(caso + ' semana');
      if (ve('main-results') && !document.getElementById('corr-sub').textContent.startsWith(`(${Math.floor(corr + 1e-6)} ${Math.floor(corr + 1e-6) === 1 ? 'semana corregida' : 'semanas corregidas'}`)) out.push(caso + ' cálculo');
      if (/undefined|NaN|null/.test(document.getElementById('result-card').textContent)) out.push(caso + ' texto');
    }
    return out;
  });
  expect(malos).toEqual([]);
});

test('hitos: el último alcanzado y el siguiente, y cuándo consultar', async ({ page }) => {
  await open(page);
  const t = await page.evaluate(() => [0, 1.9, 2, 5.9, 9, 13, 15, 18, 24].map(m => [(hitosHTML(m).match(/\d+ meses corregidos/g) || []).map(x => parseInt(x)), consultarHTML(m).split('<br>').length]));
  // Señales de la AEP que ya tocan: 3, 6, 9, 12 y dos a los 18 meses, más las dos sin edad y el título.
  expect(t).toEqual([[[2], 1], [[2], 1], [[2, 4], 1], [[4, 6], 4], [[9, 12], 6], [[12, 15], 7], [[15, 24], 7], [[24], 9], [[24], 9]]);
  expect(await page.evaluate(() => CONSULTAR.map(c => c.m))).toEqual([3, 6, 9, 12, 18, 18]);
  await poner(page, 32, 20);
  await expect(page.locator('#alert-block')).toContainText('no camina solo');
  await poner(page, 32, 30); // pasados los 2 años, sigue la lista
  await expect(page.locator('#alert-block')).toContainText('no camina solo');
});

test('grupos de la OMS por semanas', async ({ page }) => {
  await open(page);
  for (const [g, t] of [[24, 'extremo'], [27, 'extremo'], [28, 'Muy'], [31, 'Muy'], [32, 'moderado'], [36, 'moderado']]) {
    await poner(page, g, 6);
    await expect(page.locator('#gest-note'), `${g}`).toContainText(t);
  }
});

test('notas: vacunas sin corregir, alimentos desde los 4 corregidos y percentiles con la edad corregida', async ({ page }) => {
  await open(page);
  await expect(page.locator('#context-note')).toContainText('las vacunas no se corrigen');
  await expect(page.locator('#context-note')).toContainText('pon 2 meses');
  await poner(page, 32, 5, 1);
  await expect(page.locator('#context-note')).toContainText('antes de los 4 meses corregidos');
  await poner(page, 36, 1, 1);
  await expect(page.locator('#context-note')).toContainText('Fenton');
  await poner(page, 28, 1);
  await expect(page.locator('#notice-preterm')).toContainText('semana 32');
  await expect(page.locator('#notice-preterm')).toContainText('2 meses desde que nació');
});

test('los botones cambian el resultado, fuentes y textos retirados', async ({ page }) => {
  await open(page);
  await page.locator('#am-p').click();
  await expect(page.locator('#corr-val')).toHaveText('3 meses');
  await expect(page.locator('.disclaimer a[href="/como-verificamos.html"]')).toBeVisible();
  const texto = await page.locator('body').innerText();
  for (const r of ['postconcepcional', 'diagnósticos erróneos', 'completamente normal', 'Gran prematuro']) expect(texto).not.toContain(r);
  await expect(page.locator('a[href*="prematuros.pdf"]')).toHaveCount(0);
});
