import { test, expect } from '@playwright/test';
import { existsSync, readFileSync } from 'node:fs';

// Aviso de datos antiguos (D113a). Lee también _site: construir antes con Eleventy.
const { herramientas } = JSON.parse(readFileSync('data/inventario.json', 'utf8'));
const salud = herramientas.filter(h => h.nivel_riesgo <= 2);
const fichero = f => existsSync(`_site/${f}`) ? `_site/${f}` : f;
const CON_112 = ['cuando-urgencias', 'primeros-auxilios', 'ruido-bebe'];
const CON_CALENDARIO = ['vacunas', 'revisiones-pediatra'];
const anoCalendario = slug => Number(readFileSync(fichero(`${slug}.html`), 'utf8').match(/vigencia\.js" data-calendario="(\d{4})"/)[1]);

// Abre la página como si hoy fuera otro día
async function abrir(page, f, dia) {
  await page.clock.setFixedTime(dia);
  await page.goto(`https://babyfaq.es/${f}`);
}
// Fecha de revisión más n años y los días indicados, a mediodía
function desdeRevision(h, anos, dias = 0) {
  const [a, m, d] = h.ultima_revision.split('-').map(Number);
  return new Date(a + anos, m - 1, d + dias, 12);
}

test.beforeEach(async ({ context }) => {
  await context.route('**/*', r => {
    const u = new URL(r.request().url());
    if (u.hostname !== 'babyfaq.es') return r.abort();
    if (u.pathname === '/vigencia.js') return r.fulfill({ contentType: 'text/javascript', body: readFileSync('vigencia.js') });
    const f = fichero(u.pathname.slice(1));
    if (f.endsWith('.html') && existsSync(f)) return r.fulfill({ contentType: 'text/html; charset=utf-8', body: readFileSync(f) });
    return r.fulfill({ status: 404, body: '' });
  });
});

test('cada página de salud avisa al cumplir 2 años sin revisar, y ni un día antes', async ({ page }) => {
  test.setTimeout(180000);
  const aviso = page.locator('.vigencia');
  for (const h of salud) {
    await abrir(page, h.archivo, desdeRevision(h, 2, -1));
    if (!CON_CALENDARIO.includes(h.slug)) await expect(aviso, h.slug).toHaveCount(0);
    else await expect(aviso, h.slug).not.toContainText('sin revisarse');
    await abrir(page, h.archivo, desdeRevision(h, 2));
    await expect(aviso, h.slug).toHaveCount(1);
    await expect(aviso, h.slug).toBeVisible();
    await expect(aviso, h.slug).toContainText('más de 2 años sin revisarse');
    await expect(aviso, h.slug).toContainText('112');
    // Va arriba, justo después del título; en las páginas de urgencia, después del cartel del 112
    const antes = await aviso.evaluate(a => a.previousElementSibling.tagName === 'HEADER' ? 'título' : a.previousElementSibling.textContent);
    if (CON_112.includes(h.slug)) expect(antes, h.slug).toContain('112');
    else expect(antes, h.slug).toBe('título');
  }
});

test('las páginas con vacunas avisan desde el 1 de enero del año siguiente y enlazan al calendario oficial', async ({ page }) => {
  for (const slug of CON_CALENDARIO) {
    const ano = anoCalendario(slug);
    const aviso = page.locator('.vigencia');
    await abrir(page, `${slug}.html`, new Date(ano, 11, 31, 23, 59));
    await expect(aviso).toHaveCount(0);
    await abrir(page, `${slug}.html`, new Date(ano + 1, 0, 1, 0, 1));
    await expect(aviso).toContainText(`calendario de ${ano}`);
    await expect(aviso).not.toContainText('sin revisarse');
    await expect(aviso.locator('a')).toHaveAttribute('href', /^https:\/\/www\.sanidad\.gob\.es\/.*\/calendario\/home\.htm$/);
  }
});

test('el año del calendario es el mismo en las dos páginas y coincide con su texto', () => {
  expect(anoCalendario('vacunas')).toBe(anoCalendario('revisiones-pediatra'));
  for (const slug of CON_CALENDARIO) expect(readFileSync(fichero(`${slug}.html`), 'utf8')).toContain(`SNS para ${anoCalendario(slug)}`);
});

test('las páginas que no son de salud no avisan nunca', async ({ page }) => {
  for (const f of [...herramientas.filter(h => h.nivel_riesgo === 3).map(h => h.archivo), 'como-verificamos.html', 'privacidad.html', 'index.html']) {
    await abrir(page, f, new Date(2040, 0, 1));
    await expect(page.locator('.vigencia'), f).toHaveCount(0);
  }
});

test('en un móvil de 320 px el aviso no desborda, tampoco con los dos mensajes', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  for (const f of ['vacunas.html', 'revisiones-pediatra.html', 'cuando-urgencias.html', 'primeros-auxilios.html']) {
    await abrir(page, f, new Date(2040, 0, 1));
    const caja = await page.locator('.vigencia').boundingBox();
    expect(caja.x, f).toBeGreaterThanOrEqual(0);
    expect(caja.x + caja.width, f).toBeLessThanOrEqual(320);
  }
});

test('se publica con la web', () => {
  expect(readFileSync('.github/workflows/pages.yml', 'utf8')).toContain('vigencia.js');
});
