import { test, expect } from '@playwright/test';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

async function open(page) {
  // Bloquea Analytics y fuentes: los tests no deben contar como visitas en GA4.
  await page.route(/googletagmanager\.com|google-analytics\.com|fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await page.goto(pathToFileURL(path.resolve('_site/control-esfinteres.html')).href, { waitUntil: 'domcontentloaded' });
}
const edad = (page, m) => page.evaluate(n => { ageMonths = n; renderAge(); }, m);
const marca = async (page, n) => { for (let i = 1; i <= n; i++) await page.locator(`#ci-s${i}`).click(); };

test('cada edad da su mensaje, con los cortes de la AEPap (2 y 3 años) y MedlinePlus (4 años)', async ({ page }) => {
  await open(page);
  const casos = { 12: 'Todavía es pronto', 17: 'Todavía es pronto', 18: 'Observa las señales', 23: 'Observa las señales', 24: 'Edad más habitual', 36: 'Edad más habitual', 37: 'Todavía hay margen', 47: 'Todavía hay margen', 48: 'Consulta con el pediatra', 60: 'Consulta con el pediatra' };
  for (const [m, texto] of Object.entries(casos)) {
    await edad(page, +m);
    await expect(page.locator('#rh-label')).toHaveText(texto);
  }
});

test('el resultado depende de las señales y va rotulado como orientación de babyFAQ', async ({ page }) => {
  await open(page);
  await expect(page.locator('.check-item')).toHaveCount(8);
  await expect(page.locator('#result-banner')).toBeHidden();
  const titulos = ['Todavía hay pocas señales', 'Todavía hay pocas señales', 'Va por buen camino', 'Va por buen camino', ...Array(4).fill('¡Parece un buen momento para empezar!')];
  for (let i = 1; i <= 8; i++) {
    await page.locator(`#ci-s${i}`).click();
    await expect(page.locator('#rb-title')).toHaveText(titulos[i - 1]);
    await expect(page.locator('#score-text')).toHaveText(`${i} de 8 señales`);
  }
  await expect(page.locator('.rb-note')).toBeVisible();
  await expect(page.locator('.rb-note')).toContainText('Orientación de babyFAQ, no oficial');
});

test('antes de los 2 años nunca dice que empiece, aunque tenga todas las señales', async ({ page }) => {
  await open(page);
  await marca(page, 8);
  for (const m of [12, 18, 23]) {
    await edad(page, m);
    await expect(page.locator('#result-banner')).toHaveClass(/wait/);
    await expect(page.locator('#rb-desc')).toContainText('esperar a los 2 años, salvo que el niño lo pida');
  }
  await edad(page, 24);
  await expect(page.locator('#result-banner')).toHaveClass(/go/);
  await expect(page.locator('#rb-desc')).toContainText('cacas duras');
});

test('desde los 4 años el resultado siempre recuerda consultar', async ({ page }) => {
  await open(page);
  await edad(page, 48);
  for (let i = 1; i <= 8; i++) {
    await page.locator(`#ci-s${i}`).click();
    await expect(page.locator('#rb-desc')).toContainText('coméntalo también con el pediatra');
  }
  await edad(page, 47);
  await expect(page.locator('#rb-desc')).not.toContainText('ha cumplido 4 años');
});

test.describe('en el móvil', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });
  test('tocar marca la señal una sola vez y deslizar sobre la lista no la marca ni bloquea la página', async ({ page }) => {
    await open(page);
    await page.locator('#ci-s1').tap();
    await expect(page.locator('#ci-s1')).toHaveAttribute('aria-checked', 'true');
    const bloqueado = await page.locator('#ci-s2').evaluate(el => {
      const t = new Touch({ identifier: 1, target: el, clientX: 50, clientY: 50 });
      return !el.dispatchEvent(new TouchEvent('touchstart', { touches: [t], cancelable: true, bubbles: true }));
    });
    expect(bloqueado).toBe(false);
    await expect(page.locator('#ci-s2')).toHaveAttribute('aria-checked', 'false');
  });
});

test('no vuelven los datos retirados', async ({ page }) => {
  await open(page);
  const html = await page.content();
  for (const t of ['vasopresina', '4–8 semanas', '2–4 semanas', '6–12 meses más', 'mayoría de expertos', 'tras una semana', 'hasta los 5–6 años', '6–7 años', 'no pasa nada'])
    expect(html).not.toContain(t);
  await expect(page.locator('.info-wide')).toContainText('Moja la cama con 5 años o más');
});
