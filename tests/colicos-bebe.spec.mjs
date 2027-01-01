import { test, expect } from '@playwright/test';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

async function open(page, f = '_site/colicos-bebe.html') {
  // Bloquea Analytics y fuentes: los tests no deben contar como visitas en GA4.
  await page.route(/googletagmanager\.com|google-analytics\.com|fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await page.goto(pathToFileURL(path.resolve(f)).href, { waitUntil: 'domcontentloaded' });
}

test('7 técnicas con temporizador, rotulado como no oficial', async ({ page }) => {
  await open(page);
  await expect(page.locator('.technique')).toHaveCount(7);
  await expect(page.locator('.timer-circle')).toHaveCount(7);
  await expect(page.locator('.timer-note')).toHaveText(Array(7).fill('Tiempo orientativo de babyFAQ, no oficial'));
  await expect(page.locator('.no-oficial')).toHaveText('Orientación de babyFAQ, no oficial');
});

test('el temporizador cuenta, termina y se puede volver a iniciar', async ({ page }) => {
  await page.clock.install();
  await open(page);
  await page.locator('#tech-3 .technique-header').click();
  await page.locator('#startbtn-3').click();
  await page.clock.runFor(30_000);
  await expect(page.locator('#time-3')).toHaveText('2:30');
  await page.clock.runFor(150_000);
  await expect(page.locator('#tlabel-3')).toHaveText('¡Listo!');
  await page.locator('#startbtn-3').click();
  await page.clock.runFor(1_000);
  await expect(page.locator('#time-3')).toHaveText('2:59');
});

test('va a la par que llanto-bebe: mismas señales de alarma, con 2 horas sin parar', async ({ page }) => {
  await open(page, '_site/llanto-bebe.html');
  const r112 = await page.locator('#rf-112 .rf-item').allTextContents();
  const medico = await page.locator('#rf-list .rf-item').allTextContents();
  expect(medico.join()).toContain('sin parar más de 2 horas');
  await open(page);
  await expect(page.locator('#warn-112 .warn-item')).toHaveText(r112);
  await expect(page.locator('#warn-list .warn-item')).toHaveText(medico);
  await expect(page.locator('.tech-note').first()).toContainText('más de 2 horas llorando sin parar');
});

test('va a la par que bano-bebe: agua a 36–38 °C', async ({ page }) => {
  await open(page);
  await expect(page.locator('#tech-5')).toContainText('36–38 °C');
  await expect(page.locator('#tech-5')).toContainText('No lo sueltes ni lo dejes solo');
});

test('no vuelven los datos retirados', async ({ page }) => {
  await open(page);
  const html = await page.content();
  for (const t of ['más de 3 horas sin', '10–40', 'siempre desaparece solo</strong> hacia las', 'más efectiva', 'muy efectivo', 'vestibular', 'sincroniza', '20–30 minutos', '2–3 minutos', '12 y las 16', 'microbiota', 'Aerored', '37°C'])
    expect(html).not.toContain(t);
});
