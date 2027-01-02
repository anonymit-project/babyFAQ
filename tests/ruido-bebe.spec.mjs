import { test, expect } from '@playwright/test';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

// Auditoría en dos partes: avisos y respiración (D52a–D52f); digestivo, sueño, general y textos (D54a–D54f).
const URL_PAGE = pathToFileURL(path.resolve('_site/ruido-bebe.html')).href;
const FUENTES = [
  'https://static.aeped.es/capitulo_5_0_b962064ae5.pdf',
  'https://seup.org/wp-content/uploads/2024/04/2_Estabilizacion_4ed.pdf',
  'https://static.aeped.es/libro_blanco_muerte_subita_3ed_1382444701_7d7e1948cc.pdf',
  'https://static.aeped.es/06_laringitis_83b51cb8d9.pdf',
  'https://static.aeped.es/21_bronquiolitis_ucip_f17182eb30.pdf',
  'https://static.aeped.es/11_lactante_febril_4b1d3aeef7.pdf',
  'https://www.aeped.es/enfamilia/salud-en-familia/catarro-resfriado',
  'https://static.aeped.es/07_trast_func_n_menor_9bc0857937.pdf',
  'https://static.aeped.es/02_reflujo_ge_3edcdebbeb.pdf',
  'https://www.aeped.es/enfamilia/salud-en-familia/reflujo-gastroesofagico-en-bebes',
  'https://static.aeped.es/18_estrenimiento_35b09f1475.pdf',
  'https://static.aeped.es/15_sindrome_apneas_hipopneas_0_3c5fcfd7c3.pdf',
  'https://static.aeped.es/10_8d0b6d13d0.pdf',
  'https://lactanciamaterna.aeped.es/contenido-app/llanto-colico-del-lactante/',
  'https://www.healthychildren.org/Spanish/tips-tools/symptom-checker/Paginas/symptomviewer.aspx?symptom=Reflejos+y+comportamiento+del+reci%C3%A9n+nacido',
  'https://www.healthychildren.org/Spanish/tips-tools/symptom-checker/Paginas/symptomviewer.aspx?symptom=Llanto+de+Ni%C3%B1os+Menores+de+3+Meses+de+Edad',
  'https://www.healthychildren.org/English/tips-tools/symptom-checker/Pages/symptomviewer.aspx?symptom=Crying+Child+-+3+Months+and+Older',
  'https://www.healthychildren.org/Spanish/ages-stages/baby/feeding-nutrition/Paginas/why-babies-spit-up.aspx',
  'https://www.healthychildren.org/Spanish/tips-tools/symptom-checker/Paginas/symptomviewer.aspx?symptom=Preguntas+Sobre+La+Lactancia',
  'https://www.nhs.uk/conditions/reflux-in-babies/',
  'https://www.nice.org.uk/guidance/ng1/chapter/recommendations',
  'https://www.aepap.org/sites/default/files/documento/archivos-adjuntos/congreso2020/451-462_problemas_en_la_lactancia.pdf',
];

async function open(page) {
  // Bloquea Analytics y fuentes: los tests no deben contar como visitas en GA4.
  await page.route(/googletagmanager\.com|google-analytics\.com|fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await page.goto(URL_PAGE, { waitUntil: 'domcontentloaded' });
}

const limpio = s => s.replace(/\s+/g, ' ').trim();
// Abre una ficha por su nombre y devuelve su contenedor.
async function ficha(page, nombre) {
  const f = page.locator('.sound-section').filter({ has: page.locator('.sound-name', { hasText: nombre }) });
  await expect(f).toHaveCount(1);
  await f.locator('.sound-header').click();
  await expect(f.locator('.sound-body')).toBeVisible();
  return f;
}
const bloque = async (f, tipo) => limpio(await f.locator(`.verdict-block.${tipo}`).innerText());

test('frecuencia respiratoria: rangos de la SEUP por edad y sin el corte de 70', async ({ page }) => {
  await open(page);
  const f = await ficha(page, 'Respiración ruidosa o irregular');
  const normal = await bloque(f, 'normal');
  expect(normal).toContain('30–60 por minuto hasta los 3 meses');
  expect(normal).toContain('24–40 desde los 3 meses hasta los 2 años');
  const urgente = await bloque(f, 'urgent');
  expect(urgente).toContain('más de 60 por minuto hasta los 3 meses, o más de 40 desde los 3 meses');
  expect(urgente).toContain('criterio prudente de babyFAQ');
  const texto = limpio(await page.locator('body').innerText());
  expect(texto).toContain('de 30 a 60 respiraciones por minuto hasta los 3 meses, y de 24 a 40 desde los 3 meses hasta los 2 años');
  expect(await page.content()).not.toMatch(/70 veces|40 a 60|40–60|30–40/);
});

test('pausas: normal solo «unos segundos», urgente por encima de 10 s y de 20 s', async ({ page }) => {
  await open(page);
  const f = await ficha(page, 'Pausas cortas en la respiración');
  expect(await bloque(f, 'normal')).toContain('La pausa dura solo unos segundos.');
  expect(await page.content()).not.toMatch(/5 a 10 segundos|5–10 segundos/);
  const urgente = await bloque(f, 'urgent');
  expect(urgente).toContain('más de 20 segundos: la AEP la considera patológica');
  expect(urgente).toContain('más de 10 segundos, aunque después respire con normalidad: la AAP indica llamar al médico de inmediato');
  expect(urgente).toContain('criterio prudente de babyFAQ');
  expect(urgente).toContain('dure lo que dure la pausa. Llama al 112');
});

test('estridor: sin bloque verde ni cifras', async ({ page }) => {
  await open(page);
  const f = await ficha(page, 'Estridor');
  await expect(f.locator('.verdict-block.normal')).toHaveCount(0);
  await expect(f.locator('.alarm-dot.green')).toHaveCount(0);
  expect(await f.innerText()).not.toMatch(/%|\d+\s*(–|-|a)\s*\d+\s*meses/);
  expect(await page.content()).not.toMatch(/45–75|90%|18–24 meses/);
});

test('congestión: 10 días de moco espeso y fiebre en menores de 3 meses en rojo', async ({ page }) => {
  await open(page);
  const f = await ficha(page, 'Congestión nasal');
  expect(await bloque(f, 'watch')).toContain('dura más de 10 días');
  expect(await bloque(f, 'urgent')).toContain('3 meses o menos y fiebre de 38 °C o más');
});

test('aviso del 112: dificultad, color, pausas y primeros auxilios', async ({ page }) => {
  await open(page);
  const a = page.locator('.alert-card').first();
  const t = limpio(await a.innerText());
  for (const s of ['Llama al 112', 'Respira con dificultad', 'color azulado o grisáceo', 'pausa al respirar con cambio de color', 'no responde y no respira con normalidad']) expect(t).toContain(s);
  await expect(a.locator('a[href="/primeros-auxilios.html"]')).toHaveCount(1);
});

test('ronquidos: las pausas largas remiten a la ficha de pausas', async ({ page }) => {
  await open(page);
  const f = await ficha(page, 'Ronquidos suaves al dormir');
  expect(await bloque(f, 'watch')).toContain('Si pasan de 10 segundos o cambia de color, es urgente');
});

test('fuentes: documentos concretos, sin portadas ni aviso de «falta por revisar»', async ({ page }) => {
  await open(page);
  const hrefs = await page.locator('.sources-section a').evaluateAll(as => as.map(a => a.getAttribute('href')));
  expect(hrefs).toEqual(FUENTES);
  await expect(page.locator('body')).not.toContainText('todavía no están revisados');
  await expect(page.locator('.disclaimer')).toContainText('Última revisión: 2 de enero de 2027');
});

test('regurgitación: cifras de la AEP, sin consejo de postura y con sangre o fuerza en rojo', async ({ page }) => {
  await open(page);
  const f = await ficha(page, 'Regurgitación');
  const t = limpio(await f.innerText());
  for (const s of ['50 % de los menores de 3 meses', '4–5 meses', 'entre los 12 y los 24 meses', 'siempre boca arriba']) expect(t).toContain(s);
  const urgente = await bloque(f, 'urgent');
  for (const s of ['color verde', 'Hay sangre en lo que regurgita o vomita', 'con fuerza después de cada toma', '3 meses o menos y fiebre de 38 °C o más']) expect(urgente).toContain(s);
  // Igualado con reflujo-bebe (D133a): amarillo a urgencias; no comer, no retener y con fuerza antes de los 2 meses, médico hoy
  for (const s of ['verde o amarillo: ve a urgencias', 'a chorro', 'tiene menos de 2 meses: que lo vea un médico hoy', 'No quiere comer o no retiene nada: que lo vea un médico hoy']) expect(urgente).toContain(s);
  for (const s of ['abombada la fontanela (el punto blando de la cabeza): ve a urgencias', 'más de 3 meses y 38 °C o más: que lo vea un médico hoy']) expect(urgente).toContain(s);
  const consulta = await bloque(f, 'watch');
  expect(consulta).toContain('con fuerza alguna vez y ya ha cumplido 2 meses');
  expect(consulta).not.toMatch(/Deja de comer|con esfuerzo/);
  expect(await page.content()).not.toContain('Vomita de color verde (bilis)');
  expect(await page.content()).not.toMatch(/70 ?%|20–30 minutos|incorporado/);
});

test('disquecia: menores de 9 meses, 10–20 minutos y 5 días sin caca', async ({ page }) => {
  await open(page);
  const f = await ficha(page, 'Gruñidos y esfuerzo');
  expect(await bloque(f, 'normal')).toContain('Tiene menos de 9 meses y cada episodio no pasa de 20 minutos');
  const consulta = await bloque(f, 'watch');
  expect(consulta).toContain('más de 5 días sin hacer caca');
  expect(consulta).toContain('criterio prudente de babyFAQ');
  expect(await bloque(f, 'urgent')).toContain('sangre en las heces y dolor de tipo cólico');
});

test('caca y gases: sangre en las heces y tripa hinchada, médico hoy y no consulta (D134a)', async ({ page }) => {
  await open(page);
  for (const nombre of ['Gruñidos y esfuerzo', 'Gases y ruidos']) {
    const f = await ficha(page, nombre);
    expect(await bloque(f, 'watch')).not.toMatch(/sangre|hinchada/);
    const urgente = await bloque(f, 'urgent');
    expect(urgente).toContain('la tripa sigue hinchada o le duele al tocársela: que lo vea un médico hoy');
    expect(urgente).toContain('sangre en las heces y dolor de tipo cólico: ve a urgencias');
  }
});

test('llanto: 2 horas sin parar en rojo y 3 horas al día en ámbar', async ({ page }) => {
  await open(page);
  const f = await ficha(page, 'Llanto con diferentes tonos');
  expect(await bloque(f, 'urgent')).toContain('menos de 3 meses y llora sin parar más de 2 horas');
  expect(await bloque(f, 'urgent')).toContain('más de 8 horas');
  expect(await bloque(f, 'urgent')).toContain('3 meses o más, llora a gritos y no hay forma de consolarlo: ve a urgencias');
  expect(await bloque(f, 'watch')).toContain('más de 3 horas al día');
  await expect(f).toContainText('Nunca lo sacudas');
});

test('ronquidos y quejidos: sin «normal» en ronquidos y quejido al respirar al 112', async ({ page }) => {
  await open(page);
  const r = await ficha(page, 'Ronquidos suaves al dormir');
  expect(await r.innerText()).not.toMatch(/normal/i);
  const q = await ficha(page, 'Quejidos y gemidos dormido');
  expect(await bloque(q, 'urgent')).toContain('Se queja cada vez que suelta el aire o respira con dificultad. Llama al 112');
  expect(await page.content()).not.toMatch(/20–25%|líquido amniótico|completamente normal/);
});

test('todas las fichas de digestivo, sueño y general con fiebre en ámbar la tienen también en rojo', async ({ page }) => {
  await open(page);
  for (const f of await page.locator('.sound-section').all()) {
    await f.locator('.sound-header').click();
    const ambar = (await f.locator('.verdict-block.watch').allInnerTexts()).join(' ');
    if (/fiebre/i.test(ambar)) {
      expect(ambar).toContain('más de 3 meses');
      await expect(f.locator('.verdict-block.urgent')).toContainText('3 meses o menos y fiebre de 38 °C o más');
    }
  }
});

test('preguntas frecuentes: 5, idénticas al JSON-LD', async ({ page }) => {
  await open(page);
  const visibles = await page.locator('.faq-item').evaluateAll(xs => xs.map(x => [x.querySelector('h3').textContent.trim(), x.querySelector('p').textContent.trim()]));
  const ld = await page.locator('script[type="application/ld+json"]').evaluateAll(xs => xs.map(x => JSON.parse(x.textContent)));
  const faq = ld.find(d => d['@type'] === 'FAQPage').mainEntity.map(q => [q.name, q.acceptedAnswer.text]);
  expect(visibles).toHaveLength(5);
  expect(faq).toEqual(visibles);
});

test('buscador y móvil: «apnea» encuentra las pausas y no hay desborde a 360 px', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await open(page);
  await page.fill('#search', 'apnea');
  await expect(page.locator('.sound-name')).toHaveText(['Pausas cortas en la respiración']);
  await page.fill('#search', '');
  await expect(page.locator('.sound-section')).toHaveCount(14);
  for (const h of await page.locator('.sound-header').all()) await h.click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test('el buscador sale en la primera pantalla del móvil, con el 112 y la fiebre enteros por encima', async ({ page }) => {
  for (const [width, height] of [[390, 844], [360, 740]]) {
    await page.setViewportSize({ width, height });
    await open(page);
    const buscador = await page.locator('#search').boundingBox();
    expect(buscador.y + buscador.height, `${width} px`).toBeLessThanOrEqual(height);
    const avisos = page.locator('.alert-card');
    await expect(avisos).toHaveCount(2);
    await expect(avisos.nth(0).locator('.alert-item')).toHaveCount(5);
    await expect(avisos.nth(1)).toContainText('3 meses o menos y 38 °C o más, ve a urgencias');
    for (const item of await avisos.locator('.alert-item').all()) {
      await expect(item).toBeVisible();
      expect(await item.evaluate(e => getComputedStyle(e).fontSize)).toBe('12px');
      const b = await item.boundingBox();
      expect(b.y + b.height).toBeLessThanOrEqual(buscador.y);
    }
  }
  await expect(page.locator('.info-section', { hasText: 'Cómo evaluar la respiración' })).toContainText('La AEP indica avisar al 112 si respira con dificultad o su piel tiene un color anormal');
});
