import { test, expect } from '@playwright/test';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';

// Instalación como app (D89a). Lee también _site: construir antes con Eleventy.
const paginas = [
  ...readdirSync('.').filter(f => f.endsWith('.html') && !existsSync(`_site/${f}`)),
  ...readdirSync('_site').filter(f => f.endsWith('.html')).map(f => `_site/${f}`),
];

test('todas las páginas enlazan el manifest y el icono de iPhone y registran sw.js', () => {
  expect(paginas.length).toBeGreaterThan(40);
  const fallan = paginas.filter(p => {
    const html = readFileSync(p, 'utf8');
    return !['rel="manifest" href="/manifest.json"', 'rel="apple-touch-icon" href="/icons/apple-touch-icon.png"', "serviceWorker.register('/sw.js')"]
      .every(t => html.split(t).length === 2);
  });
  expect(fallan).toEqual([]);
});

test('el manifest tiene iconos PNG de 192 y 512, y cada uno mide lo que dice', () => {
  const m = JSON.parse(readFileSync('manifest.json', 'utf8'));
  for (const i of [...m.icons, ...m.shortcuts.flatMap(s => s.icons)]) {
    const png = readFileSync(`.${i.src}`);
    expect(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`, i.src).toBe(i.sizes);
  }
  expect(m.icons.filter(i => i.purpose === 'any').map(i => i.sizes)).toEqual(['192x192', '512x512']);
});

const portada = `file://${resolve('index.html')}`;
const boton = page => page.getByRole('button', { name: 'Instalar babyFAQ en este dispositivo' });

test('en ordenador, sin aviso del navegador no hay botón; con él, el botón lo abre', async ({ page }) => {
  await page.goto(portada);
  await expect(boton(page)).toBeHidden();
  await page.evaluate(() => {
    const e = new Event('beforeinstallprompt');
    e.prompt = () => { window.abierto = true; };
    window.dispatchEvent(e);
  });
  await boton(page).click();
  expect(await page.evaluate(() => window.abierto)).toBe(true);
  await expect(boton(page)).toBeHidden();
});

test.describe('en iPhone', () => {
  test.use({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1' });

  test('el botón enseña y esconde los pasos', async ({ page }) => {
    await page.goto(portada);
    const pasos = page.locator('#install-ios').getByText('Añadir a pantalla de inicio');
    await expect(pasos).toBeHidden();
    await boton(page).click();
    await expect(pasos).toBeVisible();
    await boton(page).click();
    await expect(pasos).toBeHidden();
  });

  test('ya instalada, no hay botón', async ({ page }) => {
    await page.addInitScript(() => Object.defineProperty(navigator, 'standalone', { get: () => true }));
    await page.goto(portada);
    await expect(boton(page)).toBeHidden();
  });
});

test.describe('en Android', () => {
  test.use({ userAgent: 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36' });

  test('sin aviso del navegador, el botón sale y explica los pasos del menú', async ({ page }) => {
    await page.goto(portada);
    await boton(page).click();
    await expect(page.getByText('Instalar aplicación')).toBeVisible();
    await expect(page.getByText('Compartir')).toBeHidden();
  });

  test('con aviso, el botón lo abre y sigue ahí por si se cancela', async ({ page }) => {
    await page.goto(portada);
    await page.evaluate(() => {
      const e = new Event('beforeinstallprompt');
      e.prompt = () => { window.abierto = true; };
      window.dispatchEvent(e);
    });
    await boton(page).click();
    expect(await page.evaluate(() => window.abierto)).toBe(true);
    await boton(page).click();
    await expect(page.getByText('Instalar aplicación')).toBeVisible();
  });
});
