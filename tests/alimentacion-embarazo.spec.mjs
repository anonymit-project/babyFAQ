import { test, expect } from '@playwright/test';
import { pathToFileURL } from 'node:url';
import { readFileSync } from 'node:fs';
import path from 'node:path';

// Alimentos en el embarazo (D137a–D137c). Lee _site: construir antes con Eleventy.
test.use({ viewport: { width: 360, height: 740 } });
test.beforeEach(async ({ page }) => {
  await page.route(/^https?:/, r => r.abort());
  await page.goto(pathToFileURL(path.resolve('_site/alimentacion-embarazo.html')).href, { waitUntil: 'domcontentloaded' });
});
const primera = page => page.locator('.alimento').first();

test('antes de buscar ya dice lo que se evita siempre', async ({ page }) => {
  await expect(page.locator('.vistazo.s-no')).toContainText('Alcohol, pez espada, atún rojo, tiburón (cazón), lucio, hígado');
});

// Búsqueda → color y texto que tiene que salir en la primera tarjeta, abierta
const CASOS = [
  ['jamón serrano', 's-solo', /Solo bien cocinado.*70 °C durante 2 minutos.*También si ya has pasado la toxoplasmosis/s],
  ['JAMON YORK', 's-solo', /Jamón york.*bien caliente o de lata/s],
  ['sushi', 's-no', /Evítalo crudo/], ['ostras', 's-solo', /Solo cocinadas/],
  ['salmón ahumado', 's-solo', /Solo cocinado o en conserva/], ['boquerones en vinagre', 's-no', /Evítalo/],
  ['emperador', 's-no', /Emperador.*también cocinado.*mercurio/s], ['atún rojo', 's-no', /mercurio/], ['cazón', 's-no', /mercurio/], ['lucio', 's-no', /mercurio/],
  ['atún en lata', 's-solo', /4 latas o 2 filetes/], ['salmón', 's-si', /3 y 4 raciones.*no más de 2 de pescado azul/s], ['merluza', 's-si', /poco mercurio/],
  ['hígado', 's-no', /vitamina A/], ['foie', 's-no', /vitamina A/], ['paté', 's-solo', /sin hígado/], ['jabalí', 's-no', /caza/],
  ['brie', 's-solo', /Solo bien cocinado/], ['queso manchego', 's-solo', /leche pasteurizada/], ['queso rallado', 's-solo', /Solo bien cocinado/], ['leche cruda', 's-no', /Evítala/],
  ['mayonesa', 's-solo', /huevo pasteurizado/], ['huevo', 's-si', /bien cuajado/], ['lechuga', 's-si', /bien lavada/], ['ensalada de bolsa', 's-no', /Evítala/],
  ['vino', 's-no', /Evítalo del todo/], ['bebida energética', 's-no', /Evítala/], ['café', 's-solo', /200 mg.*80 mg/s], ['manzanilla', 's-solo', /4 tazas/], ['regaliz', 's-no', /raíz de regaliz/],
  ['anchoas en aceite', 's-info', /no lo nombran/], ['lentejas', 's-si', /conviene comer/],
];
test('cada alimento da su respuesta', async ({ page }) => {
  for (const [q, clase, texto] of CASOS) {
    await page.fill('#buscar', q);
    await expect(primera(page), q).toHaveClass(`alimento ${clase}`);
    await expect(primera(page), q).toHaveAttribute('open', '');
    await expect(primera(page), q).toContainText(texto);
  }
});

test('titula con lo que se ha buscado y entiende plurales, palabras de más y grupos', async ({ page }) => {
  await page.fill('#buscar', 'bogavante');
  await expect(primera(page).locator('.nombre')).toHaveText('Bogavante');
  await page.fill('#buscar', 'salmón a la plancha');
  await expect(primera(page).locator('.nombre')).toHaveText('Salmón');
  await page.fill('#buscar', 'jamones');
  await expect(page.locator('.alimento')).toHaveCount(2);
  await page.fill('#buscar', 'té');
  await expect(page.locator('#resultados')).not.toContainText('Ternera');
  await page.fill('#buscar', 'marisco');
  await expect(page.locator('#resumen')).toContainText('Marisco:');
});

test('si no encaja del todo, primero sale lo que hay que evitar, y cerrado', async ({ page }) => {
  await page.fill('#buscar', 'hígado de cerdo');
  await expect(page.locator('#resumen')).toContainText('lo más parecido');
  await expect(primera(page)).toHaveClass(/s-no/);
  await expect(page.locator('.alimento[open]')).toHaveCount(0);
  await page.fill('#buscar', '<b>xyz</b>');
  await expect(page.locator('#resumen')).toHaveText('No tenemos «<b>xyz</b>» en la lista.');
  await expect(page.locator('#resultados')).toContainText('pasteurizar');
});

test('todos los alimentos tienen grupo, motivo, fuente enlazada y nombre sin repetir', async ({ page }) => {
  const r = await page.evaluate(() => ({
    n: ALIMENTOS.length,
    malos: ALIMENTOS.filter(f => !f.t || !f.por || !f.f || [...f.f].some(x => !FUENTES[x]) || ![...f.f].every(x => document.querySelector(`.sources a[href="${FUENTES[x][1]}"]`)) || /undefined/.test(tarjeta(f, true))).map(f => f.n),
    repes: ALIMENTOS.flatMap(f => f.todos.map(plano)).filter((x, i, a) => a.indexOf(x) !== i),
    matices: Object.keys(MATICES).filter(k => !ALIMENTOS.some(f => f.n === k)),
    sinSalida: ALIMENTOS.filter(f => f.s === 'no' && !f.vez).map(f => f.n),
  }));
  expect(r.n).toBeGreaterThan(180);
  expect(r).toMatchObject({ malos: [], repes: [], matices: [], sinSalida: [] });
});

test('los pescados con mercurio cuadran con alimentos-edad', async ({ page }) => {
  const otra = readFileSync('_site/alimentos-edad.html', 'utf8');
  const nombres = [...otra.matchAll(/'([^'|]+)\|R10a/g)].flatMap(m => m[1].split('~'));
  expect(nombres.length).toBeGreaterThan(3);
  const mal = await page.evaluate(ns => ns.filter(n => { const r = buscar(n); return !r || r.parecido || r.lista[0].regla !== 'mercurio'; }), nombres);
  expect(mal).toEqual([]);
});

test('la cafeína se suma y avisa al llegar a 200 mg y al pasarse', async ({ page }) => {
  const mas = async (n, v) => { for (let i = 0; i < v; i++) await page.getByRole('button', { name: `Añadir ${n}`, exact: true }).click(); };
  const total = page.locator('#total');
  await expect(total).toContainText('200 mg al día');
  await mas('Café expreso', 2);
  await expect(total).toContainText('Unos 160 mg de 200');
  await mas('Cola', 1);
  await expect(total).toContainText('Unos 200 mg: has llegado al límite');
  await mas('Chocolate con leche', 1);
  await expect(total).toContainText('Unos 210 mg: te pasas del límite');
  await expect(total).toHaveClass(/s-no/);
  await page.getByRole('button', { name: 'Quitar Café expreso' }).click();
  await expect(total).toContainText('Unos 130 mg');
});

test('cada grupo se abre, nada se sale de la pantalla y los avisos de «¿ya lo has comido?» están', async ({ page }) => {
  for (const b of await page.locator('#grupos .cat-pill').all()) {
    await b.click();
    await page.evaluate(() => document.querySelectorAll('.alimento').forEach(d => { d.open = true; }));
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  }
  await expect(page.locator('#ya-comido')).toContainText('Con 38 °C o más');
  await expect(page.locator('#ya-comido')).toContainText('90 días');
});

test('en el móvil la respuesta sale en la primera pantalla', async ({ page }) => {
  await page.fill('#buscar', 'jamón serrano');
  const caja = await primera(page).locator('summary').boundingBox();
  expect(caja.y + caja.height).toBeLessThan(640);
});
