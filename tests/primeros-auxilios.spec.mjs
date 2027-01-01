import { test, expect } from '@playwright/test';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import { readFileSync } from 'node:fs';

const URL_PAGE = pathToFileURL(path.resolve('_site/primeros-auxilios.html')).href;
const ERC = 'https://www.erc.edu/media/vatl54cg/01_gl2025_exec-summary_es_v10.pdf';
const AEP = 'https://static.aeped.es/capitulo_5_0_b962064ae5.pdf';
const TABS = { 'atragan-bebe': 0, 'atragan-nino': 1, 'rcp-bebe': 2, 'rcp-nino': 3, quemadura: 4, caida: 5 };

async function open(page) {
  // Bloquea Analytics y fuentes: los tests no deben contar como visitas en GA4.
  await page.route(/googletagmanager\.com|google-analytics\.com|fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await page.goto(URL_PAGE, { waitUntil: 'domcontentloaded' });
}

async function protocolo(page, id) {
  await page.locator('.emergency-tab').nth(TABS[id]).click();
  return (await page.locator('#protocol-output').innerText()).replace(/\s+/g, ' ').trim();
}

test('hay 6 protocolos y cada uno enseña su fuente y al menos 4 pasos', async ({ page }) => {
  await open(page);
  expect(await page.locator('.emergency-tab').count()).toBe(6);
  for (const id of Object.keys(TABS)) {
    const t = await protocolo(page, id);
    expect(t, id).toContain('Fuente:');
    expect(await page.locator('.step-item').count(), id).toBeGreaterThanOrEqual(4);
  }
});

for (const id of ['rcp-bebe', 'rcp-nino']) {
  test(`${id}: 5 ventilaciones iniciales, 30:2 y llamada con móvil (ERC 2025 y AEP)`, async ({ page }) => {
    await open(page);
    const t = await protocolo(page, id);
    expect(t).toContain('5 ventilaciones de rescate');
    expect(t).not.toMatch(/2 ventilaciones de rescate/);
    expect(t).toContain('30 compresiones y 2 ventilaciones (30:2)');
    expect(t).toContain('100–120 por minuto');
    expect(t).toContain('al menos un tercio de la profundidad del tórax');
    expect(t).toContain('aproximadamente 1 segundo');
    expect(t).toContain('no más de 10 segundos');
    expect(t).toContain('no tienes móvil');
    expect(t).not.toMatch(/mejillas|pulso|planta del pie/);
    expect(t).toContain('modo pediátrico');
  });
}

test('RCP bebé: dos pulgares con las manos rodeando el tórax, no dos dedos', async ({ page }) => {
  await open(page);
  const t = await protocolo(page, 'rcp-bebe');
  expect(t).toContain('dos pulgares');
  expect(t).toContain('manos rodeando el tórax');
  expect(t).not.toMatch(/2 dedos \(índice y corazón\)/);
  expect(t).not.toContain('línea que une los dos pezones');
});

test('RCP niño: una mano o dos manos y sin cifras sin respaldo', async ({ page }) => {
  await open(page);
  const t = await protocolo(page, 'rcp-nino');
  expect(t).toContain('una mano o dos manos');
  expect(t).toContain('5–6 cm');
  expect(t).not.toMatch(/mayores de 8 años|técnica de adulto|Brazo recto/);
});

test('quemadura: 10–20 minutos y sin remedios sin respaldo', async ({ page }) => {
  await open(page);
  const t = await protocolo(page, 'quemadura');
  expect(t).toContain('10–20 minutos');
  expect(t).toContain('mínimo de 20 minutos');
  expect(t).not.toMatch(/exactos|ni más ni menos|hielo|helada/);
  expect(await page.locator('.emergency-tab').nth(TABS.quemadura).innerText()).toContain('10–20 minutos');
});

test('caída: el chichón blando es señal de aviso y vigilancia 24–48 h', async ({ page }) => {
  await open(page);
  const t = await protocolo(page, 'caida');
  expect(t).toContain('va a más, se hace largo o blando');
  expect(t).toContain('24–48');
  expect(t).toContain('un par de veces por la noche');
  expect(t).not.toMatch(/blando es normal|buena señal/);
});

test('atragantamiento bebé: dos pulgares sobre las rodillas, parar al resolverse y 5 ventilaciones (ERC 2025)', async ({ page }) => {
  await open(page);
  const t = await protocolo(page, 'atragan-bebe');
  expect(t).toContain('sobre tus rodillas');
  expect(t).toContain('dos pulgares');
  expect(t).toContain('más brusca');
  expect(t).toContain('respiración ruidosa');
  expect(t).toContain('barrido a ciegas');
  expect(t).toContain('5 ventilaciones de rescate');
  expect(t).toContain('cada 2 minutos');
  expect(t).not.toMatch(/2 dedos|ritmo más lento|hundirse ligeramente|tercio inferior|4 cm|línea de los pezones|no hace ruido|ruido es muy débil/);
});

test('página: fuentes enlazadas, fecha de revisión y sin textos retirados', async ({ page }) => {
  await open(page);
  expect(await page.locator(`a[href="${ERC}"]`).count()).toBe(1);
  expect(await page.locator(`a[href="${AEP}"]`).count()).toBe(1);
  expect(await page.locator('a[href="tel:112"]').count()).toBeGreaterThan(0);
  const body = (await page.locator('body').innerText()).replace(/\s+/g, ' ');
  expect(body).toContain('Última revisión: 31 de diciembre de 2026');
  expect(body).not.toMatch(/ERC 2021|multiplica por dos o tres|Nunca uses hielo|4 a 8 horas/);
  const diff = (await page.locator('.diff-card').innerText()).replace(/\s+/g, ' ');
  expect(diff).not.toMatch(/4 cm|5 cm|2 dedos en el centro/);
});


test('atragantamiento niño: criterio de tos ineficaz, parar al resolverse y 5 ventilaciones', async ({ page }) => {
  await open(page);
  const t = await protocolo(page, 'atragan-nino');
  expect(t).toContain('la tos es ineficaz');
  expect(t).toContain('respiración ruidosa');
  expect(t).toContain('5 ventilaciones de rescate');
  expect(t).not.toMatch(/no hace ruido|ruido es muy débil/);
});

test('caída: lactante menor de 1 año a urgencias y sin criterios sin respaldo', async ({ page }) => {
  await open(page);
  const t = await protocolo(page, 'caida');
  expect(t).toContain('lactante menor de 1 año');
  expect(t).toContain('zona hundida');
  expect(t).not.toMatch(/chichón que no sale|rechazo del alimento|llanto diferente/);
});

test('quemadura: zonas de riesgo y quemadura eléctrica según la AEP; sin tamaños ni edad', async ({ page }) => {
  await open(page);
  const t = await protocolo(page, 'quemadura');
  for (const s of ['zonas especiales de riesgo inmediato', 'llama siempre al 112',
    'las manos, los pies, los pliegues (axilas e ingles), las articulaciones y los genitales', 'la boca, los ojos o la nariz',
    'palmas de las manos y las plantas de los pies', 'valoración médica',
    'Avisa siempre al 112/061', 'aunque los síntomas parezcan muy leves', 'llévalo siempre a un centro médico', 'desconecta la corriente antes de tocar al niño']) expect(t, s).toContain(s);
  expect(t).not.toMatch(/\b5 ?%|\b[35] cm|menor de 1 año|menores de 1 año/);
  expect(await page.locator('.step-item').count()).toBe(5);
});

// D97a: contrastado con el PDF de la AEP (pp. 181–184 y 194–196) y el del ERC 2025 (pp. 126–132).
test('caída: más de 1 metro a cualquier edad, y las mismas señales que cuando-urgencias', async ({ page }) => {
  await open(page);
  const t = await protocolo(page, 'caida');
  expect(t).toMatch(/a cualquier edad, si ha caído desde más de 1 metro/);
  expect(t).not.toMatch(/1 metro en menores/);
  const urg = readFileSync('_site/cuando-urgencias.html', 'utf8');
  expect(urg).toContain('caída de más de 1 metro de altura (AEP)');
  for (const s of ['accidente de tráfico', 'líquido claro', 'detrás de las orejas', 'movimientos extraños', 'cada 2–3 horas']) {
    expect(t, s).toContain(s);
    expect(urg, s).toContain(s);
  }
});

test('quemadura: primero la ropa y las joyas, después el agua; cuándo ir al médico y excepción de la crema', async ({ page }) => {
  await open(page);
  const t = await protocolo(page, 'quemadura');
  expect(t.indexOf('Quita la ropa mojada')).toBeLessThan(t.indexOf('Agua fría corriente enseguida'));
  for (const s of ['si hay ampollas', 'profunda, extensa o no duele', 'cambios en la voz', 'chamuscados',
    'solo admite crema hidratante si la piel está roja y sin ampollas', 'no le des comida ni bebida']) expect(t, s).toContain(s);
});

test('RCP: tapar la nariz al niño, solo compresiones si no se puede ventilar y DEA sin modo pediátrico', async ({ page }) => {
  await open(page);
  expect(await protocolo(page, 'rcp-nino')).toContain('Tápale la nariz');
  expect(await protocolo(page, 'rcp-bebe')).not.toContain('Tápale la nariz');
  for (const id of ['rcp-bebe', 'rcp-nino']) {
    const t = await protocolo(page, id);
    expect(t, id).toContain('haz solo las compresiones');
    expect(t, id).toContain('si no lo tiene, úsalo igualmente en modo estándar');
  }
});

test('atragantamiento: cita el ERC y la AEP, y dice cuándo valorar después', async ({ page }) => {
  await open(page);
  for (const id of ['atragan-bebe', 'atragan-nino']) {
    const t = await protocolo(page, id);
    expect(t, id).toContain('Fuente: ERC 2025 (resumen ejecutivo) · AEP');
    expect(t, id).toContain('hasta 5 golpes fuertes');
    expect(t, id).toContain('llévalo a urgencias aunque el objeto haya salido');
    expect(t, id).toContain('seguimiento médico urgente');
  }
  expect(readFileSync('_site/cuando-urgencias.html', 'utf8')).toContain('seguimiento médico urgente');
});
