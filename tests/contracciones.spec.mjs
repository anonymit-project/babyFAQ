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

test('sin aviso ni colores de alerta con menos de 1 hora de registro, aunque el patrón sea frecuente', async ({ page }) => {
  await open(page);
  const t0 = Date.now() - 3600000;
  await poner(page, Array.from({ length: 6 }, (_, i) => ({ start: t0 + i * 240000, end: t0 + i * 240000 + 70000, duration: 70, interval: i ? 240 : null })));
  expect(await txt(page, '#statAvgInt')).toBe('4m 0s');
  expect(await page.locator('.aviso-card, .status-card').count()).toBe(0);
  expect(await page.locator('.interval-alert, .interval-warn, .interval-ok').count()).toBe(0);
  const body = (await page.locator('body').innerText()).replace(/\s+/g, ' ');
  expect(body).not.toMatch(/Ve al hospital ahora|continúa en casa|Patrón regular|Patrón avanzando|Esperando datos/i);
});

// n contracciones cada `min` minutos; la última empezó hace `hace` minutos.
const serie = (min, n, hace = 0) => Array.from({ length: n }, (_, i) => {
  const start = Date.now() - hace * 60000 - (n - 1 - i) * min * 60000;
  return { start, end: start + 50000, duration: 50, interval: i ? min * 60 : null };
});
const aviso = page => page.locator('.aviso-card');

test('aviso: umbrales de la Junta según sea o no el primer parto', async ({ page }) => {
  await open(page);
  const casos = [
    // parto, minutos entre contracciones, nº, ¿avisa?
    ['si', 5, 13, true], ['si', 5, 12, false], ['si', 6, 30, false], ['si', 10, 20, false],
    ['no', 10, 7, true], ['no', 10, 6, false], ['no', 11, 20, false], ['no', 5, 13, true],
  ];
  for (const [parto, min, n, si] of casos) {
    await page.evaluate(p => setParto(p), parto);
    await poner(page, serie(min, n));
    expect(await aviso(page).count(), `${parto}, cada ${min} min, ${n} contracciones`).toBe(si ? 1 : 0);
  }
});

test('aviso: texto, acción y datos del registro', async ({ page }) => {
  await open(page);
  await page.click('#partoSi');
  await poner(page, serie(5, 14));
  const t = await txt(page, '.aviso-card');
  for (const s of ['Tu registro alcanza la referencia para ir al hospital', 'Llama ahora a tu hospital o a tu matrona', 've al hospital',
    'cada 5 minutos de media durante 1 h 5 min', 'Junta de Andalucía', 'cada 5 minutos durante 1 o 2 horas si es tu primer parto']) expect(t, s).toContain(s);
  expect(t).not.toContain('cada 10 minutos');
  await page.click('#partoNo');
  expect(await txt(page, '.aviso-card')).toContain('cada 10 minutos durante 1 o 2 horas si no es tu primer parto');
});

test('aviso sin contestar la pregunta: también sale, y a los 10 minutos dice para quién vale', async ({ page }) => {
  await open(page);
  await poner(page, serie(10, 7));
  expect(await txt(page, '.aviso-card')).toContain('Si ya has tenido algún parto, tu registro alcanza');
  await poner(page, serie(5, 13));
  expect(await txt(page, '.aviso-card h2')).toBe('Tu registro alcanza la referencia para ir al hospital');
});

test('aviso: aguanta un olvido, no une tramos separados y no desaparece si luego se espacian', async ({ page }) => {
  await open(page);
  await page.click('#partoSi');
  const olvido = serie(4, 18); olvido.splice(8, 1);
  await poner(page, olvido);
  expect(await aviso(page).count()).toBe(1);
  await poner(page, [...serie(3, 8, 60), ...serie(3, 8)]);
  expect(await aviso(page).count()).toBe(0);
  await poner(page, [...serie(5, 13, 60), ...serie(30, 2)]);
  expect(await aviso(page).count()).toBe(1);
  await page.click('.clear-btn');
  expect(await aviso(page).count()).toBe(0);
});

test('aviso con datos de hace más de 12 horas: lo dice', async ({ page }) => {
  await open(page);
  await page.click('#partoSi');
  await poner(page, serie(5, 13, 13 * 60));
  expect(await txt(page, '.aviso-card')).toContain('hace más de 12 horas');
});

test('contracciones cada 3 minutos: el registro llega a cubrir 1 hora y avisa', async ({ page }) => {
  await open(page);
  await page.click('#partoSi');
  await poner(page, serie(3, 20, 3));
  expect(await aviso(page).count()).toBe(0); // 57 minutos
  await page.evaluate(() => { toggleContraction(); toggleContraction(); });
  await expect(aviso(page)).toBeVisible();
  expect(await txt(page, '#statCount')).toBe('21');
  expect(await page.locator('#historyBody tr').count()).toBe(20);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(aviso(page)).toBeVisible();
  await expect(page.locator('#partoSi')).toHaveAttribute('aria-pressed', 'true');
});

test('sin aviso, la página nunca invita a esperar y manda al hospital por las otras señales', async ({ page }) => {
  await open(page);
  const h = await txt(page, '.hint-card');
  for (const s of ['no significa que puedas esperar', 'Ve al hospital sin esperar al aviso', 'rompes aguas', 'sangras', 'no notas moverse al bebé', '38 °C', 'menos de 37 semanas']) expect(h, s).toContain(s);
  for (const n of [0, 3, 12]) {
    await poner(page, serie(5, n));
    const body = (await page.locator('body').innerText()).replace(/\s+/g, ' ');
    expect(body).not.toMatch(/quédate en casa|puedes esperar en casa|todavía no|aún no es el momento/i);
  }
});

test('en el móvil el contador va antes que la pregunta, y el aviso se ve sin bajar', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await open(page);
  await page.click('#partoSi');
  await poner(page, serie(5, 13));
  await page.evaluate(() => scrollTo(0, 0));
  const y = async s => (await page.locator(s).boundingBox()).y;
  expect(await y('#mainBtn')).toBeLessThan(await y('.aviso-card'));
  expect(await y('.aviso-card')).toBeLessThan(await y('.parto-card'));
  const p = await page.locator('.aviso-card p').first().boundingBox();
  expect(p.y + p.height).toBeLessThan(740);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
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
    'no significa que puedas esperar']) expect(body, s).toContain(s);
  // El rótulo se muestra en mayúsculas por CSS y innerText devuelve el texto ya transformado.
  expect(body).toMatch(/Orientación de babyFAQ, sin respaldo oficial/i);
});

test('página: fuentes enlazadas una vez, revisión, FAQ idéntica al JSON-LD y textos retirados', async ({ page }) => {
  await open(page);
  expect(await page.locator(`a[href="${MSAN}"]`).count()).toBe(1);
  expect(await page.locator(`a[href="${JUNTA}"]`).count()).toBe(1);
  const body = (await page.locator('body').innerText()).replace(/\s+/g, ' ');
  expect(body).toContain('Última revisión: 30 de diciembre de 2026');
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
