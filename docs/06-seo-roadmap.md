# Roadmap SEO — fases y estado (actualizado 2027-01-02)

Base real: 2.168 sesiones en 90 días (hasta el 2026-12-30), casi todo en diciembre y ~71 % de las páginas vistas en `calculadora-lactancia` (ver `ESTADO.md`). El cuello de botella sigue siendo la visibilidad y la autoridad del dominio, no el volumen de contenido.

- **Fase 0 — Base técnica:** hechos Eleventy, validadores SEO y tests Playwright; sin implantar el monitor de fuentes y el informe de Search Console/GoatCounter. Ver `08-agentes-y-flujos.md`.
- **Fase 1 — Optimizar herramientas con más tracción: HECHA** para `calculadora-lactancia`, `percentil`, `talla-panal`, `primeros-auxilios`, `tomas-leche` (title, h1, meta, interlinking, FAQPage). Nota del repaso del 2026-11-26: en `talla-panal` solo consta title, h1 y meta; el HTML migrado no tiene bloque de relacionadas ni FAQPage. Pendiente de decidir si se añaden (Fase 3). `tomas-leche` aplicada 2026-11-06 (FAQPage de 5 preguntas con fuente tras la auditoría del 2026-11-08; base 232 impresiones, posición 20; medir del 4 al 18 de dic 2026).
Verificar en Search Console a las 4–6 semanas si mejora el CTR (p. ej. "calculadora alcohol lactancia", posición 4,3 sin clics en el periodo medido).
Meta de calculadora-lactancia reescrita 2026-11-10 (sin “con total seguridad”); medir del 8 al 22 de dic. (Calendario completo de mediciones: `ESTADO.md`, bloque 3.)
- **Fase 2 — Texto en la página de inicio:** 300–400 palabras con keywords naturales por categoría, sin cambiar la estructura visual.
- **Fase 3 — Interlinking sistemático:** usar `relacionadas` de `data/inventario.json`; bloque "Herramientas relacionadas" consistente en las 46.
- **Fase 4 — Autoridad externa (backlinks):** ahora es la palanca más importante. Primera ronda el 2026-12-28: el autor envió un correo a cada uno de estos: Microsiervos, Bebés y Más, WWWhat's New y El Club de los Padres Primerizos (reserva sin usar: Primerizalia). Revisar respuestas y enlaces hacia el 2027-01-25. Descartados: Menéame (sus condiciones prohíben usarlo solo para promocionar una web) y Reddit r/padres (es el foro de un equipo de béisbol). Sin comprobar sus normas: BabyCenter, ForoBebé, Crianza Natural, ForoCoches y Madresfera. Sin enlaces pagados ni intercambios. Se envía una vez por sitio, desde un correo sin el nombre del autor.
- **Fase 5 — Nuevas herramientas (gaps):** costras-cabeza, hitos-habla, papillas-bebe. Hechas: ruido-blanco (2026-12-28, D57a), registro-tomas (2027-01-01, D111a), reflujo-bebe (2027-01-02, D131a), crisis-lactancia (2027-01-02, D135a) y alimentacion-embarazo (2027-01-02, D137a). Las de salud entran con Nivel y fuentes desde el primer día.
- **Fase 6 — Monetización:** aplazada; ver `07-monetizacion.md`.

## Visibilidad en asistentes de IA
Llegan visitas puntuales (chatgpt.com; la última a `temperatura-habitacion`). Mantener: respuesta clara al principio, datos con fuente y fecha, JSON-LD correcto, no bloquear rastreadores en `robots.txt`.
