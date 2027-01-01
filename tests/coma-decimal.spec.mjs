// Coma decimal en lo que se ve (D55i): ningún texto visible de las calculadoras muestra punto decimal.
import { test, expect } from '@playwright/test';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

const url = f => pathToFileURL(path.resolve(f)).href;
const txt = async (page, sel) => (await page.locator(sel).first().textContent()).replace(/\s+/g, ' ').trim();

// Un número con punto y 1 o 2 decimales; «1.200» (millares) no cuenta.
const conPunto = page => page.evaluate(() => {
  const re = /(?<![\d.])\d+\.\d{1,2}(?![\d.])/;
  const out = [];
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let n;
  while ((n = w.nextNode())) if (!n.parentElement.closest('script,style') && re.test(n.textContent)) out.push(n.textContent.trim().slice(0, 80));
  return out;
});

// Cada pulsación (mousedown + mouseup) avanza un paso del selector.
const pulsar = (page, sel, veces) => page.evaluate(([s, v]) => {
  const el = document.querySelector(s);
  for (let i = 0; i < v; i++) for (const t of ['mousedown', 'mouseup', 'click']) el.dispatchEvent(new MouseEvent(t, { bubbles: true }));
}, [sel, veces]);

async function open(page, fichero) {
  // Bloquea Analytics y fuentes: los tests no deben contar como visitas en GA4.
  await page.route(/googletagmanager\.com|google-analytics\.com|fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await page.goto(url(fichero), { waitUntil: 'domcontentloaded' });
}

// [página, controles que se recorren, textos esperados al abrir]
const PAGINAS = [
  ['_site/dosis-fiebre.html', ['#kg-m', '#kg-p', '#age-p'], { '#kg-v': '8,0', '#para-ml': '1,2', '#para-daily': '4,8 mL', '#ibu-hi': '4,0', '#ibu-max-ml': '12,0 mL' }],
  ['_site/fiebre.html', ['#temp-m', '#temp-p'], { '#temp-v': '38,0', '#disp-c': '38,0', '#disp-f': '100,4' }],
  ['_site/tomas-leche.html', ['#kg-minus', '#kg-plus'], { '#kg-val': '4,0' }],
  ['_site/calculadora-lactancia.html', ['#gm-beer', '#gp-wine'], { '#gv-beer': '5,5%', '#gv-wine': '13,0%' }],
  ['_site/percentil.html', [], { '#wt-v': '7,9', '#ht-v': '67,5' }],
  ['_site/talla-panal.html', [], { '#kg-val': '7,0' }],
  ['_site/talla-zapato.html', [], { '#cm-value': '12,0' }],
  ['_site/tallas-ropa.html', [], { '#wt-v': '7,5' }],
];

for (const [fichero, controles, esperados] of PAGINAS) {
  test(`${fichero}: coma decimal al abrir y al mover los selectores`, async ({ page }) => {
    await open(page, fichero);
    for (const [sel, valor] of Object.entries(esperados)) expect(await txt(page, sel), sel).toBe(valor);
    expect(await conPunto(page)).toEqual([]);
    for (const sel of controles) {
      for (let tramo = 0; tramo < 8; tramo++) {
        await pulsar(page, sel, 7);
        expect(await conPunto(page), `${sel}, tramo ${tramo}`).toEqual([]);
      }
    }
  });
}

test('percentil: coma al mover peso y altura, también en el valor Z', async ({ page }) => {
  await open(page, '_site/percentil.html');
  const botones = await page.locator('button[aria-label]').evaluateAll(bs => bs.map(b => b.getAttribute('aria-label')).filter(a => /peso|altura/i.test(a)));
  expect(botones.length).toBe(4);
  for (const a of botones) {
    await pulsar(page, `button[aria-label="${a}"]`, 9);
    expect(await conPunto(page), a).toEqual([]);
  }
  expect(await txt(page, '#z-wt')).toMatch(/^Z = -?\d+,\d{2}$/);
});

test('talla de pañal, de zapato y de ropa: coma en todos los valores', async ({ page }) => {
  for (const f of ['talla-panal', 'talla-zapato', 'tallas-ropa']) {
    await open(page, `_site/${f}.html`);
    const botones = await page.locator('.hold-btn, .cm-btn, .weight-btn, button[aria-label^="Aumentar"], button[aria-label^="Reducir"], button[aria-label^="Subir"], button[aria-label^="Bajar"]').count();
    expect(botones, f).toBeGreaterThan(0);
    for (let i = 0; i < botones; i++) {
      for (let tramo = 0; tramo < 6; tramo++) {
        await page.evaluate(([idx]) => {
          const el = document.querySelectorAll('.hold-btn, .cm-btn, .weight-btn, button[aria-label^="Aumentar"], button[aria-label^="Reducir"], button[aria-label^="Subir"], button[aria-label^="Bajar"]')[idx];
          for (let k = 0; k < 5; k++) for (const t of ['mousedown', 'mouseup', 'click']) el.dispatchEvent(new MouseEvent(t, { bubbles: true }));
        }, [i]);
        expect(await conPunto(page), `${f}, botón ${i}`).toEqual([]);
      }
    }
  }
});

test('hora de acostarse, sueño, regresiones y peso en el embarazo: coma en los textos', async ({ page }) => {
  for (const [f, sel] of [['_site/hora-acostarse.html', '#age-chips button, .age-chip, .chip'], ['_site/sueno-bebe.html', '.age-chip, .chip, .hold-btn, button[aria-label]'], ['_site/regresiones-sueno.html', 'button'], ['_site/peso-embarazo.html', 'button[id^="btnPeso"], button[id^="btnAltura"]']]) {
    await open(page, f);
    expect(await conPunto(page), f).toEqual([]);
    const n = await page.locator(sel).count();
    for (let i = 0; i < Math.min(n, 30); i++) {
      await page.evaluate(([s, idx]) => {
        const el = document.querySelectorAll(s)[idx];
        if (el) for (const t of ['mousedown', 'mouseup', 'click']) el.dispatchEvent(new MouseEvent(t, { bubbles: true }));
      }, [sel, i]);
      expect(await conPunto(page), `${f}, control ${i}`).toEqual([]);
    }
  }
});
