#!/usr/bin/env node
// Comprueba que las fuentes del inventario responden y que la cita literal aparece en el texto.
import { readFileSync } from 'node:fs';

const slugs = process.argv.slice(2).length ? process.argv.slice(2) : ['tomas-leche', 'calculadora-lactancia', 'primeros-auxilios', 'dosis-fiebre', 'fiebre', 'cuando-urgencias', 'temperatura-habitacion', 'talla-zapato', 'bolsa-hospital', 'alimentos-edad', 'introduccion-solidos', 'solidos-agua', 'contracciones', 'ruido-bebe', 'ruido-blanco', 'silla-coche', 'vacunas', 'revisiones-pediatra', 'peso-embarazo', 'masaje-bebe', 'bano-bebe', 'fecha-parto', 'sueno-bebe', 'regresiones-sueno', 'hora-acostarse', 'edad-corregida', 'desarrollo', 'patadas', 'tamano-bebe', 'semanas-a-meses', 'control-esfinteres', 'denticion', 'denticion-alivio', 'llanto-bebe', 'colicos-bebe', 'cuna-a-cama', 'reflujo-bebe', 'crisis-lactancia', 'alimentacion-embarazo'];
const inventario = JSON.parse(readFileSync('data/inventario.json', 'utf8'));
const norm = s => s
  .replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ')
  .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&frac12;/g, '½').replace(/&#189;/g, '½')
  .replace(/&([aeiou])acute;/gi, (_, l) => `${l}\u0301`.normalize('NFC')).replace(/&ntilde;/gi, 'ñ').replace(/&uuml;/gi, 'ü') // tildes escritas como entidades (vacunasaep.org)
  .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
  .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d))
  .replace(/&[nm]dash;/g, '–').replace(/[‐‑‒–—]/g, '-') // «2–3» y «2-3» son la misma cita (who.int); los números se siguen comprobando
  .replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\u00a0/g, ' ')
  .replace(/\s+½/g, '½').replace(/\s+/g, ' ').toLowerCase().trim();

const gh = process.env.GITHUB_ACTIONS;
let errors = 0, warnings = 0;

// Caída de la web de la DGT (D60b): responde «200 OK» con el título «Página sin servicio», así que la cita no puede aparecer.
// Se trata como web sin servicio (aviso). Cualquier otro contenido sin la cita sigue siendo un error.
// Desde el 2026-12-29 la DGT usa otra página de mantenimiento (D65e): se reconoce por su título y su aviso, los dos a la vez.
const mantenimiento = html => /<title>[^<]*acceso al portal\s*<\/title>/i.test(html) && /El servicio se restablecer(?:á|&aacute;|&#225;|&#xe1;) progresivamente/i.test(html);
const sinServicio = (url, html) => new URL(url).hostname === 'www.dgt.es' && (/<title>\s*P(?:á|&aacute;|&#225;|&#xe1;)gina sin servicio/i.test(html) || mantenimiento(html));

// En Familia (AEP) guarda el texto del artículo en los datos de la página (self.__next_f), dentro de <script> (D78d).
// Se añade ese texto al HTML para buscar la cita; tiene que aparecer literal igualmente.
const cuerpoNext = html => {
  const datos = [...html.matchAll(/self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)/g)].map(m => JSON.parse(m[1])).join('');
  return [...datos.matchAll(/"text":("(?:[^"\\]|\\.)*")/g)].map(m => JSON.parse(m[1])).join('').replace(/</g, '&lt;');
};

async function get(url) {
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; babyFAQ-validator)' }, signal: AbortSignal.timeout(20000) });
      if (r.ok) {
        const html = await r.text();
        return sinServicio(url, html) ? { error: 'web sin servicio' } : { html: `${html} ${cuerpoNext(html)}` };
      }
      if (i === 2) return { error: `HTTP ${r.status}` };
    } catch (e) { if (i === 2) return { error: e.message }; }
    await new Promise(r => setTimeout(r, 2000));
  }
}

// PDF: no se lee la cita, pero sí se comprueba que el fichero existe y no lleva a otro documento.
// El nombre se compara sin el código que la AEP añade al final (5_sinusitis_8fc49e4057.pdf = 5_sinusitis.pdf).
const nombrePdf = u => decodeURIComponent(new URL(u).pathname.split('/').pop()).toLowerCase().replace(/\.pdf$/, '').replace(/_[0-9a-f]{10}$/, '');
const pdfs = new Map(); // cada PDF se abre una sola vez aunque tenga varias citas

async function checkPdf(url) {
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; babyFAQ-validator)' }, signal: AbortSignal.timeout(20000) });
      const tipo = r.headers.get('content-type') || '';
      await r.body?.cancel();
      if (r.status === 404 || r.status === 410) return { roto: `el PDF ya no existe (HTTP ${r.status})` };
      if (r.ok) {
        if (r.redirected && nombrePdf(r.url) !== nombrePdf(url)) return { roto: `el enlace lleva a otro documento (${r.url})` };
        if (/text\/html/i.test(tipo)) return { roto: 'el enlace abre una página web, no un PDF' };
        return { ok: r.redirected ? `el PDF abre, pero se ha movido a ${r.url}` : 'el PDF abre' };
      }
      if (i === 2) return { error: `HTTP ${r.status}` };
    } catch (e) { if (i === 2) return { error: e.message }; }
    await new Promise(r => setTimeout(r, 2000));
  }
}

const ESPERAS = [3000, 10000, 30000];
const releidas = new Set();
const paginas = new Map(); // cada página web se abre una sola vez aunque tenga varias citas (D78d)

for (const slug of slugs) {
  const tool = inventario.herramientas.find(h => h.slug === slug);
  if (!tool) { console.error(`✗ ${slug}: no está en el inventario`); errors++; continue; }
  console.log(`\n${slug}`);
  for (const f of tool.fuentes || []) {
    if (/\.pdf(?:$|[?#])/i.test(f.fuente_url)) {
      if (!pdfs.has(f.fuente_url)) {
        const pdf = await checkPdf(f.fuente_url);
        pdfs.set(f.fuente_url, pdf);
        if (pdf.roto) {
          errors++;
          console.error(`  ✗ ${pdf.roto}: ${f.fuente_url}`);
          if (gh) console.log(`::error::Enlace roto, ${pdf.roto}: ${f.fuente_url}`);
        } else if (pdf.error) {
          warnings++;
          console.warn(`  ! no se pudo abrir el PDF (${pdf.error}): ${f.fuente_url}`);
          if (gh) console.log(`::warning::PDF sin comprobar (${pdf.error}): ${f.fuente_url}`);
        } else console.log(`  ✓ ${pdf.ok}: ${f.fuente_url}`);
      }
      warnings++;
      console.warn(`  ! PDF: cita sin comprobar automáticamente, verificación manual (${f.fuente_organismo}): ${f.fuente_url}`);
      if (gh) console.log(`::warning::Fuente en PDF, verificar la cita a mano: ${f.fuente_url}`);
      continue;
    }
    if (!paginas.has(f.fuente_url)) paginas.set(f.fuente_url, await get(f.fuente_url));
    let res = paginas.get(f.fuente_url);
    const contiene = r => norm(r.html).includes(norm(f.cita_literal_breve));
    if (res.error) {
      warnings++;
      console.warn(`  ! no se pudo comprobar (${res.error}): ${f.fuente_url}`);
      if (gh) console.log(`::warning::Fuente sin comprobar (${res.error}): ${f.fuente_url}`);
      continue;
    }
    // Una web puede devolver a ratos una página incompleta o de control (pmc.ncbi.nlm.nih.gov, D113c): antes de dar error
    // se vuelve a leer con esperas cada vez más largas, una sola tanda por página. La cita tiene que acabar apareciendo igualmente.
    if (!contiene(res) && !releidas.has(f.fuente_url)) {
      releidas.add(f.fuente_url);
      for (const espera of ESPERAS) {
        console.log(`  … sin la cita (${res.html.length} caracteres, título «${res.html.match(/<title[^>]*>([^<]*)/i)?.[1].trim() ?? 'ninguno'}»), se vuelve a leer en ${espera / 1000} s: ${f.fuente_url}`);
        await new Promise(r => setTimeout(r, espera));
        const otra = await get(f.fuente_url);
        if (!otra.error) paginas.set(f.fuente_url, res = otra);
        if (contiene(res)) break;
      }
    }
    if (contiene(res)) console.log(`  ✓ cita encontrada en ${f.fuente_organismo}: ${f.fuente_url}`);
    else {
      errors++;
      console.error(`  ✗ cita NO encontrada en ${f.fuente_url}: "${f.cita_literal_breve}"`);
      if (gh) console.log(`::error::Cita no encontrada en ${f.fuente_url}`);
    }
  }
}
const cuenta = k => [...pdfs.values()].filter(p => p[k]).length;
console.log(`\nPDF distintos: ${cuenta('ok')} abren, ${cuenta('roto')} rotos, ${cuenta('error')} sin poder comprobar.`);
console.log(`\n${errors} error(es), ${warnings} aviso(s) (un aviso = fuente sin poder comprobar, no es error de datos).`);
process.exit(errors ? 1 : 0);
