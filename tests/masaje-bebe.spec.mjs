import { test, expect } from '@playwright/test';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

async function open(page) {
  // Bloquea Analytics y fuentes: los tests no deben contar como visitas en GA4.
  await page.route(/googletagmanager\.com|google-analytics\.com|fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await page.goto(pathToFileURL(path.resolve('_site/masaje-bebe.html')).href, { waitUntil: 'domcontentloaded' });
}
const zona = (page, z) => page.locator('.zone-tab', { hasText: z }).click();
const abrir = (page, nombre) => page.locator('.tech-header', { hasText: nombre }).click();

test('avisos de cuándo no dar masaje y de seguridad', async ({ page }) => {
  await open(page);
  for (const t of ['justo después de comer', 'enfermo', 'heridas abiertas', 'prematuro']) await expect(page.locator('#cuandoNo')).toContainText(t);
  for (const t of ['No lo dejes solo', 'solo despierto', 'boca arriba en su cuna']) await expect(page.locator('#seguridad')).toContainText(t);
  await expect(page.locator('.before-card', { has: page.locator('.before-grid') })).toContainText('Al menos 30 min después de comer');
});

test('aceites: ninguno el primer mes, y frutos secos y oliva entre los que se evitan', async ({ page }) => {
  await open(page);
  const fila = t => page.locator('.oil-row', { hasText: t });
  await expect(fila('Primer mes')).toContainText('al menos 1 mes');
  for (const t of ['Almendras', 'Oliva', 'Aceites esenciales']) await expect(fila(t).locator('.oil-icon')).toHaveText('❌');
  await expect(fila('Girasol').locator('.oil-icon')).toHaveText('✅');
});

test('quedarse dormido es señal de parar, no de seguir', async ({ page }) => {
  await open(page);
  await expect(page.locator('.signal-block.no')).toContainText('Se queda dormido');
  await expect(page.locator('.signal-block.yes')).not.toContainText('dormido');
});

test('barriga: los dos trazos de sol y luna van en el sentido del reloj', async ({ page }) => {
  await open(page);
  await zona(page, 'Barriga');
  await abrir(page, 'Sol y luna');
  const pasos = page.locator('.technique.active .step');
  await expect(pasos.nth(0)).toContainText('en el sentido de las agujas del reloj');
  await expect(pasos.nth(1)).toContainText('por la parte de arriba, de izquierda a derecha');
});

test('espalda: siempre despierto, y nunca para dormirlo boca abajo', async ({ page }) => {
  await open(page);
  await zona(page, 'Espalda');
  await abrir(page, 'Olas');
  await expect(page.locator('.technique.active')).toContainText('Boca abajo, solo despierto y contigo al lado');
  await abrir(page, 'Peinado');
  await expect(page.locator('.technique.active')).toContainText('Para dormir, siempre boca arriba');
});

test('no vuelven los textos retirados', async ({ page }) => {
  await open(page);
  const html = await page.content();
  for (const t of ['22–24', 'nervio vago', 'IAIM', 'reflexología', 'hemisferios', 'fórceps', 'inducir el sueño', 'antimicrobianas', 'más respaldo científico', 'craneofacial']) expect(html, t).not.toContain(t);
});

test('el temporizador cuenta, se pausa y se reinicia', async ({ page }) => {
  await page.clock.install();
  await open(page);
  await abrir(page, 'Ordeño indio');
  const t = page.locator('#time-piernas-0');
  await expect(t).toHaveText('3:00');
  await page.locator('#startbtn-piernas-0').click();
  await page.clock.runFor(5000);
  await expect(t).toHaveText('2:55');
  await page.locator('#startbtn-piernas-0').click();
  await page.clock.runFor(5000);
  await expect(t).toHaveText('2:55');
  await page.locator('.technique.active .reset').click();
  await expect(t).toHaveText('3:00');
});

test('todas las técnicas se abren sin desbordar a 360 px ni cortar el texto', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await open(page);
  for (const z of ['Piernas', 'Barriga', 'Espalda', 'Pecho', 'Cara', 'Sesión completa']) {
    await zona(page, z);
    for (let i = 0; i < await page.locator('.technique').count(); i++) {
      await page.locator('.tech-header').nth(i).click();
      await page.waitForTimeout(450);
      expect(await page.evaluate(() => document.documentElement.scrollWidth), `${z} ${i}`).toBeLessThanOrEqual(360);
      expect(await page.locator('.technique.active .tech-body').evaluate(e => e.scrollHeight - e.clientHeight), `${z} ${i}`).toBeLessThanOrEqual(1);
    }
  }
});

test('el selector de zona sale en la primera pantalla del móvil, con los avisos de seguridad encima', async ({ page }) => {
  for (const [width, height] of [[390, 844], [360, 740]]) {
    await page.setViewportSize({ width, height });
    await open(page);
    const caja = sel => page.locator(sel).boundingBox();
    const tabs = await caja('#zone-tabs');
    for (const sel of ['#cuandoNo', '#seguridad']) {
      const b = await caja(sel);
      expect(b.y + b.height, sel).toBeLessThanOrEqual(tabs.y);
    }
    const primera = await page.locator('.tech-header').first().boundingBox();
    expect(primera.y + primera.height, `${width} px`).toBeLessThanOrEqual(height);
    expect((await caja('.before-grid')).y).toBeGreaterThan(tabs.y);
  }
});
