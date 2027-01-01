import { test, expect } from '@playwright/test';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

const HOY = '2027-06-15T10:00:00';
test.use({ timezoneId: 'Europe/Madrid' }); // con cambios de hora, como en España
async function open(page, hoy = HOY) {
  // Bloquea Analytics y fuentes: los tests no deben contar como visitas en GA4.
  await page.route(/googletagmanager\.com|google-analytics\.com|fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await page.clock.setFixedTime(new Date(hoy));
  await page.goto(pathToFileURL(path.resolve('_site/fecha-parto.html')).href, { waitUntil: 'domcontentloaded' });
}
// Fecha ISO de hace n días respecto a HOY, calculada en UTC (independiente del código de la página).
const hace = n => new Date(Date.UTC(2027, 5, 15) - n * 86400000).toISOString().slice(0, 10);
const poner = (page, iso) => page.locator('#lmp-date').fill(iso);
async function ciclo(page, dias) {
  const boton = page.locator(dias > 28 ? '#cycle-plus' : '#cycle-minus');
  for (let i = 0; i < Math.abs(dias - 28); i++) await boton.click();
  await expect(page.locator('#cycle-val')).toHaveText(String(dias));
}

test('fecha probable de parto: 280 días desde la última regla', async ({ page }) => {
  await open(page);
  // Calculadas a mano: incluyen cambio de año, 29 de febrero de 2028 y cambios de hora.
  for (const [regla, fpp] of [['2027-01-01', 'Viernes, 8 de octubre de 2027'], ['2027-03-10', 'Miércoles, 15 de diciembre de 2027'], ['2027-06-10', 'Jueves, 16 de marzo de 2028']]) {
    await poner(page, regla);
    await expect(page.locator('#fpp-date')).toHaveText(fpp);
  }
});

test('las semanas y los días son exactos los 294 días', async ({ page }) => {
  await open(page);
  // Antes, un redondeo quitaba un día en 4 de cada 10 fechas (8 días salían como 1 semana + 0 días).
  const res = await page.evaluate(fechas => fechas.map(f => {
    document.getElementById('lmp-date').value = f; calculate();
    return [document.getElementById('sv-weeks').textContent, document.getElementById('ss-weeks').textContent, document.getElementById('sv-tri').textContent];
  }), Array.from({ length: 294 }, (_, n) => hace(n)));
  res.forEach(([sem, dias, tri], n) => {
    expect(sem, `día ${n}`).toBe(String(Math.floor(n / 7)));
    expect(dias, `día ${n}`).toBe(`+ ${n % 7} día${n % 7 === 1 ? '' : 's'}`);
    expect(tri, `día ${n}`).toBe(n < 98 ? '1.º' : n < 196 ? '2.º' : '3.º'); // 14 + 0 y 28 + 0, Ministerio de Sanidad
  });
});

test('el ciclo mueve igual la fecha y las semanas: el día de la FPP son 40 semanas', async ({ page }) => {
  for (const c of [21, 28, 35]) {
    await open(page);
    await ciclo(page, c);
    await poner(page, hace(280 + c - 28));
    await expect(page.locator('#fpp-date')).toHaveText('Martes, 15 de junio de 2027');
    await expect(page.locator('#fpp-sub')).toHaveText('Hoy es tu fecha probable de parto');
    await expect(page.locator('#sv-weeks')).toHaveText('40');
    await expect(page.locator('#ss-weeks')).toHaveText('+ 0 días');
    await expect(page.locator('#prog-pct')).toHaveText('100%');
    const nota = page.locator('#week-note');
    if (c === 28) await expect(nota).not.toContainText('Como tu ciclo');
    else await expect(nota).toContainText(c === 35 ? '7 días más tarde' : '7 días antes');
  }
});

test('fechas clave de la SEGO y del Ministerio', async ({ page }) => {
  await open(page);
  await poner(page, '2027-01-01');
  const lista = page.locator('#milestones-list');
  for (const t of ['Del 19 mar. 2027 al 8 abr. 2027', 'Del 7 may. 2027 al 3 jun. 2027', 'Del 27 ago. 2027 al 16 sep. 2027', '9 abr. 2027', '16 jul. 2027']) await expect(lista).toContainText(t);
  await expect(page.locator('#sv-term')).toHaveText('17 sep. 2027 – 22 oct. 2027');
  await expect(lista.locator('.milestone-item:visible')).toHaveCount(10);
});

test('desde la semana 41 avisa y desde la 42 no da por hecho que ha nacido', async ({ page }) => {
  await open(page);
  await poner(page, hace(286));
  await expect(page.locator('#aviso-41')).toBeHidden();
  await expect(page.locator('#cd-title')).toHaveText('Han pasado desde la fecha');
  await poner(page, hace(287));
  await expect(page.locator('#aviso-41')).toContainText('entre la 41 y la 41 + 6');
  await poner(page, hace(293));
  await expect(page.locator('#aviso-41')).toBeVisible();
  await poner(page, hace(294));
  await expect(page.locator('#born-banner')).toContainText('Si sigues embarazada, contacta hoy mismo');
  await expect(page.locator('#born-banner')).not.toContainText('Ya ha nacido');
  for (const id of ['#fpp-hero', '#stats-grid', '#week-card', '#aviso-41', '#milestones-card']) await expect(page.locator(id)).toBeHidden();
  await poner(page, hace(100));
  await expect(page.locator('#fpp-hero')).toBeVisible();
  await expect(page.locator('#born-banner')).toBeHidden();
});

test('sin fecha o con una fecha futura no calcula; de madrugada deja elegir hoy', async ({ page }) => {
  await open(page, '2027-06-15T00:30:00');
  await expect(page.locator('#lmp-date')).toHaveAttribute('max', '2027-06-15');
  await expect(page.locator('#results')).toBeHidden();
  await poner(page, '2027-06-16');
  await expect(page.locator('#results')).toBeHidden();
  await expect(page.locator('#empty-text')).toContainText('todavía no ha llegado');
  await poner(page, '2027-06-15');
  await expect(page.locator('#sv-weeks')).toHaveText('0');
  await expect(page.locator('#wc-desc')).toContainText('todavía no hay embarazo');
});

test('la semana en curso usa el tramo correcto de MedlinePlus', async ({ page }) => {
  await open(page);
  // [días cumplidos, semana en curso, texto]
  for (const [d, sem, t] of [[14, 3, 'cigoto'], [27, 4, 'se implanta'], [28, 5, 'médula espinal'], [48, 7, 'ritmo regular'], [126, 19, 'puede oír'], [238, 35, '2,5 kg'], [280, 41, 'cualquier momento']]) {
    await poner(page, hace(d));
    await expect(page.locator('#wc-num')).toHaveText(String(sem));
    await expect(page.locator('#wc-desc')).toContainText(t);
  }
});

test('avisos de la SEGO, textos retirados y enlaces', async ({ page }) => {
  await open(page);
  const aviso = page.locator('#aviso-urgente');
  for (const t of ['hemorragia', 'pérdida de líquido', 'dolor abdominal intenso', '38 °C', 'dolor de cabeza muy intenso']) await expect(aviso).toContainText(t);
  const html = await page.content();
  for (const t of ['estándar OMS', '5%', 'placenta', 'viabilidad', 'cesárea', 'listo para nacer', 'se considera seguro', 'completamente normales', 'www.aeped.es/"', 'https://sego.es/"']) expect(html, t).not.toContain(t);
  await expect(page.locator('a[href="/como-verificamos.html"]')).toHaveCount(1);
});

test('sin desbordes a 360 px', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await open(page);
  await poner(page, hace(288));
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});
