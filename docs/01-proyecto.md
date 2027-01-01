# Proyecto — babyFAQ

- **Qué es:** herramientas interactivas para padres primerizos en español. URL: babyfaq.es · GitHub Pages + CDmon · visitas con GoatCounter, sin cookies (`contador.js`; GA4 retirado, D91a) · Formspree: mqeyrwpg · Amazon Afiliados (aún sin activar).
- **Stack actual:** HTML + CSS + JS puro. 37 herramientas (las 7 de Nivel 3, `percentil`, `alimentos-edad`, `introduccion-solidos`, `solidos-agua`, `contracciones`, `temperatura-habitacion`, `ruido-bebe`, `tomas-leche`, `calculadora-lactancia`, `primeros-auxilios`, `silla-coche`, `dosis-fiebre`, `fiebre`, `cuando-urgencias`, `fecha-parto`, `semanas-a-meses`, `tamano-bebe`, `peso-embarazo`, `patadas`, `sueno-bebe`, `hora-acostarse`, `regresiones-sueno`, `cuna-a-cama`, `desarrollo`, `edad-corregida`, `revisiones-pediatra`, `vacunas`, `control-esfinteres`, `ruido-blanco` y `registro-tomas`) se generan con Eleventy desde `src/` (salida en `_site`, mismas URLs `.html`); el resto sigue como un fichero autocontenido por herramienta. Tipografías Fraunces (titulares) + DM Sans (cuerpo). Paleta: terracota #c97a5e · crema #fdf6ee · warm-white #fffcf8.
- **Migración a Eleventy:** en curso, herramienta a herramienta (37 de 43; `ruido-blanco` y `registro-tomas` se crearon ya en Eleventy). Ver `08-agentes-y-flujos.md` y `09-decisiones.md`.
- **Autor:** anónimo; sin revisor médico. La credibilidad se apoya en fuentes enlazadas, fecha de revisión y la página "Cómo verificamos la información" (`como-verificamos.html`, D59a).
- **Foco actual:** fiabilidad de datos y usabilidad de las herramientas, y subir visitas. Sin newsletter.

## Categorías (43 herramientas; detalle en `data/inventario.json`)
Embarazo (7) · Lactancia (3) · Alimentación (3) · Sueño (7) · Crecimiento y salud (13) · Higiene y cuidados (4) · Ropa y tallas (2) · Seguridad (2) · Compras (2)

## Notas
- `dosis-fiebre.html` ya cubre paracetamol e ibuprofeno: no crear herramienta separada.
- El index no tiene back-link.
