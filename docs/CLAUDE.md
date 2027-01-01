# babyFAQ — guía maestra (CLAUDE.md)

Web de herramientas interactivas para padres primerizos en español (babyfaq.es). 43 herramientas en HTML/CSS/JS puro, GitHub Pages. Autor anónimo.
Ubicación en el repo: `docs/CLAUDE.md` y `docs/ESTADO.md` (el resto de rutas son relativas a la raíz del repo).

## Reglas de oro
1. Responder siempre en español.
2. Una tarea (o herramienta) a la vez. Al terminar, proponer la siguiente.
3. Ningún dato de salud sin fuente oficial. Leer `docs/05-politica-medica.md` antes de tocar herramientas de Nivel 1 o 2.
4. No cambiar URLs `.html` ni canonicals. No sobrescribir `sw.js`, `manifest.json`, `robots.txt`, `sitemap.xml` sin revisarlos.
5. Cambios quirúrgicos: solo lo que pide la tarea. Claude edita los ficheros en una rama y abre un pull request (propuesta de cambios); nunca escribe directamente en `main`. Lo fusiona según «Quién publica». Las fichas para copiar y pegar son solo el plan B (ver "Formato de entrega de cambios").
6. Coste cero primero: scripts y validadores antes que agentes con API de pago.
7. Afiliados nunca dentro de los resultados de una herramienta de salud.
8. Sin nombre ni datos personales del autor en ficheros del repo (es público).
9. Nunca asumir el contenido de un fichero: abrirlo en el repo. Al autor solo se le pide lo que no está ahí (p. ej. los CSV de visitas).
10. Despliegue: solo se publica lo que lista `.github/workflows/pages.yml`. Si una herramienta nueva necesita un fichero que no sea `.html` (CSS, JS, imágenes), añadirlo allí.
11. Útil de entrada: la web interpreta los datos para que los padres hagan algo sin leerse las normas. Una auditoría no quita la parte interactiva sin preguntar antes al autor (ver «Útil de entrada» en `docs/02-estandares-herramienta.md`).

## Qué es cada fichero y cuándo se usa
| Fichero | Para qué sirve | Cuándo |
|---|---|---|
| `docs/CLAUDE.md` | Esta guía: reglas y mapa de ficheros | Siempre |
| `CLAUDE.md` (raíz) | Una línea que carga esta guía sola en Claude Code. No escribir reglas ahí | No se edita |
| `docs/ESTADO.md` | "Dónde estamos": métricas reales, qué está hecho, siguiente paso | Siempre |
| `docs/01-proyecto.md` | Qué es la web, stack, categorías | Contexto general, herramientas nuevas |
| `docs/02-estandares-herramienta.md` | Checklist que debe cumplir toda herramienta (diseño, SEO, contenido, interactividad, técnico) | Crear, optimizar o revisar una herramienta |
| `docs/03-voz-y-estilo.md` | Tono, atribución, frases prohibidas, formato de números y fechas | Escribir o revisar textos de una herramienta |
| `docs/04-fuentes-autorizadas.md` | Qué es fuente válida, registro de fuentes verificadas y candidatas | Verificar o añadir fuentes |
| `docs/05-politica-medica.md` | Reglas para datos de salud: niveles de riesgo y líneas rojas | Cualquier herramienta de salud o automatización |
| `docs/06-seo-roadmap.md` | Fases SEO y qué toca | Priorizar visitas, backlinks, interlinking |
| `docs/07-monetizacion.md` | Reglas de afiliados Amazon | Solo si se habla de ingresos |
| `docs/08-agentes-y-flujos.md` | Cómo se automatiza y se migra a Eleventy | Eleventy, tests, monitor de fuentes, agentes |
| `docs/09-decisiones.md` | Registro de decisiones y motivos | Para no repetir debates; se añade al final |
| `docs/10-mantenimiento.md` | Lo poco que hay que mirar al año si nadie mantiene la web | Mantener la web sin Claude; al añadir algo que pueda caducar |
| `data/inventario.json` | Ficha de las 43 herramientas (nivel, prioridad, métricas, relacionadas, fuentes). Pesado | Solo interlinking, priorizar, fuentes, informes |
| `contador.js` | Contador de visitas sin cookies (GoatCounter). La dirección de la cuenta está solo ahí | Cambiar la cuenta o medir algo nuevo |
| `vigencia.js` | Aviso arriba de las herramientas de salud con más de 2 años sin revisar o con un calendario de vacunas de otro año (D113a). Lee la «Última revisión» del pie | Cambiar el plazo o el texto; añadir una herramienta de salud o cambiar el año del calendario |
| `compartir.js` | Botón «Compartir esta herramienta»: va donde está su etiqueta `<script>` en cada página (debajo de la herramienta) y comparte solo el canonical | Cambiar el botón o añadirlo a una herramienta nueva |
| `tema.js` | Botón de sol y luna para elegir modo claro u oscuro (D128a). Su etiqueta va detrás del `</style>` y sin `defer`. Los colores oscuros siguen en los bloques `@media (prefers-color-scheme: dark)` de cada página | Cambiar el botón o crear una página que no use el layout |
| `fonts/` | Tipos de letra Fraunces y DM Sans servidos por la propia web, con su licencia (D117a). `letras-opsz.css` es la variante que usan 4 páginas | No se edita; enlazar la hoja en páginas nuevas |
| `.github/workflows/pages.yml` | Define qué ficheros se publican en babyfaq.es | Al añadir ficheros públicos que no sean .html, o al migrar a Eleventy |
| `scripts/`, `tests/`, `.github/workflows/validate.yml` | Validador de Capa 1: checks estáticos, fuentes y tests Playwright | Al auditar o cambiar una herramienta, y al añadir una al validador |
| `eleventy.config.cjs`, `src/` | Capa de build: layout común (`src/_includes/layouts/herramienta.njk`) y, por herramienta migrada, una plantilla `.njk` + un `.json` de datos | Migrar o editar una herramienta ya migrada |
| `src/paginas/` | Páginas que no son herramientas (`como-verificamos` y `privacidad`). No van en el inventario. Las listas y cifras de `como-verificamos` salen de `src/_data/revision.cjs` | Cambiar cómo se revisa la información o qué datos recoge la web |
| `scripts/compare-equivalence.mjs`, `scripts/equivalencia/`, `legacy/` | Compara el HTML original (guardado en `legacy/`) con el generado: `node scripts/compare-equivalence.mjs <slug>`, con las desviaciones declaradas en `scripts/equivalencia/<slug>.json` | Al migrar una herramienta |

## Qué abrir según la tarea (Claude lo lee del repo; el autor no adjunta nada salvo lo marcado)
| Tarea | Documentos clave | Abrir |
|---|---|---|
| Optimizar SEO de una herramienta | 02, 06 (+05 si es Nivel 1/2) | HTML de la herramienta |
| Auditar fiabilidad de datos (Nivel 1/2) | 05, 02 | HTML completo + fuente oficial, que busca Claude (si no se puede abrir, la adjunta el autor) |
| Corregir un fallo o mejorar usabilidad (p. ej. kg ↔ lb) | 02 | HTML completo de la herramienta |
| Crear herramienta nueva | 01, 02, 03, 05, 06 | Una herramienta de referencia (p. ej. `src/herramientas/juguetes-edad.njk` y su `.json`) |
| Migrar a Eleventy | 08, 09, 02 | HTML de la herramienta a migrar, `scripts/compare-equivalence.mjs` y, como referencia, la `.njk` y el `.json` de una ya migrada (p. ej. `src/herramientas/checker-productos.*` y `scripts/equivalencia/checker-productos.json`) |
| Interlinking o priorizar | 06 | `data/inventario.json` |
| Informe de visitas | ESTADO | **Adjunta el autor:** CSV nuevos de Search Console y GoatCounter |
| Backlinks y promoción | 06 (Fase 4) | — |
| Monetización | 07 | — |
| Buscar fuentes oficiales | 04, 05 | `data/inventario.json` (solo las herramientas de la tarea) |

## Formato de entrega de cambios
**Lo normal: un pull request por tarea.** Rama nueva desde `main`, compilar con Eleventy, pasar validadores, comparaciones y tests, y abrir el pull request con: qué cambia, qué comprobar en el móvil y resultado de los tests.

**Quién publica (D57e).** Claude fusiona el pull request, solo si los dos checks de GitHub (`estatico` y `fuentes-y-tests`) están en verde en el último commit; con uno en rojo o sin terminar, no se fusiona.
- **Cambia un dato o un texto de salud (Nivel 1 o 2):** antes, enseñar en el hilo la tabla «dato actual / dato en la fuente / enlace» y preguntar con botones «Publicar / Esperar». Sin un «Publicar» del autor en ese hilo, no se fusiona. Si después cambia algún dato, se vuelve a preguntar.
- **Lo demás (Nivel 3, documentación, tests, scripts, diseño):** se publica sin preguntar. En caso de duda, se trata como salud.
- Después de fusionar, comprobar que «Publicar en GitHub Pages» termina bien y decir al autor qué se ha publicado y qué mirar en el móvil.

**Plan B, solo si Claude no puede subir cambios al repo (se avisa al principio del hilo): fichas.** Ejemplo:

```
FICHA 1 · docs/ESTADO.md
- Acción: SUSTITUIR LÍNEA
- Localizar: la línea que empieza por "Última actualización:"
- Pegar: Última actualización: 2026-11-10.
- Comprobar: Ctrl+F "Última actualización" da 1 resultado.
```

Acciones posibles: SUSTITUIR LÍNEA, SUSTITUIR BLOQUE, INSERTAR DESPUÉS DE, INSERTAR ANTES DE, BORRAR, AÑADIR AL FINAL.
- El texto a localizar se copia literal del fichero y debe aparecer una sola vez. Si no, se amplía el texto hasta que sea único.
- Una ficha = una acción. Si el cambio afecta a más de la mitad del fichero, se entrega entero y se avisa.
- JSON: objeto completo, atención a las comas, validar antes del commit.
- Si el texto a localizar no aparece en tu fichero: no improvises, envía esa parte y se rehace la ficha.

## Entorno de trabajo
- **Pull requests:** con `gh api` (REST); `gh pr create` falla.
- **Commits:** con la identidad `anonymit-project`, no la de Claude.
- **Tests en local:** `npm install --no-package-lock` y un fichero de configuración de Playwright fuera del repo, con `executablePath` al Chromium de `/opt/pw-browsers` (el número de versión cambia) y `testDir` con la ruta completa de `tests/`.
- **Webs:** `babyfaq.es` y `dgt.es` no se abren desde el terminal, sí en el navegador. WebFetch puede devolver copias de hace días.
- **Saltos de línea:** `index.html` usa CRLF; conservarlos.

## Protocolo de sesión (un hilo por tarea)
- **Antes de empezar (D61a):** un hilo por tarea y solo uno a la vez. La conversación principal propone la tarea y espera el visto bueno del autor. Las preguntas rápidas se contestan ahí, sin abrir hilo.
- **Inicio:** leer de ESTADO «Siguiente» y «Pendientes del autor» y resumir en 3 líneas dónde estamos. Las **decisiones y aprobaciones pendientes del autor se preguntan con botones en la conversación principal** (la más importante primero), con opción recomendada, pros y contras. El hilo solo pregunta lo de su tarea.
- **Cierre:** incluir en el mismo pull request `ESTADO.md` actualizado y, si hubo decisiones, la línea de `09-decisiones.md`; dar el enlace al pull request y explicar en una frase sencilla cualquier paso de GitHub que se mencione (PR, merge, CI). No hay prompt de relevo: lo que quede pendiente del autor se anota en «Pendientes del autor» de `ESTADO.md`. Al terminar, decir qué se ha publicado y proponer lo siguiente de `ESTADO.md`. Al fusionar el pull request, el hilo deja de vigilarlo.
- **Modelo y esfuerzo:** salud (Nivel 1 o 2) y herramientas nuevas, Opus 5.6 con esfuerzo medio; el resto, y la coma decimal, Sonnet 5.6 con esfuerzo medio.
- **Decisiones:** cada decisión del autor se plantea como una pregunta con 2–3 opciones, la recomendada marcada y sus pros y contras; el autor responde y se avanza. El autor solo lee lo que se le pregunta por pantalla (botones): ninguna decisión ni aprobación puede quedar solo en un fichero o en el texto de una ficha. La línea de `09-decisiones.md` recoge la opción elegida.
- **Ficheros al día:** manda `main` en GitHub. El conocimiento del proyecto puede ir por detrás: clonar el repo al empezar y no usar la copia sincronizada. Si hay un pull request sin fusionar que toque los mismos ficheros, avisar antes de empezar.
- **Dónde se trabaja (D61a):** en el proyecto babyFAQ de Claude, con una conversación principal y un hilo por tarea.
- **Repaso de documentación (D21c):** al cerrar cada lote de la ronda de aprobación, y un repaso completo al mes (si `ESTADO` indica que han pasado más de 30 días desde el último, proponerlo en la conversación principal). Busca decisiones pendientes del autor, frases obsoletas (cifras, fechas o estados que ya no cuadran), duplicados y contradicciones entre `ESTADO`, `09`, `05`, el inventario y las páginas, y entrega las correcciones en un pull request. La fecha del último repaso completo se anota en `ESTADO`.
- PROTOCOLO DE ACTUALIZACIÓN (al cerrar cada tarea, sin que te lo pida)
Revisa esta tabla y actualiza en el mismo pull request solo lo que cambie:

| Qué ha pasado | Qué actualizar |
|---|---|
| Se termina cualquier tarea | `docs/ESTADO.md` (hecho, siguiente paso) |
| Se toma una decisión | Línea nueva con fecha al final de `docs/09-decisiones.md` |
| Se modifica o revisa una herramienta | Su objeto en `data/inventario.json` (ultima_revision, estado_verificacion, fuentes) y, si cambia una fase, `docs/06-seo-roadmap.md` |
| Se crea una herramienta nueva | Su objeto en `data/inventario.json`, el recuento de `docs/01-proyecto.md` y el recordatorio de añadirla al sitemap |
| Llegan datos nuevos de tráfico | Línea base de `docs/ESTADO.md` y, si cambian las metas, `docs/06` y `docs/07` |
| Se verifica una fuente oficial | `fuentes` en `data/inventario.json` y `docs/04-fuentes-autorizadas.md` |
| Se audita una herramienta de Nivel 1 o 2 | Enlace a `como-verificamos.html` junto a su «Última revisión» (lo exige el test) |
| Cambia cómo se revisa (quién aprueba, papel de la IA, citas en PDF ya comprobadas a mano, revisor médico) | Texto y fecha de `src/paginas/como-verificamos.*` |
| Cambia qué datos recoge o guarda la web, o qué empresas intervienen | Texto y fecha de `src/paginas/privacidad.*` |
| Cambian las reglas de salud | `docs/05-politica-medica.md` y una línea en `docs/09-decisiones.md` |

Reglas:
- Del inventario se edita solo el objeto JSON de la herramienta afectada.
- Antes de crear un fichero nuevo, comprueba que no existe uno con ese propósito; si procede, propón nombre y número, y entrega también la fila nueva para la tabla de `docs/CLAUDE.md`.
- Termina con el enlace al pull request.
