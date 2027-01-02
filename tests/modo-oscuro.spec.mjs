import { test, expect } from '@playwright/test';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import { readdirSync } from 'node:fs';

// Modo oscuro (D119a). Las páginas con plantilla se leen de _site: construir antes con Eleventy.
const SALUD = ['alimentacion-embarazo', 'alimentos-edad', 'calculadora-lactancia', 'contracciones', 'crisis-lactancia', 'cuando-urgencias', 'dosis-fiebre', 'fiebre', 'introduccion-solidos', 'percentil', 'primeros-auxilios', 'reflujo-bebe', 'ruido-bebe', 'ruido-blanco', 'silla-coche', 'solidos-agua', 'temperatura-habitacion', 'tomas-leche'];
const EMBARAZO = ['fecha-parto', 'semanas-a-meses', 'tamano-bebe', 'peso-embarazo', 'patadas'];
const SUENO = ['sueno-bebe', 'hora-acostarse', 'regresiones-sueno', 'cuna-a-cama'];
const DESARROLLO = ['desarrollo', 'edad-corregida', 'revisiones-pediatra', 'vacunas', 'control-esfinteres'];
const CUIDADOS = ['llanto-bebe', 'colicos-bebe', 'denticion', 'denticion-alivio', 'masaje-bebe', 'bano-bebe'];
const SIN_PLANTILLA = ['index', 'sugerir'];
const PAGINAS = [...SALUD, ...EMBARAZO, ...SUENO, ...DESARROLLO, ...CUIDADOS, ...SIN_PLANTILLA, 'talla-panal', 'talla-zapato', 'tallas-ropa', 'bolsa-hospital', 'juguetes-edad', 'porteo', 'checker-productos', 'privacidad', 'como-verificamos'];

test.use({ viewport: { width: 360, height: 740 } });

async function abrir(page, slug, media) {
  await page.route(/^https?:/, r => r.abort());
  await page.emulateMedia({ reducedMotion: 'reduce', ...media });
  await page.goto(pathToFileURL(path.resolve(SIN_PLANTILLA.includes(slug) ? `${slug}.html` : `_site/${slug}.html`)).href, { waitUntil: 'load' });
}
const fondo = page => page.evaluate(() => getComputedStyle(document.body).backgroundColor);

// Enseña lo que está plegado y marca cosas, para medir también esos colores
const desplegar = page => page.evaluate(() => {
  document.querySelectorAll('.table-toggle, .check-item:nth-of-type(-n+2), .toy-header, .type-header, .elige-btn:first-child, .age-pill:nth-child(2)').forEach(e => e.click());
  document.querySelectorAll('.full-table, .result-card').forEach(e => e.classList.add('visible'));
  document.querySelectorAll('.change-signal').forEach(e => { e.classList.add('next'); e.textContent ||= 'Cambio de talla'; });
});

// Contraste WCAG de cada texto visible contra lo que tiene detrás (mezclando los fondos transparentes)
const medir = () => {
  const leer = c => { const [r, g, b, a = 1] = c.match(/[\d.]+/g).map(Number); return [r, g, b, a]; };
  const mezcla = (arriba, abajo) => [0, 1, 2].map(i => arriba[i] * arriba[3] + abajo[i] * (1 - arriba[3]));
  const lum = c => {
    const [r, g, b] = c.map(v => (v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const detras = el => {
    const capas = [];
    for (; el; el = el.parentElement) capas.unshift(leer(getComputedStyle(el).backgroundColor));
    return capas.reduce((abajo, capa) => mezcla(capa, abajo), [255, 255, 255]);
  };
  const malos = [];
  for (const e of document.querySelectorAll('body *')) {
    const texto = [...e.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join('').trim();
    // Los emojis traen su propio color: solo cuentan las letras y los números
    if (!/[\p{L}\p{N}]/u.test(texto) || e.closest('script, style, option') || !e.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) continue;
    const fondo = detras(e);
    const [a, b] = [lum(mezcla(leer(getComputedStyle(e).color), fondo)), lum(fondo)].sort((x, y) => y - x);
    const contraste = Math.round((a + 0.05) / (b + 0.05) * 10) / 10;
    if (contraste < 4.5) malos.push(`${e.tagName.toLowerCase()}.${e.className} «${texto.slice(0, 30)}» ${contraste}`);
  }
  return malos;
};
const pocoContraste = page => page.evaluate(medir);

// registro-tomas tiene sus pruebas de modo oscuro en su propio fichero
test('ninguna página publicada se queda fuera de estas pruebas', () => {
  const publicadas = [...readdirSync('_site'), ...readdirSync('.')].filter(f => f.endsWith('.html')).map(f => f.replace('.html', ''));
  expect([...new Set(publicadas)].filter(p => ![...PAGINAS, 'registro-tomas'].includes(p))).toEqual([]);
});

for (const slug of PAGINAS) {
  test(`${slug}: en modo oscuro el fondo es oscuro y los textos se leen`, async ({ page }) => {
    await abrir(page, slug, { colorScheme: 'dark' });
    expect(await fondo(page)).toBe('rgb(28, 21, 18)');
    const barra = await page.evaluate(() => [...document.querySelectorAll('meta[name="theme-color"]')].find(m => matchMedia(m.media).matches).content);
    expect(barra).toBe('#1c1512');
    expect(await pocoContraste(page)).toEqual([]);
    await desplegar(page);
    expect(await pocoContraste(page)).toEqual([]);
  });

  test(`${slug}: en claro y al imprimir no se aplica el modo oscuro`, async ({ page }) => {
    await abrir(page, slug, { colorScheme: 'light' });
    const claro = await fondo(page);
    expect(claro).not.toBe('rgb(28, 21, 18)');
    await page.emulateMedia({ colorScheme: 'dark', media: 'print' });
    expect(await fondo(page)).toBe(claro);
  });
}

// Salud: se recorre la herramienta entera (cada botón, cada edad, peso o temperatura) y se mide en cada paso
const recorrer = page => page.evaluate(async medirTexto => {
  const medir = new Function(`return (${medirTexto})()`);
  document.head.insertAdjacentHTML('beforeend', '<style>*{transition:none!important;animation:none!important}</style>');
  const malos = new Set();
  let pasos = 0;
  const mirar = () => { pasos++; medir().forEach(m => malos.add(m)); };

  const botones = '.age-pill, .cat-pill, .age-btn, .method-tab, .conc-btn, .toggle-btn, .parto-btn, .main-btn, .opcion, .emergency-tab, .symptom-header, .sound-header, .timeline-item, .tl-item, .oms-btn';
  for (let i = 0; i < document.querySelectorAll(botones).length; i++) { document.querySelectorAll(botones)[i].click(); mirar(); }
  for (const b of document.querySelectorAll('.hold-btn')) {
    for (let i = 0; i < 25 && b.checkVisibility(); i++) {
      b.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
      if (!i) mirar(); // con el botón pulsado
      b.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
      mirar();
    }
  }
  // Resultados y avisos que solo salen en casos concretos
  const caja = document.querySelector('.result');
  if (caja) {
    document.getElementById('weight').value = 60;
    document.querySelector('.qty-btn[id^="qp-"]').click();
    document.querySelector('.cta-btn').click();
    for (const c of ['safe', 'wait', 'careful', 'nocalc']) { caja.className = `result ${c}`; mirar(); }
  }
  document.querySelector('.offline-banner')?.classList.add('show');
  document.querySelector('.hint-card')?.insertAdjacentHTML('afterend', '<div class="aviso-card"><h2>Aviso</h2><p>Texto</p></div>');
  mirar();
  return { malos: [...malos], pasos };
}, medir.toString());

for (const slug of SALUD) {
  test(`${slug}: en modo oscuro se lee en todos los resultados`, async ({ page }) => {
    await abrir(page, slug, { colorScheme: 'dark' });
    const { malos, pasos } = await recorrer(page);
    expect(malos).toEqual([]);
    expect(pasos).toBeGreaterThan(3);
  });
}

// Embarazo, sueño, desarrollo y cuidados: cada página se recorre con sus propios datos, para pasar por todos sus resultados y avisos
const tecnicas = total => [...Array(total * 2).keys()].map(i => p => p.evaluate(n => {
  const t = n >> 1, circulo = document.getElementById(`circle-${t}`);
  if (n % 2 === 0) toggleTech(t);
  circulo?.classList.add(n % 2 ? 'done' : 'running');
}, i));
const CASOS = {
  // Fecha futura, cada trimestre, a término, semana 41 (aviso) y 42 o más
  'fecha-parto': [-5, 30, 120, 220, 265, 285, 290, 300].map(n => p => p.evaluate(dias => {
    const d = new Date(); d.setDate(d.getDate() - dias);
    document.getElementById('lmp-date').value = isoLocal(d); calculate();
  }, n)),
  'semanas-a-meses': [
    p => p.click('#table-toggle'),
    ...[1, 13, 20, 27, 32, 41, 42].map(n => p => p.evaluate(w => { week = w; render(); }, n)),
    p => p.click('#mode-bebe'),
    p => p.click('#baby-toggle'),
  ],
  'tamano-bebe': [...[4, 13, 14, 24, 40].map(n => p => p.evaluate(w => render(w), n)), p => p.click('.date-jump-btn'), p => p.click('.expand-toggle')],
  // Los cuatro tramos de IMC, primer trimestre y datos que faltan
  'peso-embarazo': [
    ...[[45, 20], [65, 20], [75, 30], [95, 40], [65, 8], ['', 20]].map(([kg, s]) => p => p.evaluate(([a, b]) => { valPeso.value = a; valSemana.value = b; calculate(); }, [kg, s])),
    p => p.locator('.expand-toggle').first().click(),
    p => p.locator('.expand-toggle').last().click(),
  ],
  // Llega a 10, no llega en 2 horas e historial con las dos sesiones
  patadas: [
    p => p.evaluate(() => { for (let i = 0; i < 4; i++) registerKick(); }),
    p => p.evaluate(() => { for (let i = 0; i < 6; i++) registerKick(); }),
    p => p.evaluate(() => { resetSession(); startSession(); registerKick(); startTime -= LIMITE_MS; tick(); }),
    p => p.click('.expand-toggle'),
  ],
  // Cada mes, y el botón de la edad pulsado
  'sueno-bebe': [...Array(25).keys()].map(m => p => p.evaluate(n => { ageIdx = n; render(); document.getElementById('age-plus').classList.toggle('pressing', n % 2 === 1); }, m)),
  // Cada edad, a la hora más temprana y a la más tardía (aviso de que cae tarde)
  'hora-acostarse': [...Array(20).keys()].map(i => p => p.evaluate(n => {
    selectedAge = AGE_GROUPS[n >> 1].id; timeIdx = n % 2 ? TIME_VALUES.length - 1 : 0; render();
    document.querySelectorAll('.age-pill')[n >> 1].click();
    document.getElementById('time-plus').classList.toggle('pressing', n % 2 === 1);
  }, i)),
  'regresiones-sueno': [...Array(37).keys()].map(m => p => p.evaluate(n => { irA(n); document.getElementById('age-plus').classList.toggle('pressing', n % 2 === 1); }, m)),
  // Los cuatro estados por edad, todas las señales marcadas y las preguntas abiertas
  'cuna-a-cama': [
    ...[12, 20, 30, 48].map(m => p => p.evaluate(n => { ageMonths = n; renderAge(); }, m)),
    p => p.evaluate(() => document.querySelectorAll('.check-item').forEach(e => e.click())),
    p => p.evaluate(() => document.querySelectorAll('.faq-q').forEach(e => e.click())),
  ],
  // Cada mes, con el botón pulsado en los pares, y cada filtro por área
  desarrollo: [
    ...[...Array(36).keys()].map(m => p => p.evaluate(n => { currentAge = n + 1; render(); document.getElementById('age-plus').classList.toggle('pressing', n % 2 === 1); }, m)),
    ...[...Array(6).keys()].map(i => p => p.locator('.cat-pill').nth(i).click()),
  ],
  // Antes de la semana 40, cada mes de un bebé de 32 semanas y ya pasados los 2 años corregidos
  'edad-corregida': [[24, 0], [28, 2], ...[...Array(31).keys()].map(m => [32, m]), [36, 30]].map(([g, m]) => p => p.evaluate(([a, b]) => {
    gestWeeks = a; ageMonths = b; render(); document.getElementById('am-p').classList.toggle('pressing', b % 2 === 1);
  }, [g, m])),
  'revisiones-pediatra': [...Array(13).keys()].map(i => p => p.locator('.timeline-item').nth(i).click()),
  // Cada edad con todas sus vacunas abiertas y el calendario completo
  vacunas: [
    p => p.click('.table-toggle'),
    ...[...Array(11).keys()].map(i => p => p.evaluate(n => {
      const pills = document.querySelectorAll('.age-pill');
      pills[n % pills.length].click();
      document.querySelectorAll('.vaccine-card').forEach(e => e.click());
    }, i)),
  ],
  // Cada tramo de edad, sin señales, con algunas y con todas, y las preguntas abiertas
  'control-esfinteres': [
    ...[12, 18, 22, 24, 30, 36, 42, 48, 60].map(m => p => p.evaluate(n => { ageMonths = n; renderAge(); document.getElementById('age-plus').classList.toggle('pressing', n % 4 === 0); }, m)),
    p => p.evaluate(() => document.querySelector('.check-item').click()),
    p => p.evaluate(() => document.querySelectorAll('.check-item:not(.checked)').forEach(e => e.click())),
    p => p.evaluate(() => document.querySelectorAll('.faq-q').forEach(e => e.click())),
  ],
  // Cada mes, con todas las causas abiertas y el botón pulsado en los pares
  'llanto-bebe': [...Array(37).keys()].map(m => p => p.evaluate(n => {
    ageMonths = n; render(); document.querySelectorAll('.cause-top').forEach(e => e.click());
    document.getElementById('age-plus').classList.toggle('pressing', n % 2 === 0);
  }, m)),
  // Cada técnica abierta, con el temporizador en marcha y terminado
  'colicos-bebe': tecnicas(7),
  'denticion-alivio': tecnicas(6),
  // Cada mes, con un diente distinto elegido
  denticion: [...Array(49).keys()].map(m => p => p.evaluate(n => {
    ageMonths = n; render(); handleToothClick(TEETH[n % TEETH.length].id);
    document.getElementById('age-plus').classList.toggle('pressing', n % 2 === 0);
  }, m)),
  // Cada zona con cada técnica abierta y el temporizador terminado
  'masaje-bebe': [...Array(18).keys()].map(i => p => p.evaluate(n => {
    document.querySelectorAll('.zone-tab')[n % 6].click();
    document.querySelectorAll('.tech-header')[Math.floor(n / 6)]?.click();
    if (n % 2) document.querySelectorAll('.timer-circle').forEach(e => e.classList.add('done'));
  }, i)),
  // Cada temperatura (fría, recomendada y caliente) y cada etapa
  'bano-bebe': [...Array(13).keys()].map(i => p => p.evaluate(n => {
    waterTemp = 30 + n; renderTemp(); document.querySelectorAll('.age-tab')[n % 4].click();
    document.getElementById('temp-p').classList.toggle('pressing', n % 2 === 0);
  }, i)),
};
for (const slug of [...EMBARAZO, ...SUENO, ...DESARROLLO, ...CUIDADOS]) {
  test(`${slug}: en modo oscuro se lee en todos los resultados`, async ({ page }) => {
    await abrir(page, slug, { colorScheme: 'dark' });
    await page.addStyleTag({ content: '*{transition:none!important;animation:none!important}' });
    for (const [i, paso] of CASOS[slug].entries()) {
      await paso(page);
      await page.waitForTimeout(120); // tamano-bebe pinta con retraso
      expect(await pocoContraste(page), `paso ${i + 1}`).toEqual([]);
    }
  });
}

// Avisos de urgencia: fondo rojo oscuro, como en las demás páginas de salud
for (const [slug, sel] of [['fecha-parto', '#aviso-urgente'], ['peso-embarazo', '#avisoPreeclampsia'], ['patadas', '#callNow'], ['regresiones-sueno', '#aviso-fiebre'], ['desarrollo', '#red-flag-card'], ['llanto-bebe', '.red-flag-card'], ['colicos-bebe', '.warn-card']]) {
  test(`${slug}: el aviso urgente sigue en rojo en oscuro`, async ({ page }) => {
    await abrir(page, slug, { colorScheme: 'dark' });
    const [r, g, b] = await rgb(page, sel, 'backgroundColor');
    expect(r).toBeGreaterThan(Math.max(g, b) * 1.5);
  });
}

// Los dientes y la temperatura los pinta el JS con colores claros fijos, y el CSS los cambia por su valor
test('denticion: en oscuro cada estado de los dientes tiene su color y su letra se lee', async ({ page }) => {
  await abrir(page, 'denticion', { colorScheme: 'dark' });
  await page.evaluate(() => { ageMonths = 18; render(); });
  const dientes = await page.evaluate(() => [...document.querySelectorAll('#dental-svg g')].filter(g => g.querySelector('text')).map(g => ['rect', 'text'].map(s => getComputedStyle(g.querySelector(s)).fill)));
  const lum = c => c.match(/[\d.]+/g).slice(0, 3).map(v => (v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
  expect(new Set(dientes.map(d => d[0]))).toEqual(new Set(['rgb(51, 66, 75)', 'rgb(245, 200, 66)']));
  for (const d of dientes) {
    const [a, b] = d.map(lum).sort((x, y) => y - x);
    expect((a + 0.05) / (b + 0.05), d.join(' ')).toBeGreaterThan(4.5);
  }
});

// Los niveles no pueden confundirse: el rojo es rojo, el verde es verde y el cartel del 112 destaca del fondo
const rgb = (page, sel, prop) => page.locator(sel).first().evaluate((e, p) => getComputedStyle(e)[p].match(/[\d.]+/g).slice(0, 3).map(Number), prop);

for (const slug of ['cuando-urgencias', 'primeros-auxilios']) {
  test(`${slug}: el cartel del 112 sigue en rojo vivo con letra blanca`, async ({ page }) => {
    await abrir(page, slug, { colorScheme: 'dark' });
    expect(await rgb(page, '.emergency-banner', 'backgroundColor')).toEqual([198, 47, 47]);
    expect(await rgb(page, '.emergency-num', 'color')).toEqual([255, 255, 255]);
  });
}

test('cuando-urgencias: rojo, ámbar y verde se distinguen en oscuro', async ({ page }) => {
  await abrir(page, 'cuando-urgencias', { colorScheme: 'dark' });
  for (const [sel, prop] of [['.level-block.$', 'backgroundColor'], ['.level-block.$', 'borderTopColor'], ['.sev-dot.$', 'backgroundColor'], ['.level-block.$ .level-title', 'color']]) {
    const [rojo, ambar, verde] = await Promise.all(['red', 'amber', 'green'].map(n => rgb(page, sel.replace('$', n), prop)));
    expect(rojo[0], sel).toBeGreaterThan(rojo[1] * 1.5);      // domina el rojo, sin amarillo
    expect(ambar[0], sel).toBeGreaterThan(ambar[2] * 1.5);    // rojo y verde sin azul: ámbar
    expect(ambar[1], sel).toBeGreaterThan(ambar[2] * 1.2);
    expect(verde[1], sel).toBeGreaterThan(verde[0]);          // domina el verde
  }
});

test('el aviso de página antigua se lee en oscuro y no cambia en claro', async ({ page }) => {
  await page.clock.setFixedTime(new Date(2040, 0, 1));
  await abrir(page, 'fiebre', { colorScheme: 'dark' });
  await page.addScriptTag({ path: 'vigencia.js' }); // con file:// la etiqueta «/vigencia.js» no carga
  await expect(page.locator('.vigencia')).toBeVisible();
  expect(await rgb(page, '.vigencia', 'backgroundColor')).toEqual([58, 44, 20]);
  expect(await pocoContraste(page)).toEqual([]);
  await page.emulateMedia({ colorScheme: 'light' });
  expect(await rgb(page, '.vigencia', 'backgroundColor')).toEqual([253, 241, 220]);
});

test('portada: en oscuro también se leen el botón de instalar, sus pasos y la búsqueda sin resultados', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 360, height: 740 }, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)' });
  const page = await context.newPage();
  await abrir(page, 'index', { colorScheme: 'dark' });
  await page.click('#install-btn');
  await expect(page.locator('#install-help')).toBeVisible();
  await page.fill('#search-input', 'zzzz');
  await expect(page.locator('#empty-state')).toBeVisible();
  expect(await pocoContraste(page)).toEqual([]);
  await context.close();
});

test('sugerir: en oscuro se leen el botón de enviar y el mensaje de recibido', async ({ page }) => {
  await abrir(page, 'sugerir', { colorScheme: 'dark' });
  expect(await rgb(page, '.submit-btn', 'color')).toEqual([28, 21, 18]);
  await page.evaluate(() => {
    document.getElementById('suggest-form').style.display = 'none';
    document.getElementById('success').style.display = 'block';
  });
  expect(await pocoContraste(page)).toEqual([]);
});
