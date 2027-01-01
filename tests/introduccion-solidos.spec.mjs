import { test, expect } from '@playwright/test';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

const URL_PAGE = pathToFileURL(path.resolve('_site/introduccion-solidos.html')).href;
const AEP = 'https://static.aeped.es/recomendaciones_aep_sobre_alimentacio_n_complementaria_nov2018_v3_final_0d83dbbd5a.pdf';
const AESAN = 'https://www.aesan.gob.es/dam/jcr:37655af5-1ba6-4a9e-a756-79a51810aac7/RECOMENDACIONES_consumo_pescado_MERCURIO_AESAN_WEB.pdf';

async function open(page) {
  // Bloquea Analytics y fuentes: los tests no deben contar como visitas en GA4.
  await page.route(/googletagmanager\.com|google-analytics\.com|fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await page.goto(URL_PAGE, { waitUntil: 'domcontentloaded' });
}
const txt = async (page, sel) => (await page.locator(sel).innerText()).replace(/\s+/g, ' ').trim();
const chip = (page, id, inicio) =>
  page.evaluate(([i, n]) => STAGES.find(s => s.id === i).foods.find(f => f.name.startsWith(n))?.type, [id, inicio]);

test('etapas: 4 etapas, sin cifras de cucharadas ni tomas', async ({ page }) => {
  await open(page);
  const r = await page.evaluate(() => ({
    ids: STAGES.map(s => s.id),
    claves: [...new Set(STAGES.flatMap(s => Object.keys(s)))].sort(),
  }));
  expect(r.ids).toEqual(['6m', '7-8m', '9-11m', '12m']);
  expect(r.claves).toEqual(['dia', 'foods', 'icon', 'id', 'label', 'milk', 'sub', 'texture', 'tip', 'title']);
  const todo = await page.evaluate(() => JSON.stringify(STAGES) + JSON.stringify(METHODS));
  expect(todo).not.toMatch(/cucharada|snack|pescado azul|gagging|arcadas|ESPGHAN|\d\s*(?:[–-]\s*\d+\s*)?tomas/i);
});

test('yogur y queso: no a los 7–8 meses y sí a los 9–11 (coherente con alimentos-edad)', async ({ page }) => {
  await open(page);
  expect(await chip(page, '7-8m', 'Yogur')).toBe('no');
  expect(await chip(page, '9-11m', 'Yogur')).toBe('ok');
  expect(await chip(page, '12m', 'Leche de vaca')).toBe('ok');
  expect(await chip(page, '6m', 'Leche de vaca')).toBe('no');
});

test('manzana y zanahoria crudas: no en ninguna etapa (AEP, pp. 7 y 18)', async ({ page }) => {
  await open(page);
  for (const id of ['6m', '7-8m', '9-11m', '12m']) expect(await chip(page, id, 'Manzana y zanahoria crudas'), id).toBe('no');
});

test('pescados con mercurio: evitar hasta los 10 años en todas las etapas, igual que en alimentos-edad (AESAN 2019)', async ({ page, context }) => {
  await open(page);
  for (const id of ['6m', '7-8m', '9-11m', '12m']) {
    const c = await page.evaluate(i => STAGES.find(s => s.id === i).foods.filter(f => /pez espada/i.test(f.name)), id);
    expect(c, id).toEqual([{ name: 'Pez espada, tiburón (cazón, tintorera), atún rojo y lucio: evitar hasta los 10 años', type: 'no' }]);
  }
  expect(await chip(page, '6m', 'Atún: limitar')).toBe('caution');
  await expect(page.locator(`a[href="${AESAN}"]`)).toHaveCount(1);
  const otra = await context.newPage();
  await otra.route(/googletagmanager\.com|google-analytics\.com|fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await otra.goto(pathToFileURL(path.resolve('_site/alimentos-edad.html')).href, { waitUntil: 'domcontentloaded' });
  for (const n of ['Pez espada', 'Tiburón', 'Atún rojo', 'Lucio']) for (const m of [6, 9, 12, 36])
    expect(await otra.evaluate(([x, e]) => verdict(FOODS.find(f => f.n === x), e).st, [n, m]), `${n} a ${m} meses`).toBe('no');
  expect(await otra.evaluate(() => verdict(FOODS.find(f => f.n === 'Atún en lata'), 6).st)).toBe('caution');
});

test('selector de etapa y de método cambian el contenido', async ({ page }) => {
  await open(page);
  await page.locator('#age-nav button', { hasText: '9–11 meses' }).click();
  expect(await txt(page, '#stage-output')).toContain('Yogur natural y queso');
  await page.click('#tab-pure');
  expect(await txt(page, '#method-body')).toMatch(/8[–-]9 meses/);
  await page.click('#tab-blw');
  expect(await txt(page, '#method-body')).toMatch(/posibles ventajas/i);
});

test('página: fuente AEP enlazada una vez, revisión, enlace a primeros auxilios y textos retirados', async ({ page }) => {
  await open(page);
  expect(await page.locator(`a[href="${AEP}"]`).count()).toBe(1);
  expect(await page.locator('a[href="/primeros-auxilios.html"]').count()).toBeGreaterThan(0);
  const body = (await page.locator('body').innerText()).replace(/\s+/g, ' ');
  expect(body).toContain('Última revisión: 1 de enero de 2027');
  expect(body).toContain('No sustituye');
  expect(body).not.toMatch(/amilasa|contraindicado|reflejo de gag|2–3 días|ESPGHAN|presión social|cucharadas/i);
  expect(await page.locator('button:not([aria-label])').count()).toBe(0);
});

test('FAQ visible idéntica al JSON-LD', async ({ page }) => {
  await open(page);
  const faq = await page.evaluate(() => {
    const d = [...document.querySelectorAll('script[type="application/ld+json"]')].map(s => JSON.parse(s.textContent)).find(x => x['@type'] === 'FAQPage');
    return d.mainEntity.map(q => ({ q: q.name, a: q.acceptedAnswer.text }));
  });
  const visibles = await page.locator('.faq-item').evaluateAll(els => els.map(e => ({ q: e.querySelector('h3').innerText.trim(), a: e.querySelector('p').innerText.trim() })));
  expect(visibles).toEqual(faq);
});

test('comidas y agua al día: iguales que en solidos-agua', async ({ page, context }) => {
  await open(page);
  const etapas = await page.evaluate(() => STAGES.map(s => [s.id, s.dia]));
  const otra = await context.newPage();
  await otra.route(/googletagmanager\.com|google-analytics\.com|fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await otra.goto(pathToFileURL(path.resolve('_site/solidos-agua.html')).href, { waitUntil: 'domcontentloaded' });
  const meses = { '6m': [6], '7-8m': [7, 8], '9-11m': [9, 11], '12m': [12] };
  for (const [id, dia] of etapas) for (const m of meses[id]) {
    const [agua, comidas] = await otra.evaluate(x => [getStage(x).agua[0], getStage(x).comidas[0]], m);
    expect(dia, `${id} · agua`).toContain(agua);
    expect(dia, `${id} · comidas`).toContain(comidas);
  }
  await page.locator('#age-nav button', { hasText: '9–11 meses' }).click();
  expect(await txt(page, '.dia-note')).toContain('3–4 comidas al día');
});
