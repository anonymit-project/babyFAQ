import { test, expect } from '@playwright/test';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

async function open(page, f = '_site/denticion-alivio.html') {
  // Bloquea Analytics y fuentes: los tests no deben contar como visitas en GA4.
  await page.route(/googletagmanager\.com|google-analytics\.com|fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await page.goto(pathToFileURL(path.resolve(f)).href, { waitUntil: 'domcontentloaded' });
}

test('6 técnicas; las 5 de frío y presión llevan temporizador rotulado como no oficial', async ({ page }) => {
  await open(page);
  await expect(page.locator('.technique')).toHaveCount(6);
  await expect(page.locator('.timer-circle')).toHaveCount(5);
  await expect(page.locator('.timer-note')).toHaveText(Array(5).fill('Tiempo orientativo de babyFAQ, no oficial'));
  await expect(page.locator('.no-oficial')).toHaveText('Orientación de babyFAQ, no oficial');
});

test('el temporizador cuenta, termina y se puede volver a iniciar', async ({ page }) => {
  await page.clock.install();
  await open(page);
  await page.locator('#tech-0 .tech-header').click();
  await page.locator('#startbtn-0').click();
  await page.clock.runFor(30_000);
  await expect(page.locator('#time-0')).toHaveText('1:30');
  await page.clock.runFor(90_000);
  await expect(page.locator('#tunit-0')).toHaveText('¡Listo!');
  await page.locator('#startbtn-0').click();
  await page.clock.runFor(1_000);
  await expect(page.locator('#time-0')).toHaveText('1:59');
});

test('analgésico: sin temporizador ni dosis, con edades y enlace a la calculadora', async ({ page }) => {
  await open(page);
  const t = page.locator('#tech-5');
  await t.locator('.tech-header').click();
  await expect(t.locator('.timer-circle')).toHaveCount(0);
  await expect(t).toContainText('En menores de 3 años, el paracetamol se da solo por recomendación médica');
  await expect(t).toContainText('Antes de los 6 meses, no le des ibuprofeno');
  await expect(t.locator('a')).toHaveAttribute('href', '/dosis-fiebre.html');
  expect(await t.textContent()).not.toMatch(/\d\s*(mg|ml)/i);
});

test('la fiebre no se atribuye a los dientes (AEP)', async ({ page }) => {
  await open(page);
  await expect(page.locator('.sym-block.myth .sym-item').first()).toHaveText('Fiebre');
  await expect(page.locator('.sym-block.real')).not.toContainText(/fiebre|febrícula/i);
  await expect(page.locator('.top-grid .sym-note')).toContainText('llévalo al pediatra');
});

test('va a la par que denticion: edades de salida y consulta a los 15–16 meses', async ({ page }) => {
  await open(page, '_site/denticion.html');
  const rango = await page.evaluate(() => Object.fromEntries(['central', 'lateral', 'canine', 'molar1', 'molar2'].flatMap(tipo => {
    const d = TEETH.filter(t => t.type === tipo), r = x => `${Math.min(...x.map(t => t.eruptMin))}–${Math.max(...x.map(t => t.eruptMax))} meses:`;
    return tipo === 'central' ? [['ci', r(d.filter(t => t.jaw === 'lower'))], ['cs', r(d.filter(t => t.jaw === 'upper'))]] : [[tipo, r(d)]];
  })));
  const aviso = 'No tiene ningún diente a los 15–16 meses.';
  await expect(page.locator('body')).toContainText(aviso);
  await open(page);
  await expect(page.locator('.info-wide .info-tips strong')).toHaveText([rango.ci, rango.cs, rango.lateral, rango.molar1, rango.canine, rango.molar2]);
  await expect(page.locator('body')).toContainText(aviso);
});

test('no vuelven los datos retirados', async ({ page }) => {
  await open(page);
  const html = await page.content();
  for (const t of ['37,5', 'febrícula', 'más dolorosos', 'manzanilla', 'cada 1–2 horas', 'EMA', 'contraestimulación', 'después de los 18 meses', 'son seguros'])
    expect(html).not.toContain(t);
});
