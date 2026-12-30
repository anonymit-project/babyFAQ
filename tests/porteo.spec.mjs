import { test, expect } from '@playwright/test';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

const URL_PAGE = pathToFileURL(path.resolve('_site/porteo.html')).href;

async function open(page) {
  // Bloquea Analytics y fuentes: los tests no deben contar como visitas en GA4.
  await page.route(/googletagmanager\.com|google-analytics\.com|fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await page.goto(URL_PAGE, { waitUntil: 'domcontentloaded' });
}

const elegir = async (page, respuestas) => {
  for (const [q, v] of Object.entries(respuestas)) await page.click(`[data-q="${q}"][data-v="${v}"]`);
};
const resultado = page => page.locator('#elige-resultado');

test('las preguntas van antes que las reglas TICKS y no responden hasta tener las tres', async ({ page }) => {
  await open(page);
  await expect(page.locator('.container .card').first()).toHaveId('elige');
  await expect(page.locator('#elige')).toContainText('Orientación de babyFAQ, no oficial');
  await elegir(page, { edad: 'nacido', uso: 'corto' });
  await expect(resultado(page)).toContainText('Elige una respuesta en cada pregunta');
});

test('las 18 combinaciones dan un tipo, con los avisos de instrucciones y pediatra', async ({ page }) => {
  await open(page);
  for (const edad of ['nacido', 'meses', 'mayor']) for (const uso of ['corto', 'largo']) for (const atar of ['nada', 'tiras', 'tela']) {
    await elegir(page, { edad, uso, atar });
    const esperado = atar === 'tiras' ? 'Mei tai'
      : atar === 'tela' ? (edad === 'mayor' ? 'Fular tejido' : 'Fular elástico')
      : uso === 'corto' ? 'Anillo' : 'Mochila ergonómica';
    const caso = `${edad}/${uso}/${atar}`;
    await expect(page.locator('.elige-tipo'), caso).toContainText(esperado);
    await expect(resultado(page), caso).toContainText('instrucciones del fabricante');
    await expect(resultado(page), caso).toContainText('pregunta antes a tu pediatra');
    await expect(resultado(page).getByText('No todos sirven para un recién nacido'), caso).toHaveCount(edad === 'nacido' ? 1 : 0);
  }
});

test('«Ver cómo es» despliega la ficha del tipo sugerido y no la cierra si ya estaba abierta', async ({ page }) => {
  await open(page);
  await elegir(page, { edad: 'meses', uso: 'largo', atar: 'tiras' });
  await page.click('.elige-ver');
  await expect(page.locator('#type-3')).toHaveClass(/active/);
  await page.click('.elige-ver');
  await expect(page.locator('#type-3')).toHaveClass(/active/);
});
