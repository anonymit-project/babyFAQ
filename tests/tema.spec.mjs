import { test, expect } from '@playwright/test';
import { readFileSync, readdirSync, existsSync } from 'node:fs';

// Botón de sol y luna (D128a). Se sirve la web desde una dirección inventada para que «/tema.js» cargue
// y lo elegido se guarde como en babyfaq.es. Construir antes con Eleventy.
const ORIGEN = 'https://babyfaq.test';
const OSCURO = 'rgb(28, 21, 18)';
const PAGINAS = [...new Set([...readdirSync('_site'), ...readdirSync('.')].filter(f => f.endsWith('.html')))].map(f => f.replace('.html', ''));
const TIPOS = { html: 'text/html', js: 'text/javascript', css: 'text/css' };

async function servir(page) {
  await page.route(/^https?:/, r => {
    const u = new URL(r.request().url());
    const ruta = u.pathname.slice(1);
    const fichero = [`_site/${ruta}`, ruta].find(f => ruta && existsSync(f));
    const tipo = TIPOS[ruta.split('.').pop()];
    if (u.origin !== ORIGEN || !fichero || !tipo) return r.abort();
    return r.fulfill({ contentType: `${tipo}; charset=utf-8`, body: readFileSync(fichero) });
  });
}
const abrir = (page, slug) => page.goto(`${ORIGEN}/${slug}.html`, { waitUntil: 'load' });
const boton = page => page.getByRole('button', { name: 'Modo oscuro' });
const estado = page => page.evaluate(() => ({
  fondo: getComputedStyle(document.body).backgroundColor,
  barra: [...document.querySelectorAll('meta[name="theme-color"]')].find(m => matchMedia(m.media).matches).content,
  esquema: document.querySelector('meta[name="color-scheme"]').content,
}));

test.use({ viewport: { width: 360, height: 740 } });

test('se publica, se guarda sin conexión y va detrás de los estilos de cada página', () => {
  expect(readFileSync('.github/workflows/pages.yml', 'utf8')).toContain('tema.js');
  expect(readFileSync('sw.js', 'utf8')).toContain("'/tema.js'");
  for (const slug of PAGINAS) {
    const html = readFileSync(existsSync(`_site/${slug}.html`) ? `_site/${slug}.html` : `${slug}.html`, 'utf8');
    expect(html.split('<script src="/tema.js"></script>').length, slug).toBe(2);
    expect(html.indexOf('<script src="/tema.js">'), slug).toBeGreaterThan(html.lastIndexOf('</style>', html.indexOf('<body')));
  }
});

for (const slug of PAGINAS) {
  test(`${slug}: el botón cambia de modo y no tapa nada`, async ({ page }) => {
    await servir(page);
    await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
    await abrir(page, slug);
    await expect(boton(page)).toHaveAttribute('aria-pressed', 'false');
    for (const width of [320, 360, 1000]) {
      await page.setViewportSize({ width, height: 740 });
      const tapados = await page.evaluate(() => {
        const b = document.querySelector('.tema').getBoundingClientRect();
        const malos = [];
        const textos = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        for (let n; (n = textos.nextNode());) {
          const el = n.parentElement;
          if (!n.textContent.trim() || el.closest('.tema, script, style') || !el.checkVisibility()) continue;
          const rango = document.createRange();
          rango.selectNodeContents(n);
          if ([...rango.getClientRects()].some(r => r.left < b.right && r.right > b.left && r.top < b.bottom && r.bottom > b.top)) {
            malos.push(n.textContent.trim().slice(0, 40));
          }
        }
        return { malos, dentro: b.left >= 0 && b.right <= document.documentElement.clientWidth && b.height >= 44, sitio: b.left >= 0 && b.right <= document.documentElement.clientWidth ? undefined : [b.left, b.right, b.height, document.documentElement.scrollWidth] };
      });
      expect(tapados, `${width}px`).toEqual({ malos: [], dentro: true });
    }
    await boton(page).click();
    await expect(boton(page)).toHaveAttribute('aria-pressed', 'true');
    expect(await estado(page)).toEqual({ fondo: OSCURO, barra: '#1c1512', esquema: 'dark' });
  });
}

test('sin tocar el botón, sigue el ajuste del móvil, también si cambia con la página abierta', async ({ page }) => {
  await servir(page);
  await page.emulateMedia({ colorScheme: 'dark' });
  await abrir(page, 'fiebre');
  await expect(boton(page)).toHaveAttribute('aria-pressed', 'true');
  expect(await estado(page)).toEqual({ fondo: OSCURO, barra: '#1c1512', esquema: 'light dark' });
  await page.emulateMedia({ colorScheme: 'light' });
  await expect(boton(page)).toHaveAttribute('aria-pressed', 'false');
  expect((await estado(page)).fondo).not.toBe(OSCURO);
});

test('la elección se recuerda en otras páginas, al recargar y manda sobre el móvil', async ({ page }) => {
  await servir(page);
  await page.emulateMedia({ colorScheme: 'dark' });
  await abrir(page, 'index');
  await boton(page).click(); // claro en un móvil en oscuro
  for (const slug of ['fiebre', 'registro-tomas', 'sugerir', 'index']) {
    await abrir(page, slug);
    const e = await estado(page);
    expect(e.fondo, slug).not.toBe(OSCURO);
    expect([e.barra, e.esquema], slug).toEqual(['#fdf6ee', 'light']);
  }
  await boton(page).click();
  await page.emulateMedia({ colorScheme: 'light' });
  await page.reload();
  expect((await estado(page)).fondo).toBe(OSCURO);
  await page.emulateMedia({ media: 'print' }); // al imprimir, siempre en claro y sin botón
  expect((await estado(page)).fondo).not.toBe(OSCURO);
  await expect(boton(page)).toBeHidden();
});

test('la página ya sale en el modo elegido antes de pintarse', async ({ page }) => {
  await servir(page);
  await page.addInitScript(() => {
    localStorage.setItem('babyfaq-tema', 'oscuro');
    new MutationObserver((_, o) => {
      if (!document.body) return;
      window.fondoInicial = getComputedStyle(document.body).backgroundColor;
      o.disconnect();
    }).observe(document, { childList: true, subtree: true });
  });
  await abrir(page, 'fiebre');
  expect(await page.evaluate(() => window.fondoInicial)).toBe(OSCURO);
});

test('si el navegador no deja guardar, el botón funciona igual', async ({ page }) => {
  await servir(page);
  await page.addInitScript(() => Object.defineProperty(window, 'localStorage', { get() { throw new Error('bloqueado'); } }));
  await page.emulateMedia({ colorScheme: 'light' });
  await abrir(page, 'sugerir');
  await boton(page).click();
  expect((await estado(page)).fondo).toBe(OSCURO);
});
