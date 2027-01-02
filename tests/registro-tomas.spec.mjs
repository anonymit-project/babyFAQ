import { test, expect } from '@playwright/test';
import path from 'node:path';

// Registro de tomas (D111a–D111c). Lee _site: construir antes con Eleventy.
// Con dirección web y no file://: Chromium a veces pierde localStorage al recargar un fichero local.
const PAGINA = 'http://babyfaq.test/registro-tomas.html';
const servir = page => page.route(/^https?:/, r => r.request().url() === PAGINA ? r.fulfill({ path: path.resolve('_site/registro-tomas.html') }) : r.abort());
const CLAVE = 'babyfaq_tomas_v1';
const MIN = 60000, HORA = 60 * MIN;

test.use({ viewport: { width: 360, height: 740 }, timezoneId: 'Europe/Madrid', locale: 'es-ES' });

const reloj = new Date('2027-01-10T03:20:00+01:00').getTime();
const linea = (tipo, hace, mas = {}) => ({ id: reloj - hace, tipo, hora: reloj - hace, ...mas });

async function abrir(page, lineas) {
  await servir(page);
  await page.clock.install({ time: reloj });
  if (lineas) await page.addInitScript(([k, v]) => { if (localStorage.getItem(k) === null) localStorage.setItem(k, v); }, [CLAVE, JSON.stringify(lineas)]);
  await page.goto(PAGINA, { waitUntil: 'domcontentloaded' });
}
const guardado = page => page.evaluate(k => JSON.parse(localStorage.getItem(k)), CLAVE);
const apuntar = (page, nombre) => page.getByRole('button', { name: `Apuntar ${nombre}`, exact: true }).click();

test('vacío: no guarda nada, lo explica y los botones de pecho se ven sin bajar', async ({ page }) => {
  await abrir(page);
  await expect(page.locator('#ultima-hace')).toHaveText('Sin apuntar');
  await expect(page.locator('#registro')).toContainText('Aquí saldrá');
  await expect(page.locator('#enviar')).toBeDisabled();
  await expect(page.locator('#borrar-todo')).toBeHidden();
  expect(await guardado(page)).toBeNull();
  for (const b of await page.locator('[data-apuntar], #sueno').all()) await expect(b).toBeInViewport({ ratio: 1 });
});

test('un toque apunta la hora y el lado, y sigue ahí al volver', async ({ page }) => {
  await abrir(page);
  await apuntar(page, 'pecho izquierdo');
  await expect(page.locator('#ultima-hace')).toHaveText('Ahora mismo');
  await expect(page.locator('#ultima-que')).toHaveText('Pecho izquierdo · 03:20');
  await page.clock.runFor(125.5 * MIN);
  await expect(page.locator('#ultima-hace')).toHaveText('Hace 2 h 5 min');
  await page.reload();
  await expect(page.locator('#ultima-que')).toHaveText('Pecho izquierdo · 03:20');
  await expect(page.locator('.pecho-izq')).toHaveClass(/es-ultimo/);
  await expect(page.locator('.pecho-der')).not.toHaveClass(/es-ultimo/);
});

test('dos toques seguidos cuentan como uno; en otro botón, no', async ({ page }) => {
  await abrir(page);
  await page.getByRole('button', { name: 'Apuntar pecho derecho' }).dblclick();
  expect(await guardado(page)).toHaveLength(1);
  await apuntar(page, 'pecho izquierdo');
  expect(await guardado(page)).toHaveLength(2);
  await page.clock.runFor(3000);
  await apuntar(page, 'pecho izquierdo');
  expect(await guardado(page)).toHaveLength(3);
});

test('deshacer quita solo lo último y permite volver a apuntar al momento', async ({ page }) => {
  await abrir(page, [linea('der', 3 * HORA)]);
  await apuntar(page, 'pecho izquierdo');
  await page.getByRole('button', { name: 'Deshacer' }).click();
  await expect(page.locator('#ultima-que')).toHaveText('Pecho derecho · 00:20');
  await expect(page.locator('#apuntado')).toBeHidden();
  await apuntar(page, 'pecho izquierdo');
  expect((await guardado(page)).map(l => l.tipo)).toEqual(['der', 'izq']);
});

test('la hora se puede atrasar, pero nunca queda en el futuro', async ({ page }) => {
  await abrir(page);
  await apuntar(page, 'pecho derecho');
  await page.locator('#antes').click();
  await page.locator('#antes').click();
  await expect(page.locator('#apuntado-txt')).toContainText('03:10');
  for (let i = 0; i < 4; i++) await page.locator('#despues').click();
  await expect(page.locator('#apuntado-txt')).toContainText('03:20');
});

test('biberón: cantidad opcional, recupera la anterior y se puede mantener pulsado', async ({ page }) => {
  await abrir(page, [linea('izq', HORA), linea('bib', 4 * HORA, { ml: 90 })]);
  await apuntar(page, 'biberón');
  await expect(page.locator('#ml-val')).toHaveText('Sin cantidad');
  await expect(page.locator('#ultima-mas')).toContainText('Pecho izquierdo: hace 1 h');
  await page.locator('#ml-mas').click();
  await expect(page.locator('#ml-val')).toHaveText('90 ml');
  await page.locator('#ml-mas').dispatchEvent('mousedown', { button: 0 });
  await page.clock.runFor(1000);
  await page.locator('#ml-mas').dispatchEvent('mouseup');
  const ml = (await guardado(page)).at(-1).ml;
  expect(ml).toBeGreaterThanOrEqual(120);
  await page.clock.runFor(2000);
  expect((await guardado(page)).at(-1).ml).toBe(ml);
  await page.locator('#ml-menos').focus();
  await page.keyboard.press('Enter');
  expect((await guardado(page)).at(-1).ml).toBe(ml - 10);
  // Con pecho o pañal no se pide cantidad
  await apuntar(page, 'pañal con pis');
  await expect(page.locator('#fila-ml')).toBeHidden();
});

test('últimas 24 horas: cuenta cada lado, los ml y los pañales, y deja fuera lo anterior', async ({ page }) => {
  await abrir(page, [
    linea('izq', 25 * HORA), linea('izq', 23 * HORA), linea('der', 20 * HORA), linea('izq', 5 * HORA),
    linea('bib', 10 * HORA, { ml: 120 }), linea('bib', 8 * HORA), linea('pis', 9 * HORA), linea('caca', 7 * HORA), linea('ambos', 6 * HORA),
  ]);
  await expect(page.locator('#resumen li')).toHaveText(['Pecho izquierdo2', 'Pecho derecho1', 'Biberones2 (120 ml, 1 sin cantidad)', 'Pañales3 (2 con pis, 2 con caca)']);
});

test('enviar: comparte el resumen de 24 horas y, sin menú, lo copia', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, 'share', { configurable: true, value: async d => { window.enviado = d; } });
    Object.defineProperty(Navigator.prototype, 'clipboard', { get: () => ({ writeText: async t => { window.copiado = t; } }) });
  });
  await abrir(page, [linea('der', 30 * HORA), linea('izq', 5 * HORA), linea('bib', HORA, { ml: 60 })]);
  await page.locator('#enviar').click();
  const esperado = ['Registro de tomas, últimas 24 horas', 'Pecho izquierdo: 1', 'Pecho derecho: 0', 'Biberones: 1 (60 ml)', 'Pañales: 0',
    '', 'sábado, 9 de enero', '22:20 Pecho izquierdo', '', 'domingo, 10 de enero', '02:20 Biberón, 60 ml'].join('\n');
  expect(await page.evaluate(() => window.enviado)).toEqual({ text: esperado });
  await page.evaluate(() => Object.defineProperty(Navigator.prototype, 'share', { value: undefined }));
  await page.locator('#enviar').click();
  await expect(page.locator('#enviar-estado')).toContainText('Resumen copiado');
  expect(await page.evaluate(() => window.copiado)).toBe(esperado);
});

test('corregir una línea: lado, hora y cantidad; no admite horas futuras', async ({ page }) => {
  await abrir(page, [linea('izq', 5 * HORA), linea('der', 2 * HORA)]);
  await page.getByRole('button', { name: 'Corregir: Pecho derecho, 01:20' }).click();
  await page.locator('#ed-hora').fill('2027-01-10T23:00');
  await page.getByRole('button', { name: 'Guardar los cambios' }).click();
  await expect(page.locator('#ed-error')).toContainText('aún no ha llegado');
  await page.locator('#ed-tipo').selectOption('bib');
  await page.locator('#ed-hora').fill('2027-01-09T21:00');
  await page.locator('#ed-ml').fill('80');
  await page.getByRole('button', { name: 'Guardar los cambios' }).click();
  await expect(page.locator('#editor')).toBeHidden();
  const g = await guardado(page);
  expect(g.map(l => [l.tipo, l.ml])).toEqual([['bib', 80], ['izq', undefined]]);
  await expect(page.locator('#ultima-que')).toHaveText('Pecho izquierdo · 22:20 del 9 de enero');
});

test('borrar una línea y borrar todo piden confirmación', async ({ page }) => {
  await abrir(page, [linea('izq', 5 * HORA), linea('der', 2 * HORA)]);
  let aceptar = false;
  page.on('dialog', d => (aceptar ? d.accept() : d.dismiss()));
  await page.locator('#borrar-todo').click();
  expect(await guardado(page)).toHaveLength(2);
  aceptar = true;
  await page.getByRole('button', { name: /^Corregir: Pecho derecho/ }).click();
  await page.getByRole('button', { name: 'Borrar esta línea' }).click();
  expect((await guardado(page)).map(l => l.tipo)).toEqual(['izq']);
  await page.locator('#borrar-todo').click();
  expect(await guardado(page)).toEqual([]);
});

test('lo apuntado en otra pestaña no se pisa', async ({ page, context }) => {
  await abrir(page);
  const otra = await context.newPage();
  await servir(otra);
  await otra.goto(PAGINA);
  await apuntar(page, 'pecho izquierdo');
  await apuntar(otra, 'pecho derecho');
  expect((await guardado(page)).map(l => l.tipo).sort()).toEqual(['der', 'izq']);
});

test('si no se puede guardar, avisa y sigue funcionando', async ({ page }) => {
  await page.addInitScript(() => { Storage.prototype.setItem = () => { throw new Error('lleno'); }; });
  await abrir(page);
  await apuntar(page, 'pecho izquierdo');
  await apuntar(page, 'pañal con caca');
  await expect(page.locator('#aviso-guardar')).toBeVisible();
  await expect(page.locator('.linea')).toHaveCount(2);
});

test('datos dañados o ajenos no rompen la página', async ({ page }) => {
  await abrir(page, [{ tipo: '<img src=x>', hora: 1, id: 1 }, null, { tipo: 'izq' }, linea('der', HORA)]);
  await expect(page.locator('.linea')).toHaveCount(1);
});

test('muestra 3 días y los anteriores al pedirlos', async ({ page }) => {
  await abrir(page, [0, 1, 2, 3, 4].map(d => linea('izq', d * 24 * HORA + HORA)));
  await expect(page.locator('.dia')).toHaveCount(3);
  await expect(page.locator('.dia').nth(0)).toHaveText('Hoy, domingo, 10 de enero');
  await expect(page.locator('.dia').nth(1)).toHaveText('Ayer, sábado, 9 de enero');
  await page.locator('#ver-mas').click();
  await expect(page.locator('.dia')).toHaveCount(5);
  await expect(page.locator('#ver-mas')).toBeHidden();
});

test('no da cifras de tomas o pañales ni consejos de salud (Nivel 3, D111a)', async ({ page }) => {
  await abrir(page);
  const t = (await page.locator('body').innerText()).toLowerCase();
  expect(t).not.toMatch(/\d+\s*[–-]\s*\d+\s*(tomas|pañales|horas)|cada \d+ horas|según la (aap|oms|aep)/);
  expect(t).toContain('no sustituye');
});

test('en un móvil de 320 px no se desborda, tampoco con todo relleno', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await abrir(page, [linea('bib', 3 * HORA, { ml: 120 }), linea('ambos', HORA)]);
  await apuntar(page, 'biberón');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await page.locator('.linea').first().click();
  const caja = await page.locator('#editor').boundingBox();
  expect(caja.x).toBeGreaterThanOrEqual(0);
  expect(caja.x + caja.width).toBeLessThanOrEqual(320);
});

test('duración del pecho: opcional, sobrevive a cerrar la página y se puede quitar', async ({ page }) => {
  await abrir(page);
  await apuntar(page, 'pecho derecho');
  expect((await guardado(page))[0].min).toBeUndefined();
  await page.clock.runFor(14 * MIN);
  await page.reload();
  await page.locator('#termino').click();
  await expect(page.locator('#ultima-que')).toHaveText('Pecho derecho, 14 min · 03:20');
  // Atrasar el principio alarga la toma: el final no cambia
  await page.locator('#antes').click();
  await expect(page.locator('#termino')).toHaveText('Duró 19 min · Quitar');
  await page.locator('#termino').click();
  expect((await guardado(page))[0].min).toBeUndefined();
  await apuntar(page, 'biberón');
  await expect(page.locator('#termino')).toBeHidden();
});

test('la duración se puede poner al corregir, solo en el pecho', async ({ page }) => {
  await abrir(page, [linea('izq', 5 * HORA)]);
  await expect(page.locator('#apuntado')).toBeHidden();
  await page.locator('.linea').click();
  await page.locator('#ed-min').fill('500');
  await page.getByRole('button', { name: 'Guardar los cambios' }).click();
  await expect(page.locator('#ed-error')).toContainText('entre 0 y 180');
  await page.locator('#ed-min').fill('20');
  await page.getByRole('button', { name: 'Guardar los cambios' }).click();
  await expect(page.locator('.linea-que')).toHaveText('Pecho izquierdo, 20 min');
  await page.locator('.linea').click();
  await page.locator('#ed-tipo').selectOption('pis');
  await expect(page.locator('#ed-min-fila')).toBeHidden();
  await page.getByRole('button', { name: 'Guardar los cambios' }).click();
  expect((await guardado(page))[0].min).toBeUndefined();
});

test('el aviso de Safari sale solo en iPhone sin instalar', async ({ page, browser }) => {
  await abrir(page);
  await expect(page.locator('#nota-iphone')).toBeHidden();
  for (const instalada of [false, true]) {
    const c = await browser.newContext({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1' });
    await c.addInitScript(v => Object.defineProperty(navigator, 'standalone', { get: () => v }), instalada);
    const p = await c.newPage();
    await abrir(p);
    await expect(p.locator('#nota-iphone')).toBeVisible({ visible: !instalada });
    await c.close();
  }
});

// Sueño (D130a)
const filaSueno = page => page.locator('#resumen li', { hasText: 'Sueño' });
const guardar = page => page.getByRole('button', { name: 'Guardar los cambios' }).click();

test('sueño: un toque al dormirse y otro al despertar, también cerrando la página', async ({ page }) => {
  await abrir(page, [linea('izq', HORA, { min: 12 }), linea('bib', 4 * HORA, { ml: 90 })]);
  await expect(filaSueno(page)).toHaveCount(0);
  await page.locator('#sueno').dblclick();
  await expect(page.locator('#sueno-que')).toHaveText('Se ha despertado');
  await page.clock.runFor(95 * MIN);
  await expect(page.locator('#sueno-mas')).toHaveText('Duerme desde las 03:20 (1 h 35 min)');
  await expect(filaSueno(page)).toHaveText('Sueño1 h 35 min (1 vez, sigue durmiendo)');
  await page.reload();
  await page.locator('#sueno').click();
  await expect(page.locator('#apuntado-txt')).toHaveText('✓ Ha dormido 1 h 35 min, de 03:20 a 04:55');
  await expect(filaSueno(page)).toHaveText('Sueño1 h 35 min (1 vez)');
  await expect(page.locator('#sueno-que')).toHaveText('Se ha dormido');
  // Lo que ya estaba apuntado sigue igual, y la última toma no es el sueño
  const g = await guardado(page);
  expect(g.slice(0, 2)).toEqual([linea('bib', 4 * HORA, { ml: 90 }), linea('izq', HORA, { min: 12 })]);
  expect(g).toHaveLength(3);
  await expect(page.locator('#ultima-que')).toHaveText('Pecho izquierdo, 12 min · 02:20');
});

test('sueño: cruza la medianoche y solo suma la parte de las últimas 24 horas', async ({ page }) => {
  const sueno = (desde, hasta) => linea('sue', desde, { fin: reloj - hasta });
  await abrir(page, [sueno(40 * HORA, 30 * HORA), sueno(26 * HORA, 22 * HORA), sueno(6 * HORA, HORA)]);
  await expect(filaSueno(page)).toHaveText('Sueño7 h (2 veces)');
  await expect(page.locator('.linea-que').first()).toHaveText('Sueño hasta las 02:20 (5 h)');
  await expect(page.locator('.dia').first()).toHaveText('Ayer, sábado, 9 de enero');
  await page.evaluate(() => Object.defineProperty(Navigator.prototype, 'share', { configurable: true, value: async d => { window.enviado = d.text; } }));
  await page.locator('#enviar').click();
  const t = await page.evaluate(() => window.enviado);
  expect(t).toContain('Sueño: 7 h (2 veces)');
  expect(t).toContain('21:20 Sueño hasta las 02:20 (5 h)');
});

test('sueño: la noche del cambio de hora suma las horas reales', async ({ page }) => {
  await servir(page);
  await page.clock.install({ time: new Date('2027-03-28T08:00:00+02:00') });
  const hora = new Date('2027-03-27T22:00:00+01:00').getTime(), fin = new Date('2027-03-28T07:00:00+02:00').getTime();
  await page.addInitScript(([k, v]) => localStorage.setItem(k, v), [CLAVE, JSON.stringify([{ id: 1, tipo: 'sue', hora, fin }])]);
  await page.goto(PAGINA, { waitUntil: 'domcontentloaded' });
  await expect(filaSueno(page)).toHaveText('Sueño8 h (1 vez)');
});

test('sueño: olvidar el despertar no infla la suma y el botón pide la hora', async ({ page }) => {
  await abrir(page, [linea('sue', 15 * HORA)]);
  await expect(filaSueno(page)).toHaveText('Sueño1 sin hora de despertar');
  await expect(page.locator('#sueno-mas')).toContainText('se durmió a las 12:20 del 9 de enero');
  await page.locator('#sueno').click();
  await expect(page.locator('#ed-error')).toContainText('Pon a qué hora se despertó');
  await expect(page.locator('#ed-tipo-fila')).toBeHidden();
  await guardar(page);
  await expect(page.locator('#editor')).toBeVisible();
  await page.locator('#ed-fin').fill('2027-01-09T14:00');
  await guardar(page);
  await expect(page.locator('#editor')).toBeHidden();
  await expect(filaSueno(page)).toHaveText('Sueño1 h 40 min (1 vez)');
  await page.locator('#sueno').click();
  await expect(page.locator('#sueno')).toHaveClass(/durmiendo/);
});

test('sueño: ajustar el despertar, deshacerlo y volver a abrirlo', async ({ page }) => {
  await abrir(page, [linea('sue', 2 * HORA)]);
  await page.locator('#sueno').click();
  await page.locator('#antes').click();
  await page.locator('#antes').click();
  await expect(page.locator('#apuntado-txt')).toHaveText('✓ Ha dormido 1 h 50 min, de 01:20 a 03:10');
  for (let i = 0; i < 4; i++) await page.locator('#despues').click();
  await expect(page.locator('#apuntado-txt')).toContainText('a 03:20');
  await page.locator('#deshacer').click();
  await expect(page.locator('#sueno')).toHaveClass(/durmiendo/);
  expect((await guardado(page))[0].fin).toBeUndefined();
  // Deshacer el momento de dormirse sí quita la línea
  await page.locator('#sueno').click();
  await page.clock.runFor(3000);
  await page.locator('#sueno').click();
  await page.locator('#deshacer').click();
  expect(await guardado(page)).toHaveLength(1);
  await expect(page.locator('#sueno-que')).toHaveText('Se ha dormido');
});

test('sueño: al corregir no admite horas imposibles ni dos sueños a la vez', async ({ page }) => {
  await abrir(page, [linea('sue', 9 * HORA, { fin: reloj - 7 * HORA }), linea('sue', 3 * HORA)]);
  await page.locator('#sueno').click();
  await page.locator('#otra-hora').click();
  const casos = [
    ['2027-01-10T00:20', '2027-01-10T09:00', 'aún no ha llegado'],
    ['2027-01-10T00:20', '2027-01-10T00:10', 'antes de dormirse'],
    ['2027-01-09T01:00', '2027-01-10T02:00', 'más de 24 horas'],
    ['2027-01-09T19:00', '2027-01-10T02:00', 'Coincide con otro sueño'],
  ];
  for (const [hora, fin, error] of casos) {
    await page.locator('#ed-hora').fill(hora);
    await page.locator('#ed-fin').fill(fin);
    await guardar(page);
    await expect(page.locator('#ed-error')).toContainText(error);
  }
  await page.locator('#ed-hora').fill('2027-01-09T23:50');
  await page.locator('#ed-fin').fill('2027-01-10T02:00');
  await guardar(page);
  await expect(page.locator('#apuntado-txt')).toHaveText('✓ Ha dormido 2 h 10 min, de 23:50 a 02:00');
  await expect(filaSueno(page)).toHaveText('Sueño4 h 10 min (2 veces)');
  // Al corregir una toma siguen saliendo sus campos
  await apuntar(page, 'biberón');
  await page.locator('.linea').first().click();
  await expect(page.locator('#ed-tipo-fila')).toBeVisible();
  await expect(page.locator('#ed-fin-fila')).toBeHidden();
});

// Modo oscuro (D119a): sigue el ajuste del móvil; en claro, todo como antes
const fondo = page => page.evaluate(() => getComputedStyle(document.body).backgroundColor);

// Contraste WCAG de cada texto contra el primer fondo opaco que tiene detrás
const pocoContraste = (page, selectores) => page.evaluate(sels => {
  const rgb = c => c.match(/[\d.]+/g).map(Number);
  const lum = c => {
    const [r, g, b] = rgb(c).map(v => (v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const detras = el => {
    for (; el; el = el.parentElement) {
      const c = getComputedStyle(el).backgroundColor;
      if (rgb(c)[3] !== 0) return c;
    }
  };
  return sels.flatMap(s => [...document.querySelectorAll(s)].filter(e => e.checkVisibility()).map(e => {
    const [a, b] = [lum(getComputedStyle(e).color), lum(detras(e))].sort((x, y) => y - x);
    return { s, contraste: Math.round((a + 0.05) / (b + 0.05) * 10) / 10 };
  })).filter(x => x.contraste < 4.5);
}, selectores);

test('en modo oscuro el fondo es oscuro y los textos se leen', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await abrir(page, [linea('izq', 2 * HORA, { min: 15 }), linea('bib', 5 * HORA, { ml: 90 })]);
  expect(await fondo(page)).toBe('rgb(28, 21, 18)');
  // La barra del navegador, la primera etiqueta que encaja con el ajuste del móvil
  const barra = await page.evaluate(() => [...document.querySelectorAll('meta[name="theme-color"]')].find(m => matchMedia(m.media).matches).content);
  expect(barra).toBe('#1c1512');
  await page.locator('#sueno').click();
  expect(await pocoContraste(page, ['.sueno strong', '.sueno-mas'])).toEqual([]);
  await apuntar(page, 'biberón');
  await expect(page.locator('#apuntado')).toHaveCSS('border-top-color', 'rgb(122, 170, 138)');
  const textos = ['h1', 'h1 em', '.subtitle', '.badge', '.back-link', '.section-label', '#ultima-hace', '.ultima-mas',
    '.pecho span', '.pecho strong', '.otro', '.sueno strong', '.sueno-mas', '.apuntado-txt', '.fila-val', '.boton:not(:disabled)', '.resumen li', '.resumen span',
    '.linea-que', '.linea-hora', '.dia', '.nota', '.compartir button', '.compartir a', '.seo-section p', '.seo-section a', '.disclaimer'];
  expect(await pocoContraste(page, textos)).toEqual([]);
  await page.locator('.linea').first().click();
  expect(await pocoContraste(page, ['dialog h2', 'dialog label', 'dialog select', 'dialog input', 'dialog .boton'])).toEqual([]);
});

test('en modo claro y al imprimir, los colores de siempre', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await abrir(page);
  expect(await fondo(page)).toBe('rgb(253, 246, 238)');
  await page.emulateMedia({ colorScheme: 'dark', media: 'print' });
  expect(await fondo(page)).toBe('rgb(253, 246, 238)');
});
