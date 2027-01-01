import { test, expect } from '@playwright/test';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

// Modo oscuro de las páginas que no son de salud (D119a). Lee _site: construir antes con Eleventy.
const PAGINAS = ['talla-panal', 'talla-zapato', 'tallas-ropa', 'bolsa-hospital', 'juguetes-edad', 'porteo', 'checker-productos', 'privacidad', 'como-verificamos'];

test.use({ viewport: { width: 360, height: 740 } });

async function abrir(page, slug, media) {
  await page.route(/^https?:/, r => r.abort());
  await page.emulateMedia({ reducedMotion: 'reduce', ...media });
  await page.goto(pathToFileURL(path.resolve(`_site/${slug}.html`)).href, { waitUntil: 'load' });
}
const fondo = page => page.evaluate(() => getComputedStyle(document.body).backgroundColor);

// Enseña lo que está plegado y marca cosas, para medir también esos colores
const desplegar = page => page.evaluate(() => {
  document.querySelectorAll('.table-toggle, .check-item:nth-of-type(-n+2), .toy-header, .type-header, .elige-btn:first-child, .age-pill:nth-child(2)').forEach(e => e.click());
  document.querySelectorAll('.full-table, .result-card').forEach(e => e.classList.add('visible'));
  document.querySelectorAll('.change-signal').forEach(e => { e.classList.add('next'); e.textContent ||= 'Cambio de talla'; });
});

// Contraste WCAG de cada texto visible contra lo que tiene detrás (mezclando los fondos transparentes)
const pocoContraste = page => page.evaluate(() => {
  const leer = c => { const [r, g, b, a = 1] = c.match(/[\d.]+/g).map(Number); return [r, g, b, a]; };
  const mezcla = (arriba, abajo) => [0, 1, 2].map(i => arriba[i] * arriba[3] + abajo[i] * (1 - arriba[3]));
  const lum = c => {
    const [r, g, b] = c.map(v => (v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const detras = el => {
    const capas = [];
    for (; el; el = el.parentElement) capas.unshift(leer(getComputedStyle(el).backgroundColor));
    return capas.reduce((abajo, capa) => mezcla(capa, abajo), [255, 255, 255]);
  };
  const malos = [];
  for (const e of document.querySelectorAll('body *')) {
    const texto = [...e.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join('').trim();
    // Los emojis traen su propio color: solo cuentan las letras y los números
    if (!/[\p{L}\p{N}]/u.test(texto) || e.closest('script, style, option') || !e.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) continue;
    const fondo = detras(e);
    const [a, b] = [lum(mezcla(leer(getComputedStyle(e).color), fondo)), lum(fondo)].sort((x, y) => y - x);
    const contraste = Math.round((a + 0.05) / (b + 0.05) * 10) / 10;
    if (contraste < 4.5) malos.push(`${e.tagName.toLowerCase()}.${e.className} «${texto.slice(0, 30)}» ${contraste}`);
  }
  return malos;
});

for (const slug of PAGINAS) {
  test(`${slug}: en modo oscuro el fondo es oscuro y los textos se leen`, async ({ page }) => {
    await abrir(page, slug, { colorScheme: 'dark' });
    expect(await fondo(page)).toBe('rgb(28, 21, 18)');
    const barra = await page.evaluate(() => [...document.querySelectorAll('meta[name="theme-color"]')].find(m => matchMedia(m.media).matches).content);
    expect(barra).toBe('#1c1512');
    expect(await pocoContraste(page)).toEqual([]);
    await desplegar(page);
    expect(await pocoContraste(page)).toEqual([]);
  });

  test(`${slug}: en claro y al imprimir no se aplica el modo oscuro`, async ({ page }) => {
    await abrir(page, slug, { colorScheme: 'light' });
    const claro = await fondo(page);
    expect(claro).not.toBe('rgb(28, 21, 18)');
    await page.emulateMedia({ colorScheme: 'dark', media: 'print' });
    expect(await fondo(page)).toBe(claro);
  });
}
