import { test, expect } from '@playwright/test';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

const URL_PAGE = pathToFileURL(path.resolve('_site/solidos-agua.html')).href;
const AEP = 'https://static.aeped.es/recomendaciones_aep_sobre_alimentacio_n_complementaria_nov2018_v3_final_0d83dbbd5a.pdf';

async function open(page) {
  // Bloquea Analytics y fuentes: los tests no deben contar como visitas en GA4.
  await page.route(/googletagmanager\.com|google-analytics\.com|fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await page.goto(URL_PAGE, { waitUntil: 'domcontentloaded' });
}
const txt = async (page, sel) => (await page.locator(sel).innerText()).replace(/\s+/g, ' ').trim();
const fijar = (page, m) => page.evaluate(x => { ageIdx = x; render(); }, m);

test('etapas contiguas de 0 a 24 meses, sin huecos ni solapes', async ({ page }) => {
  await open(page);
  const r = await page.evaluate(() => ({
    ids: STAGES.map(s => `${s.monthStart}-${s.monthEnd}`),
    fallos: Array.from({ length: 25 }, (_, m) => m).filter(m => { const s = getStage(m); return !(m >= s.monthStart && m <= s.monthEnd); }),
  }));
  expect(r.ids).toEqual(['0-3', '4-5', '6-6', '7-8', '9-11', '12-24']);
  expect(r.fallos).toEqual([]);
});

test('yogur y queso: no antes de los 9 meses, sí desde los 9 (coherente con alimentos-edad)', async ({ page }) => {
  await open(page);
  const r = await page.evaluate(() => ({
    a8: getStage(8).nuevo.join(' '),
    a9: getStage(9).nuevo.join(' '),
    a7: getStage(7).nuevo.join(' '),
  }));
  expect(r.a7).not.toMatch(/yogur|queso|pescado|carne roja/i);
  expect(r.a8).not.toMatch(/yogur|queso/i);
  expect(r.a9).toMatch(/yogur natural y queso/i);
  await fijar(page, 6);
  expect(await txt(page, '#new-pills')).toMatch(/Pescado y marisco/);
});

// Agua: AEPap (menores de 6 meses) y AAP (4-8 onzas de 6 a 12 meses, 8-32 de 12 a 24; 30 ml por onza). Comidas: OMS (6-8 y 9-23 meses).
const AL_DIA = [
  [0, 'No necesita', 'Ninguna'], [3, 'No necesita', 'Ninguna'], [4, 'No necesita', 'Aún no'], [5, 'No necesita', 'Aún no'],
  [6, '120–240 ml', '2–3 comidas'], [8, '120–240 ml', '2–3 comidas'],
  [9, '120–240 ml', '3–4 comidas'], [11, '120–240 ml', '3–4 comidas'],
  [12, '240–960 ml', '3–4 comidas'], [23, '240–960 ml', '3–4 comidas'], [24, '240–960 ml', 'Como la familia'],
];
test('agua y comidas al día según la edad', async ({ page }) => {
  await open(page);
  for (const [m, agua, comidas] of AL_DIA) {
    await fijar(page, m);
    expect(await txt(page, '.dia-agua .dia-valor'), `agua, ${m} meses`).toBe(agua);
    expect(await txt(page, '.dia-comidas .dia-valor'), `comidas, ${m} meses`).toBe(comidas);
    if (m < 6) expect(await txt(page, '#stage-card'), `${m} meses`).not.toMatch(/\d\s*ml/);
  }
  await fijar(page, 9);
  expect(await txt(page, '.dia-comidas .dia-nota')).toContain('1–2 tentempiés');
  await fijar(page, 18);
  expect(await txt(page, '#water-note')).toContain('cuenta de babyFAQ');
});

test('móvil: agua y comidas se ven sin bajar al abrir la página', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page);
  const caja = await page.locator('.dia-grid').boundingBox();
  expect(caja.y + caja.height).toBeLessThan(844);
  await page.setViewportSize({ width: 320, height: 700 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});

test('selector de edad: nombre de etapa y bloque de alérgenos', async ({ page }) => {
  await open(page);
  await fijar(page, 6);
  expect(await txt(page, '#st-name')).toBe('Inicio de la alimentación complementaria');
  await expect(page.locator('#block-allergen')).toBeVisible();
  await fijar(page, 9);
  expect(await txt(page, '#st-name')).toBe('Trozos y nuevos lácteos');
  await expect(page.locator('#block-allergen')).toBeHidden();
  await fijar(page, 24);
  expect(await txt(page, '#age-sub')).toContain('2 años');
});

test('sin textos ni cifras retiradas, ni en la página ni en los datos', async ({ page }) => {
  await open(page);
  const body = (await page.locator('body').innerText()).replace(/\s+/g, ' ');
  const datos = await page.evaluate(() => JSON.stringify(STAGES));
  const re = /ESPGHAN|AESAN|botulismo|hiponatremia|amilasa|contraindicado|3-5 días|3–5 días|20-30 veces|ml\/día|cacahuete|sésamo|doblado el peso|mira el plato/i;
  expect(body).not.toMatch(re);
  expect(datos).not.toMatch(re);
});

test('página: fuentes enlazadas una vez, revisión, FAQ idéntica al JSON-LD y botones con aria-label', async ({ page }) => {
  await open(page);
  for (const h of [AEP, 'who.int/es/news-room', 'PSI-Alimentacion-de-6-a-24-meses.pdf', 'puede-beber-agua-mi-bebe', 'Recommended-Drinks-for-Young-Children', 'Choose-Water-for-Healthy-Hydration'])
    expect(await page.locator(`a[href*="${h}"]`).count(), h).toBe(1);
  const body = (await page.locator('body').innerText()).replace(/\s+/g, ' ');
  expect(body).toContain('Última revisión: 30 de diciembre de 2026');
  expect(body).toContain('No sustituye');
  expect(body).toContain('fuente estadounidense, no normativa española');
  expect(await page.locator('button:not([aria-label])').count()).toBe(0);
  const faq = await page.evaluate(() => {
    const d = [...document.querySelectorAll('script[type="application/ld+json"]')].map(s => JSON.parse(s.textContent)).find(x => x['@type'] === 'FAQPage');
    return d.mainEntity.map(q => ({ q: q.name, a: q.acceptedAnswer.text }));
  });
  const visibles = await page.locator('.faq-item').evaluateAll(els => els.map(e => ({ q: e.querySelector('h3').innerText.trim(), a: e.querySelector('p').innerText.trim() })));
  expect(visibles).toEqual(faq);
});

test('mantener pulsado el selector de edad lo acelera', async ({ page }) => {
  await open(page);
  await fijar(page, 0);
  const box = await page.locator('#age-plus').boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(1500);
  await page.mouse.up();
  expect(parseInt(await page.locator('#age-val').innerText(), 10)).toBeGreaterThan(5);
});
