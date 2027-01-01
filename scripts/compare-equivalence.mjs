#!/usr/bin/env node
// Compara el HTML original de una herramienta con el generado por Eleventy.
// Uso: node scripts/compare-equivalence.mjs <slug>
// Necesita: legacy/<slug>.original.html, _site/<slug>.html y scripts/equivalencia/<slug>.json
// El JSON declara las desviaciones deliberadas de la migración (ver docs/09-decisiones.md, D28a).
import { readFileSync, existsSync } from 'node:fs';

const slug = process.argv[2];
if (!slug) { console.error('Uso: node scripts/compare-equivalence.mjs <slug>'); process.exit(2); }
const rutas = { orig: `legacy/${slug}.original.html`, built: `_site/${slug}.html`, cfg: `scripts/equivalencia/${slug}.json` };
for (const r of Object.values(rutas)) if (!existsSync(r)) { console.error(`✗ no existe ${r}`); process.exit(1); }
const A = readFileSync(rutas.orig, 'utf8');
const B = readFileSync(rutas.built, 'utf8');
const cfg = JSON.parse(readFileSync(rutas.cfg, 'utf8'));
console.log(`\nEquivalencia: ${slug}`);

const REVISION = /Última revisión: (\d{1,2} de \w+ de \d{4})/;

let errors = 0;
const fail = m => { errors++; console.error(`  ✗ ${m}`); if (process.env.GITHUB_ACTIONS) console.log(`::error::${slug}: ${m}`); };
const ok = m => console.log(`  ✓ ${m}`);
const norm = s => s.replace(/\s+/g, ' ').trim();
const body = h => h.split(/<body[^>]*>/i)[1] ?? h;
const tagsOf = (h, n) => [...h.matchAll(new RegExp(`<${n}\\b[^>]*>`, 'gi'))].map(m => norm(m[0])).sort();
const diffArr = (a, b) => {
  const rest = [...b], falta = [];
  for (const x of a) { const i = rest.indexOf(x); if (i < 0) falta.push(x); else rest.splice(i, 1); }
  return `\n      solo en el original: ${JSON.stringify(falta).slice(0, 400)}\n      solo en el generado: ${JSON.stringify(rest).slice(0, 400)}`;
};
const cmpList = (a, b, nombre) =>
  JSON.stringify(a) === JSON.stringify(b) ? ok(`${nombre} idéntico (${a.length})`) : fail(`${nombre} distinto${diffArr(a, b)}`);

// Instalación como app (D89a): estas etiquetas y el registro de sw.js van en todas las páginas y no se comparan.
// Que estén lo comprueba tests/instalar.spec.mjs.
const INSTALAR = [
  '<link rel="manifest" href="/manifest.json">',
  '<link rel="apple-touch-icon" href="/icons/apple-touch-icon.png">',
  '<meta name="mobile-web-app-capable" content="yes">',
  '<meta name="apple-mobile-web-app-capable" content="yes">',
  '<meta name="apple-mobile-web-app-status-bar-style" content="default">',
  '<meta name="apple-mobile-web-app-title" content="babyFAQ">',
];
const esRegistroSw = s => /^\s*if \('serviceWorker' in navigator\) \{\s*window\.addEventListener\('load'/.test(s.code);
// Los originales llevan Google Analytics y el generado, contador.js (D91a): no se compara. Lo comprueba tests/contador.spec.mjs.
const esAnalytics = s => /window\.dataLayer/.test(s.code);

// ── Cabecera ──
cmpList([/<html[^>]*\blang="es"/.test(A)], [/<html[^>]*\blang="es"/.test(B)], 'lang="es"');
const titleOf = h => norm((h.match(/<title>([\s\S]*?)<\/title>/i) || [])[1] || '');
const tSust = cfg.tituloSustitucion; // [de, a]: cambio declarado del <title> del original (D38a)
if (tSust && titleOf(A) !== norm(tSust[0])) fail(`el title del original ya no es el sustituido: "${titleOf(A).slice(0, 60)}…"`);
cmpList([tSust ? norm(tSust[1]) : titleOf(A)], [titleOf(B)], tSust ? 'title (1 sustitución declarada)' : 'title');
const metaExtra = (cfg.metaSoloEnGenerado || []).map(norm);
const metaSust = (cfg.metaSustituciones || []).map(([de, a]) => [norm(de), norm(a)]);
const sinInstalar = l => l.filter(t => !INSTALAR.includes(t));
const metaOscuro = t => /name="color-scheme"|media="\(prefers-color-scheme: dark\)"/.test(t);
const metaA = sinInstalar(tagsOf(A, 'meta'));
for (const [de] of metaSust) if (!metaA.some(t => t.includes(de))) fail(`el meta del original ya no contiene el texto sustituido: "${de.slice(0, 60)}…"`);
const metaAsust = metaA.map(t => metaSust.reduce((r, [de, a]) => r.split(de).join(a), t));
cmpList([...metaAsust, ...metaExtra].sort(), sinInstalar(tagsOf(B, 'meta')).filter(t => !metaOscuro(t)).map(t => t.replace(' media="(prefers-color-scheme: light)"', '')), `meta tags (${metaExtra.length} añadida(s) y ${metaSust.length} sustitución(es) declarada(s))`);
// Los originales cargan los tipos de letra de Google y el generado, los ficheros propios de /fonts (D117a).
// La hoja con «opsz» sigue siendo la de «opsz». Que no quede nada de Google lo comprueba tests/fuentes.spec.mjs.
const letrasPropias = l => l
  .filter(t => !/rel="preconnect" href="https:\/\/fonts\.(googleapis|gstatic)\.com"/.test(t))
  .map(t => t.replace(/https:\/\/fonts\.googleapis\.com\/css2\?[^"]*/, u => u.includes('opsz') ? '/fonts/letras-opsz.css' : '/fonts/letras.css'));
cmpList(letrasPropias(sinInstalar(tagsOf(A, 'link'))).sort(), sinInstalar(tagsOf(B, 'link')), 'link tags');

// ── JSON-LD (salvo FAQPage) y scripts en línea ──
const scripts = h => [...h.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)].map(m => ({ attrs: m[1], code: m[2] }));
const ld = h => scripts(h).filter(s => /ld\+json/.test(s.attrs)).map(s => JSON.parse(s.code)).filter(d => d['@type'] !== 'FAQPage').map(d => JSON.stringify(d));
// Si la herramienta declara "jsSinDatos" ([inicio, fin]), el bloque de datos del JS entre esos dos marcadores no se compara (D32d).
const recortar = c => {
  const j = cfg.jsSinDatos;
  if (!j) return c;
  const i = c.indexOf(j[0]), f = i < 0 ? -1 : c.indexOf(j[1], i);
  return i < 0 || f < 0 ? c : c.slice(0, i) + c.slice(f);
};
const datosJs = h => {
  const j = cfg.jsSinDatos;
  if (!j) return null;
  for (const s of scripts(h)) {
    const c = norm(s.code), i = c.indexOf(j[0]), f = i < 0 ? -1 : c.indexOf(j[1], i);
    if (i >= 0 && f >= 0) return c.slice(i, f);
  }
  return null;
};
// Bloques <script> que solo existen en el generado, declarados por el texto con el que empiezan (D74b).
const jsNuevos = cfg.jsBloquesNuevos || [];
const esNuevo = s => jsNuevos.some(m => s.code.trim().startsWith(m));
for (const m of jsNuevos) if (!scripts(B).some(s => s.code.trim().startsWith(m))) fail(`no está en el generado el bloque de JS declarado: "${m}"`);
const inline = h => scripts(h).filter(s => !/src=|ld\+json/.test(s.attrs) && !esNuevo(s) && !esRegistroSw(s) && !esAnalytics(s)).map(s => recortar(norm(s.code)));
const ldSust = cfg.jsonLdSustituciones || [];
for (const [de] of ldSust) if (!ld(A).some(s => s.includes(de))) fail(`el JSON-LD del original ya no contiene el texto sustituido: "${de.slice(0, 60)}…"`);
const ldA = ld(A).map(s => ldSust.reduce((r, [de, a]) => r.split(de).join(a), s));
cmpList(ldA, ld(B), `JSON-LD (sin FAQPage; ${ldSust.length} sustitución(es) declarada(s))`);
const jsSust = (cfg.jsSustituciones || []).map(([de, a]) => [norm(de), norm(a)]);
const inlineA = inline(A);
for (const [de] of jsSust) if (!inlineA.some(c => c.includes(de))) fail(`el JS del original ya no contiene el texto sustituido: "${de.slice(0, 60)}…"`);
const inlineAsust = inlineA.map(c => jsSust.reduce((r, [de, a]) => r.replace(de, () => a), c));
cmpList(inlineAsust, inline(B), `JS en línea (herramienta; ${jsSust.length} sustitución(es) declarada(s))`);
if (cfg.jsSinDatos) {
  const dA = datosJs(A), dB = datosJs(B);
  if (dA === null || dB === null) fail('jsSinDatos: no se encontraron los marcadores en el original o en el generado');
  else {
    const conteos = d => (cfg.jsConteos || []).map(k => d.split(k).length - 1);
    cmpList(conteos(dA), conteos(dB), `estructura de los datos del JS (${(cfg.jsConteos || []).length} recuento(s) declarado(s))`);
  }
}

// ── CSS ──
const quitarComentarios = c => c.replace(/\/\*[\s\S]*?\*\//g, '');
// El modo oscuro (D119a) es un añadido que ningún original tiene: se aparta su bloque @media y nada más.
// Que en claro no cambia nada y que en oscuro se lee lo comprueba tests/modo-oscuro.spec.mjs.
const sinOscuro = c => {
  const i = c.indexOf('@media screen and (prefers-color-scheme: dark)');
  if (i < 0) return c;
  let j = c.indexOf('{', i), n = 1;
  while (n && ++j < c.length) n += c[j] === '{' ? 1 : c[j] === '}' ? -1 : 0;
  return c.slice(0, i) + sinOscuro(c.slice(j + 1));
};
const css = h => sinOscuro(quitarComentarios([...h.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)].map(m => m[1]).join('\n')));
const reglas = c => [...c.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
  .map(m => `${norm(m[1]).replace(/\s*,\s*/g, ',')}{${norm(m[2]).replace(/\s*([:;,])\s*/g, '$1').replace(/;$/, '')}}`).sort();
const medias = c => [...new Set([...c.matchAll(/@media[^{]*/g)].map(m => norm(m[0])))].sort();
const rA = reglas(css(A)), rB = reglas(css(B));
// Reglas CSS del original cambiadas a propósito: [regla original, regla nueva o "" si se retira] (D60a).
for (const [de, a] of cfg.cssSustituciones || []) {
  const i = rA.indexOf(reglas(de)[0]);
  if (i < 0) fail(`el CSS del original ya no contiene la regla sustituida: "${de.slice(0, 60)}…"`);
  else rA.splice(i, 1, ...reglas(a));
}

if (cfg.cssExacto) {
  cmpList(rA, rB, 'reglas CSS');
} else {
  // El generado = CSS común del layout + CSS de la plantilla. Se exige que (1) todas las reglas del original
  // estén en el generado, (2) las reglas de más vengan del layout y (3) no se cuele nada del layout:
  // ni propiedades que el original no declare para ese selector, ni reglas para clases que la página usa.
  const layout = readFileSync('src/_includes/layouts/herramienta.njk', 'utf8');
  const rawLayout = (layout.match(/\{% raw %\}([\s\S]*?)\{% endraw %\}/) || [])[1];
  if (!rawLayout) fail('no se encontró el bloque {% raw %} de CSS en el layout');
  const rLayout = reglas(quitarComentarios(rawLayout || ''));
  const resto = [...rB], falta = [];
  for (const x of rA) { const i = resto.indexOf(x); if (i < 0) falta.push(x); else resto.splice(i, 1); }
  const partir = r => { const i = r.indexOf('{'); return [r.slice(0, i), r.slice(i + 1, -1)]; };
  const props = b => b.split(';').map(d => d.split(':')[0].trim()).filter(Boolean);
  const propsOrig = new Map();
  for (const r of rA) { const [s, b] = partir(r); propsOrig.set(s, new Set([...(propsOrig.get(s) || []), ...props(b)])); }
  const clases = new Set([...body(B).matchAll(/class="([^"]+)"/g)].flatMap(m => m[1].split(/\s+/)));
  const problemas = [];
  for (const x of falta) problemas.push(`regla del original que falta en el generado: ${x.slice(0, 120)}`);
  for (const x of resto) {
    if (!rLayout.includes(x)) { problemas.push(`regla de más que no viene del layout: ${x.slice(0, 120)}`); continue; }
    const [s, b] = partir(x);
    if (propsOrig.has(s)) {
      const admitidas = (cfg.cssPropsAdmitidas || {})[s] || []; // propiedades del layout que se declaran como desviación (D31c)
      const fuga = props(b).filter(p => !p.startsWith('--') && !propsOrig.get(s).has(p) && !admitidas.includes(p)); // las variables CSS sin usar no cuentan como fuga (D30d)
      if (fuga.length) problemas.push(`el layout aporta propiedades que el original no declara en "${s}": ${fuga.join(', ')}`);
    } else {
      const conClases = /\./.test(s);
      const usa = [...s.matchAll(/\.([\w-]+)/g)].some(m => clases.has(m[1]));
      if ((!conClases || usa) && !(cfg.cssSelectoresAdmitidos || []).includes(s)) problemas.push(`regla del layout para "${s}", que el original no define y la página usa`);
    }
  }
  if (problemas.length) fail(`CSS distinto del original:\n      ${problemas.join('\n      ')}`);
  else ok(`CSS: las ${rA.length} reglas del original están en el generado; ${resto.length} reglas de más, todas del layout y sin fugas`);
}
const mediaExtra = cfg.mediaSoloEnGenerado || [];
cmpList([...medias(css(A)), ...mediaExtra].sort(), medias(css(B)), `media queries (${mediaExtra.length} del layout declarada(s))`);

// ── Estructura ──
const ids = h => [...body(h).matchAll(/\sid="([^"]+)"/g)].map(m => m[1]).sort();
const aria = h => [...body(h).matchAll(/aria-label="([^"]+)"/g)].map(m => m[1]).sort();
const idsExtra = cfg.idsSoloEnGenerado || []; // ids nuevos declarados (D72a)
cmpList([...ids(A), ...idsExtra].sort(), ids(B), `ids (${idsExtra.length} añadido(s) declarado(s))`);
const ariaExtra = cfg.ariaSoloEnGenerado || [];
cmpList([...aria(A), ...ariaExtra].sort(), aria(B), `aria-labels (${ariaExtra.length} añadido(s) declarado(s))`);

// ── Texto ──
const text = h => norm(body(h).replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' '));
const tBfull = text(B);
const mRev = tBfull.match(REVISION);
if (!mRev) fail('falta "Última revisión: fecha" en el generado');
const fecha = mRev ? mRev[1] : '';
// Si la herramienta declara "zonaHasta", solo se compara el texto anterior a ese título (el resto se reescribió).
const zona = t => (cfg.zonaHasta ? t.split(cfg.zonaHasta)[0] : t);
let tA = zona(text(A));
for (const [de, a] of cfg.sustituciones || []) {
  const d = norm(de);
  if (!tA.includes(d)) { fail(`el original ya no contiene el texto sustituido: "${d.slice(0, 60)}…"`); continue; }
  tA = tA.replace(d, () => norm(a.split('{FECHA}').join(fecha)));
}
const tB = norm(zona(tBfull));
if (norm(tA) === tB) ok(`texto idéntico (${tB.split(' ').length} palabras, salvo ${(cfg.sustituciones || []).length} sustitución(es) declarada(s))`);
else {
  const x = norm(tA);
  let i = 0; while (i < x.length && x[i] === tB[i]) i++;
  fail(`texto distinto desde el carácter ${i}:\n      original: …${x.slice(Math.max(0, i - 40), i + 80)}\n      generado: …${tB.slice(Math.max(0, i - 40), i + 80)}`);
}

// ── Controles de lo declarado ──
for (const t of cfg.textosObligatorios || []) if (!tBfull.includes(t)) fail(`falta en el generado: «${t}»`);
const jsB = scripts(B).filter(s => !/src=|ld\+json/.test(s.attrs)).map(s => s.code).join(' ');
const retirados = (cfg.retirados || []).filter(s => tBfull.includes(s) || jsB.includes(s));
if (retirados.length) fail(`textos retirados que siguen en la página: ${retirados.join(' | ')}`);
else ok('ningún texto retirado sigue en la página');
const portadas = (cfg.portadas || []).filter(h => B.includes(`href="${h}"`));
if (portadas.length) fail(`enlaces a portadas de organismos: ${portadas.join(', ')}`);
else ok('sin enlaces a portadas de organismos');
for (const u of cfg.enlacesObligatorios || []) {
  if (B.includes(`href="${u}"`)) ok(`enlaza ${u}`);
  else fail(`falta el enlace a ${u}`);
}

console.log(`\n${errors} diferencia(s) no declarada(s).`);
process.exit(errors ? 1 : 0);
