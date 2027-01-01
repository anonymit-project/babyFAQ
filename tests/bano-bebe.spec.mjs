import { test, expect } from '@playwright/test';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

async function open(page) {
  // Bloquea Analytics y fuentes: los tests no deben contar como visitas en GA4.
  await page.route(/googletagmanager\.com|google-analytics\.com|fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await page.goto(pathToFileURL(path.resolve('_site/bano-bebe.html')).href, { waitUntil: 'domcontentloaded' });
}
const etapa = (page, t) => page.locator('.age-tab', { hasText: t }).click();

test('temperatura: solo 36–38 °C sale como recomendada, y por encima avisa de no meterlo', async ({ page }) => {
  await open(page);
  const valor = page.locator('#temp-val'), res = page.locator('#temp-result');
  for (let i = 0; i < 10; i++) await page.locator('#temp-m').click();
  await expect(valor).toHaveText('30');
  for (let t = 30; t <= 42; t++) {
    await expect(valor).toHaveText(String(t));
    await expect(res, `${t} °C`).toHaveClass(`temp-result ${t < 36 ? 'cold' : t <= 38 ? 'ideal' : 'hot'}`);
    if (t > 38) await expect(res).toContainText('No lo metas todavía');
    await page.locator('#temp-p').click();
  }
  await expect(valor).toHaveText('42');
});

test('costra láctea: ni oliva, ni cacahuete, ni almendras', async ({ page }) => {
  await open(page);
  const c = page.locator('#costra');
  await expect(c).toContainText('No uses aceite de oliva ni de cacahuete');
  await expect(c).toContainText('Evita también el de almendras');
  await expect(c).toContainText('aceite de coco');
});

test('cordón: agua y jabón, sin alcohol, y cuándo consultar', async ({ page }) => {
  await open(page);
  for (const t of ['agua y jabón neutro', 'no hace falta alcohol', 'a los 15 días', 'supura o huele mal', '38 °C o más, acude a urgencias', 'Las fuentes no coinciden']) await expect(page.locator('#cordon')).toContainText(t);
  await etapa(page, '0–4 semanas');
  await expect(page.locator('#age-content')).toContainText('hasta que caiga el cordón');
});

test('seguridad: nunca solo, poca agua y sin asientos de baño', async ({ page }) => {
  await open(page);
  const s = page.locator('.safety-list');
  for (const t of ['Nunca lo dejes solo', 'primero el agua fría', '49 °C', '5 cm según la AAP']) await expect(s).toContainText(t);
  await expect(page.locator('.product-row', { hasText: 'Asientos y aros' }).locator('.badge-no')).toHaveCount(1);
  for (const e of ['1–3 meses', '3–6 meses', '6–12 meses']) {
    await etapa(page, e);
    await expect(page.locator('#age-content')).toContainText('5–10 cm');
    await expect(page.locator('#age-content')).toContainText('36–38 °C');
  }
});

test('no vuelven los textos retirados', async ({ page }) => {
  await open(page);
  const html = await page.content();
  for (const t of ['melatonina', 'oliva o de almendras', 'microbioma', 'cura seca', '7 y los 21', 'acumulan bacterias', 'hamaca', 'desarrollo sensorial', 'Por encima de 40', 'traumatismo']) expect(html, t).not.toContain(t);
});

test('no desborda a 360 px en ninguna etapa', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await open(page);
  for (const e of ['0–4 semanas', '1–3 meses', '3–6 meses', '6–12 meses']) {
    await etapa(page, e);
    expect(await page.evaluate(() => document.documentElement.scrollWidth), e).toBeLessThanOrEqual(360);
    expect(await page.locator('.stat-block').evaluateAll(b => b.every(x => x.scrollWidth <= x.clientWidth)), e).toBe(true);
  }
});
