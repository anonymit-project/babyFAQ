import { test, expect } from '@playwright/test';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

const URL_PAGE = pathToFileURL(path.resolve('_site/contracciones.html')).href;
const MSAN = 'https://www.sanidad.gob.es/organizacion/sns/planCalidadSNS/pdf/equidad/guiaPracParMujer.pdf';
const JUNTA = 'https://www.juntadeandalucia.es/export/drupaljda/PDF_Cartilla_embarazada_2020.pdf';

async function open(page) {
  // Bloquea Analytics y fuentes: los tests no deben contar como visitas en GA4.
  await page.route(/googletagmanager\.com|google-analytics\.com|fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await page.goto(URL_PAGE, { waitUntil: 'domcontentloaded' });
}
const txt = async (page, sel) => (await page.locator(sel).innerText()).replace(/\s+/g, ' ').trim();
const poner = (page, lista) => page.evaluate(l => { contractions = l; renderAll(); }, lista);

test('estadísticas: nº, duración media e intervalo medio', async ({ page }) => {
  await open(page);
  const t0 = Date.now() - 3600000;
  await poner(page, [
    { start: t0, end: t0 + 60000, duration: 60, interval: null },
    { start: t0 + 300000, end: t0 + 390000, duration: 90, interval: 300 },
    { start: t0 + 720000, end: t0 + 780000, duration: 60, interval: 420 },
  ]);
  expect(await txt(page, '#statCount')).toBe('3');
  expect(await txt(page, '#statAvgDur')).toBe('1m 10s');
  expect(await txt(page, '#statAvgInt')).toBe('6m 0s');
  expect(await page.locator('#historyBody tr').count()).toBe(3);
});

test('sin veredicto automático ni colores de alerta, aunque el patrón sea frecuente', async ({ page }) => {
  await open(page);
  const t0 = Date.now() - 3600000;
  await poner(page, Array.from({ length: 6 }, (_, i) => ({ start: t0 + i * 240000, end: t0 + i * 240000 + 70000, duration: 70, interval: i ? 240 : null })));
  expect(await txt(page, '#statAvgInt')).toBe('4m 0s');
  expect(await page.locator('.status-card').count()).toBe(0);
  expect(await page.locator('.interval-alert, .interval-warn, .interval-ok').count()).toBe(0);
  const body = (await page.locator('body').innerText()).replace(/\s+/g, ' ');
  expect(body).not.toMatch(/Ve al hospital ahora|continúa en casa|Patrón regular|Patrón avanzando|Esperando datos/i);
});

test('registrar una contracción la guarda y sobrevive a recargar', async ({ page }) => {
  await open(page);
  await page.evaluate(() => toggleContraction());
  await page.waitForTimeout(1200);
  await page.evaluate(() => toggleContraction());
  expect(await txt(page, '#statCount')).toBe('1');
  await page.reload({ waitUntil: 'domcontentloaded' });
  expect(await txt(page, '#statCount')).toBe('1');
});

test('«Borrar todo» vacía el registro', async ({ page }) => {
  await open(page);
  const t0 = Date.now() - 600000;
  await poner(page, [{ start: t0, end: t0 + 60000, duration: 60, interval: null }]);
  await page.click('.clear-btn');
  expect(await txt(page, '#statCount')).toBe('—');
  await expect(page.locator('#noHistory')).toBeVisible();
});

test('lista de la Junta de Andalucía atribuida y aviso de fuente autonómica', async ({ page }) => {
  await open(page);
  const body = (await page.locator('body').innerText()).replace(/\s+/g, ' ');
  for (const s of ['Junta de Andalucía', 'rotura de la bolsa de aguas', 'pérdidas de sangre', 'cada 5 minutos durante 1 o 2 horas',
    'cada 10 minutos durante 1 o 2 horas', 'una sola comunidad autónoma', 'dolor de cabeza muy intenso',
    'no decide cuándo ir al hospital']) expect(body, s).toContain(s);
  // El rótulo se muestra en mayúsculas por CSS y innerText devuelve el texto ya transformado.
  expect(body).toMatch(/Orientación de babyFAQ, sin respaldo oficial/i);
});

test('página: fuentes enlazadas una vez, revisión, FAQ idéntica al JSON-LD y textos retirados', async ({ page }) => {
  await open(page);
  expect(await page.locator(`a[href="${MSAN}"]`).count()).toBe(1);
  expect(await page.locator(`a[href="${JUNTA}"]`).count()).toBe(1);
  const body = (await page.locator('body').innerText()).replace(/\s+/g, ' ');
  expect(body).toContain('Última revisión: 13 de diciembre de 2026');
  expect(body).toContain('no sustituye');
  expect(body).not.toMatch(/preeclampsia|desprendimiento|visión borrosa|60 y 90 segundos|30 y 45 segundos|ACOG|\bSEGO\b|\bOMS\b|4-1-1/i);
  expect(await page.locator('button:not([aria-label])').count()).toBe(0);
  const faq = await page.evaluate(() => {
    const d = [...document.querySelectorAll('script[type="application/ld+json"]')].map(s => JSON.parse(s.textContent)).find(x => x['@type'] === 'FAQPage');
    return d.mainEntity.map(q => ({ q: q.name, a: q.acceptedAnswer.text }));
  });
  const visibles = await page.locator('.faq-item').evaluateAll(els => els.map(e => ({ q: e.querySelector('h3').innerText.trim(), a: e.querySelector('p').innerText.trim() })));
  expect(visibles).toEqual(faq);
});
