import { test, expect } from '@playwright/test';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

const HORA = 3600000;

async function open(page, sesiones) {
  // Bloquea Analytics y fuentes: los tests no deben contar como visitas en GA4.
  await page.route(/googletagmanager\.com|google-analytics\.com|fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await page.clock.install({ time: new Date('2026-12-30T18:00:00') });
  if (sesiones) await page.addInitScript(s => localStorage.setItem('babyfaq_patadas_v1', JSON.stringify(s)), sesiones);
  await page.goto(pathToFileURL(path.resolve('_site/patadas.html')).href, { waitUntil: 'domcontentloaded' });
}
const toca = async (page, n) => { for (let i = 0; i < n; i++) await page.locator('#tapBtn').click(); };

test('10 movimientos antes de 2 horas: llega a la referencia, sin decir que todo va bien', async ({ page }) => {
  await open(page);
  await toca(page, 9);
  await page.clock.runFor(2 * HORA - 5000);
  await expect(page.locator('#resultCard')).toBeHidden();
  await toca(page, 1);
  await expect(page.locator('#resultTag')).toHaveText('Llega a 10 en 2 horas');
  await expect(page.locator('#resultText')).toContainText('si se mueve menos que otros días, o distinto, llama igualmente');
  await expect(page.locator('#historyList')).toContainText('10 movimientos');
});

test('a las 2 horas con menos de 10 avisa solo, sin tocar nada', async ({ page }) => {
  for (const [n, texto] of [[9, '9 movimientos'], [1, '1 movimiento']]) {
    await open(page);
    await toca(page, n);
    await page.clock.runFor(2 * HORA + 1000);
    await expect(page.locator('#resultTime')).toHaveText(texto);
    await expect(page.locator('#resultTag')).toHaveText('Llama ahora a tu matrona o a la maternidad');
    await expect(page.locator('#resultTag')).toHaveClass(/alert/);
    await expect(page.locator('#tapBtn')).toBeDisabled();
    await expect(page.locator('#historyList')).toContainText(`${texto} ·`);
    await page.evaluate(() => localStorage.clear());
  }
});

test('sin notar ninguno: el tiempo corre desde «Empezar a contar» y a las 2 horas manda al hospital', async ({ page }) => {
  await open(page);
  await page.locator('#startBtn').click();
  await expect(page.locator('#startBtn')).toBeHidden();
  await page.clock.runFor(HORA);
  await expect(page.locator('#timerDisplay')).toHaveText('60:00');
  await expect(page.locator('#timerLeft')).toHaveText('Faltan 1 h para completar las 2 horas.');
  await page.clock.runFor(HORA + 1000);
  await expect(page.locator('#resultTime')).toHaveText('0 movimientos');
  await expect(page.locator('#resultText')).toContainText('ve al hospital');
});

test('un toque después de las 2 horas (móvil bloqueado) no completa los 10', async ({ page }) => {
  await open(page);
  await toca(page, 9);
  // Con el móvil bloqueado el temporizador se para, pero el reloj sigue.
  await page.evaluate(() => clearInterval(timerInterval));
  await page.clock.runFor(3 * HORA);
  await toca(page, 1);
  await expect(page.locator('#resultTime')).toHaveText('9 movimientos');
  await expect(page.locator('#timerDisplay')).toHaveText('120:00');
});

test('deshacer no para el tiempo y «Nueva sesión» lo pone a cero', async ({ page }) => {
  await open(page);
  await toca(page, 1);
  await page.clock.runFor(60000);
  await page.locator('#undoBtn').click();
  await page.clock.runFor(60000);
  await expect(page.locator('#timerDisplay')).toHaveText('02:00');
  await page.locator('#resetBtn').click();
  await expect(page.locator('#timerDisplay')).toHaveText('00:00');
  await expect(page.locator('#startBtn')).toBeVisible();
  await page.clock.runFor(3 * HORA);
  await expect(page.locator('#resultCard')).toBeHidden();
});

test('el historial antiguo, sin número de movimientos, se sigue leyendo', async ({ page }) => {
  await open(page, [{ ms: 65000, tagClass: 'good', ts: 1766000000000 }]);
  await expect(page.locator('#historyList')).toContainText('10 movimientos');
  await expect(page.locator('#historyList')).toContainText('1m 05s');
});

test('el aviso de no contar va antes del contador y no vuelven los textos sin fuente', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page);
  const y = async s => (await page.locator(s).boundingBox()).y;
  expect(await y('#callNow')).toBeLessThan(await y('#tapBtn'));
  await expect(page.locator('#callNow')).toContainText('No te pongas a contar: llama ya');
  await expect(page.locator('#tablaQueHacer')).toContainText('menos de 10 movimientos, consulta');
  await expect(page.locator('#tablaQueHacer')).toContainText('muy rápido o muy fuerte un rato corto');
  const boton = await page.locator('#startBtn').boundingBox();
  expect(boton.y + boton.height).toBeLessThan(844); // el contador entero, en la primera pantalla
  expect(await page.locator('.seo-table-wrap').evaluate(e => e.scrollWidth <= e.clientWidth)).toBe(true); // la columna «Qué hacer» no se corta
  const texto = await page.locator('body').evaluate(b => b.textContent);
  expect(texto).not.toMatch(/algo dulce|Todo bien|actividad normal|muy activo|rutina diaria|espera un poco/i);
  expect(texto).toContain('con un plazo de 12 horas');
});
