import { test, expect } from '@playwright/test';
import { existsSync, readFileSync, readdirSync } from 'node:fs';

// Tipos de letra servidos desde babyfaq.es, no desde Google (D117a). Lee también _site: construir antes con Eleventy.
const paginas = [
  ...readdirSync('.').filter(f => f.endsWith('.html') && !existsSync(`_site/${f}`)),
  ...readdirSync('_site').filter(f => f.endsWith('.html')).map(f => `_site/${f}`),
];
const hojas = ['fonts/letras.css', 'fonts/letras-opsz.css'];

test('ninguna página pide letras a Google y todas cargan una hoja propia', () => {
  expect(paginas.length).toBeGreaterThan(40);
  const fallan = paginas.filter(p => {
    const html = readFileSync(p, 'utf8');
    return /fonts\.(googleapis|gstatic)/.test(html) || !/href="\/fonts\/letras(-opsz)?\.css"/.test(html);
  });
  expect(fallan).toEqual([]);
  expect(readFileSync('sw.js', 'utf8')).not.toMatch(/fonts\.(googleapis|gstatic)/);
});

test('los ficheros de letra existen, llevan su licencia y se publican', () => {
  const usados = hojas.flatMap(h => [...readFileSync(h, 'utf8').matchAll(/url\((\/[^)]+)\)/g)].map(m => m[1]));
  const precache = [...readFileSync('sw.js', 'utf8').matchAll(/'(\/fonts\/[^']+)'/g)].map(m => m[1]);
  expect(usados.length).toBeGreaterThan(0);
  expect([...usados, ...precache].filter(u => !existsSync(u.slice(1)))).toEqual([]);
  for (const f of ['fonts/OFL-DMSans.txt', 'fonts/OFL-Fraunces.txt']) expect(readFileSync(f, 'utf8')).toContain('SIL OPEN FONT LICENSE');
  expect(readFileSync('.github/workflows/pages.yml', 'utf8')).toContain('cp -r fonts _site/fonts');
});

test('el navegador carga las letras propias', async ({ page }) => {
  await page.route('**/*', r => {
    const u = new URL(r.request().url());
    const f = u.pathname.slice(1);
    if (u.hostname !== 'babyfaq.es') return r.abort();
    if (f.startsWith('fonts/')) return r.fulfill({ contentType: f.endsWith('.css') ? 'text/css' : 'font/woff2', body: readFileSync(f) });
    if (f.endsWith('.html')) return r.fulfill({ contentType: 'text/html; charset=utf-8', body: readFileSync(existsSync(`_site/${f}`) ? `_site/${f}` : f) });
    return r.fulfill({ status: 404, body: '' });
  });
  for (const f of ['index.html', 'patadas.html', 'dosis-fiebre.html']) {
    await page.goto(`https://babyfaq.es/${f}`);
    const cargadas = await page.evaluate(async () => {
      await document.fonts.ready;
      return [...new Set([...document.fonts].filter(x => x.status === 'loaded').map(x => x.family.replace(/["']/g, '')))].sort();
    });
    expect(cargadas, f).toEqual(['DM Sans', 'Fraunces']);
  }
});
