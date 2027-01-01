import { test, expect } from '@playwright/test';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

const URL_PAGE = pathToFileURL(path.resolve('_site/alimentos-edad.html')).href;
const AEP = 'https://static.aeped.es/recomendaciones_aep_sobre_alimentacio_n_complementaria_nov2018_v3_final_0d83dbbd5a.pdf';
const AESAN = 'https://www.aesan.gob.es/dam/jcr:37655af5-1ba6-4a9e-a756-79a51810aac7/RECOMENDACIONES_consumo_pescado_MERCURIO_AESAN_WEB.pdf';

async function open(page) {
  // Bloquea Analytics y fuentes: los tests no deben contar como visitas en GA4.
  await page.route(/googletagmanager\.com|google-analytics\.com|fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await page.goto(URL_PAGE, { waitUntil: 'domcontentloaded' });
}

const st = (page, nombre, edad) =>
  page.evaluate(([n, a]) => {
    const f = FOODS.find(x => x.n === n);
    if (!f) throw new Error('no existe ' + n);
    return verdict(f, a).st;
  }, [nombre, edad]);

test('la lista tiene más de 200 alimentos, sin nombres repetidos y todos con una regla definida', async ({ page }) => {
  await open(page);
  const r = await page.evaluate(() => ({
    n: FOODS.length,
    repetidos: FOODS.map(f => f.n).filter((n, i, a) => a.indexOf(n) !== i),
    sinRegla: FOODS.filter(f => !RULES[f.r] || (f.x && !RULES[f.x])).map(f => f.n),
  }));
  expect(r.n).toBeGreaterThanOrEqual(200);
  expect(r.repetidos).toEqual([]);
  expect(r.sinRegla).toEqual([]);
});

// [alimento, edad en meses, estado esperado]. Cada fila sale de una regla de la AEP (2018) o de la AESAN (2019).
const CASOS = [
  ['Yogur natural', 6, 'no'], ['Yogur natural', 9, 'ok'],
  ['Queso fresco', 6, 'no'], ['Queso fresco', 12, 'ok'],
  ['Leche de vaca entera', 9, 'no'], ['Leche de vaca entera', 12, 'ok'],
  ['Sal', 6, 'no'], ['Sal', 12, 'caution'], ['Sal', 36, 'caution'],
  ['Miel', 6, 'no'], ['Miel', 12, 'caution'],
  ['Chocolate', 9, 'no'], ['Chocolate', 24, 'caution'],
  ['Chorizo', 9, 'no'],
  ['Acelga', 6, 'no'], ['Acelga', 12, 'caution'], ['Acelga', 36, 'ok'],
  ['Uva', 12, 'caution'], ['Uva', 36, 'ok'],
  ['Palomitas', 24, 'no'], ['Palomitas', 36, 'ok'],
  ['Frutos secos enteros', 12, 'no'], ['Nuez', 36, 'ok'],
  ['Pan', 6, 'ok'], ['Merluza', 6, 'ok'], ['Gamba', 6, 'ok'], ['Zanahoria', 6, 'ok'],
  ['Pez espada', 6, 'no'], ['Pez espada', 36, 'no'], ['Atún rojo', 36, 'no'],
  ['Atún en lata', 6, 'caution'],
  ['Zumo de fruta', 12, 'caution'],
  ['Refresco', 12, 'no'], ['Refresco', 24, 'caution'],
  ['Agua', 6, 'ok'], ['Agua', 12, 'ok'],
  ['Avena', 6, 'ok'], ['Edulcorantes', 6, 'no'], ['Edulcorantes', 12, 'info'],
  ['Queso curado', 12, 'info'], ['Kéfir', 12, 'info'],
];
for (const [n, e, esperado] of CASOS) {
  test(`${n} a ${e} meses → ${esperado}`, async ({ page }) => {
    await open(page);
    expect(await st(page, n, e)).toBe(esperado);
  });
}

test('textos ajustados a la AEP: nitratos, sal, zumos y alergias', async ({ page }) => {
  await open(page);
  const msg = (n, a) => page.evaluate(([x, e]) => verdict(FOODS.find(f => f.n === x), e), [n, a]);
  // El 20 % del plato es del primer año; de 1 a 3 años, una ración al día (p. 9).
  expect((await msg('Acelga', 12)).msg).toContain('una ración al día');
  expect((await msg('Acelga', 12)).msg).not.toContain('20 %');
  expect((await msg('Sal', 36)).msg).toContain('menos de 5 g');
  // La AEP no da una edad para los zumos.
  expect((await msg('Zumo de fruta', 12)).from).toBeNull();
  const body = (await page.locator('body').innerText()).replace(/\s+/g, ' ');
  expect(body).toContain('no hay evidencia de que retrasar');
  expect(body).not.toContain('no previene la alergia');
});

test('buscador: sin tildes, por sinónimo y con edad «Todos» muestra desde cuándo', async ({ page }) => {
  await open(page);
  await page.fill('#search', 'atun');
  expect(await page.locator('.food-name', { hasText: 'Atún rojo' }).count()).toBe(1);
  await page.fill('#search', 'emperador');
  expect(await page.locator('.food-name', { hasText: 'Pez espada' }).count()).toBe(1);
  await page.fill('#search', 'yogur natural');
  const t = (await page.locator('.food-card').first().innerText()).replace(/\s+/g, ' ');
  expect(t).toContain('9 meses');
});

test('la edad cambia el veredicto en pantalla', async ({ page }) => {
  await open(page);
  await page.fill('#search', 'yogur natural');
  await page.click('.age-pill >> text=6 m');
  await expect(page.locator('.food-card').first()).toHaveClass(/status-no/);
  await page.click('.age-pill >> text=9 m');
  await expect(page.locator('.food-card').first()).toHaveClass(/status-ok/);
});

test('búsqueda sin resultados: muestra el texto escrito sin interpretarlo como HTML', async ({ page }) => {
  await open(page);
  await page.fill('#search', '<b>zzz</b>');
  expect(await page.locator('.no-results b').count()).toBe(0);
  expect(await page.locator('.no-results').innerText()).toContain('<b>zzz</b>');
});

test('página: fuentes enlazadas una sola vez, revisión, FAQ idéntica al JSON-LD y textos retirados', async ({ page }) => {
  await open(page);
  expect(await page.locator(`a[href="${AEP}"]`).count()).toBe(1);
  expect(await page.locator(`a[href="${AESAN}"]`).count()).toBe(1);
  const body = (await page.locator('body').innerText()).replace(/\s+/g, ' ');
  expect(body).toContain('Última revisión: 1 de enero de 2027');
  expect(body).toContain('No sustituye');
  expect(body).not.toMatch(/más de 150|botulismo|celiaqu|120 ml|cada 3 días|por la mañana|ESPGHAN|EFSA|\bOMS\b|Salmonella/i);
  expect(await page.locator('button:not([aria-label])').count()).toBe(0);
  const faq = await page.evaluate(() => {
    const d = [...document.querySelectorAll('script[type="application/ld+json"]')].map(s => JSON.parse(s.textContent)).find(x => x['@type'] === 'FAQPage');
    return d.mainEntity.map(q => ({ q: q.name, a: q.acceptedAnswer.text }));
  });
  const visibles = await page.locator('.faq-item').evaluateAll(els => els.map(e => ({ q: e.querySelector('h3').innerText.trim(), a: e.querySelector('p').innerText.trim() })));
  expect(visibles).toEqual(faq);
});
