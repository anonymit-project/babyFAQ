# Agentes y flujos de trabajo

## Principio
Nada se publica sin pasar por un Pull Request. Lo médico (Nivel 1 y 2) siempre lo aprueba el autor; la comprobación es administrativa (¿coincide el dato con la fuente enlazada?). Ver `05-politica-medica.md`.

## Capa 1 — sin coste (primero)
Scripts y GitHub Actions (gratuito en repos públicos): build Eleventy, validadores SEO, tests funcionales con Playwright (p. ej. cambiar kg ↔ lb y comprobar que el resultado se recalcula), monitor de cambios en fuentes oficiales (abre una issue con la diferencia), informe semanal de Search Console/GoatCounter.

### Estado de la Capa 1 (2026-11-09)
Implantados: `scripts/validate-static.mjs`, `scripts/validate-sources.mjs`, `tests/*.spec.mjs` y `.github/workflows/validate.yml`. Por defecto el validador revisa las 26 herramientas de `DEFAULT_FILES` (Nivel 1 y 2, sin migrar); las 15 migradas y `ruido-blanco` (creada en Eleventy) se validan desde `_site` en `validate.yml`. Para otra herramienta se añade a `DEFAULT_FILES` y se escribe su test. Pendientes: monitor de cambios en fuentes, informe semanal de Search Console/GoatCounter. La protección de rama (checks obligatorios) no se activa de momento (D55b).
Piloto Eleventy (2026-11-09): `talla-zapato` se genera desde `src/herramientas/`; `validate.yml` construye y valida `_site/talla-zapato.html` y compara con el original guardado en `legacy/`.
Segunda migración (2026-11-23): `talla-panal` (D28a–D28c). `compare-equivalence.mjs` pasa a recibir el slug y a leer `scripts/equivalencia/<slug>.json`; `validate.yml` lleva un paso de equivalencia por herramienta migrada y `pages.yml` exige `_site/<slug>.html`. Cada herramienta migrada añade: plantilla y JSON en `src/herramientas/`, original en `legacy/`, config en `scripts/equivalencia/` y una línea en esos dos workflows.
Tercera migración (2026-11-23): `tallas-ropa` (D30a–D30d). Su CSS original no declara `--sage` ni `--sage-bg`, y `compare-equivalence.mjs` pasa a ignorar las variables CSS (`--*`) al buscar fugas del layout. Requiere que el original no use esas variables.
Cuarta migración (2026-11-24): `bolsa-hospital` (D31a–D31d). `compare-equivalence.mjs` admite `metaSustituciones` (cambios declarados en las meta del original) y `cssPropsAdmitidas` (propiedades del layout admitidas por selector). Se usan para la descripción (138 → 151 caracteres, el validador exige 140–155) y para el `text-align` del subtítulo.
Quinta migración (2026-11-25): `juguetes-edad` (D32a–D32f). `compare-equivalence.mjs` normaliza las comillas del script de Analytics y admite `jsSinDatos` y `jsConteos` (el bloque de datos del JS no se compara, solo su estructura) y `cssSelectoresAdmitidos` (selectores de elemento del layout, como `*`, que el original declara de otra forma). Requiere que el JS de lógica sea idéntico al original.
Sexta migración (2026-11-25): `porteo` (D33a–D33f). Sin cambios en `compare-equivalence.mjs`: usa `metaSustituciones` (og:title y og:description, porque el layout toma ambos del `<title>` y de `ogDescription`), `jsSinDatos` y `jsConteos`. El CSS original de `porteo` declara las mismas propiedades que el layout en los selectores comunes, así que no hizo falta `cssPropsAdmitidas` ni `cssSelectoresAdmitidos`.
Séptima migración (2026-11-26): `checker-productos` (D34a–D34e). `compare-equivalence.mjs` admite `jsonLdSustituciones` (sustituciones declaradas en el JSON-LD del original, salvo el FAQPage) además de `metaSustituciones`, `jsSinDatos` y `jsConteos`. Última herramienta de Nivel 3 con web propia migrada.
Octava migración (2026-11-29): `percentil`, primera de Nivel 2 (D37a–D37e). `compare-equivalence.mjs` admite `ariaSoloEnGenerado` (aria-labels añadidos) y `mediaSoloEnGenerado` (media queries que aporta el layout); el layout acepta `pwa: true`. `validate.yml` construye con Eleventy antes de `test:e2e` porque el test de `percentil` lee `_site`. El JS de datos (tablas LMS) debe seguir idéntico al original.
Retoques de Nivel 3 (2026-11-29, D38a): `compare-equivalence.mjs` admite `tituloSustitucion` ([de, a]) para declarar un cambio del `<title>` del original, que antes se comparaba de forma estricta.
Novena migración (2026-12-01): `alimentos-edad`, primera de Nivel 1 (D40a–D40c). Sin cambios en `compare-equivalence.mjs` ni en el layout. Se migra sin tocar datos: no usa `zonaHasta` ni `jsSinDatos`, así que el texto y el JS (reglas y lista de alimentos) se comparan enteros con el original. Se quita de `DEFAULT_FILES` de `validate-static.mjs` y se valida desde `_site` en `validate.yml`; el test de Playwright lee `_site`. Nivel 1 nunca se fusiona sin aprobación del autor.
Décima migración (2026-12-03): `introduccion-solidos`, segunda de Nivel 1 (D42a–D42c). Mismo patrón que `alimentos-edad`, sin `zonaHasta` ni `jsSinDatos`: texto y JS se comparan enteros con el original. El layout gana `ogTitle` opcional (el original tenía un `og:title` distinto del `<title>`). Se quita de `DEFAULT_FILES` y se valida desde `_site` en `validate.yml`; el test lee `_site`. Nivel 1 nunca se fusiona sin aprobación del autor.
Undécima migración (2026-12-06): `solidos-agua`, tercera de Nivel 1 (D46a–D46c). Mismo patrón que `introduccion-solidos`, sin `zonaHasta` ni `jsSinDatos`: texto y JS se comparan enteros con el original. Sin cambios en `compare-equivalence.mjs` ni en el layout. Se quita de `DEFAULT_FILES` y se valida desde `_site` en `validate.yml`; el test lee `_site`. Nivel 1 nunca se fusiona sin aprobación del autor.
Duodécima migración (2026-12-16): `contracciones`, cuarta de Nivel 1 (D49a–D49d). El layout gana `fontsHref` opcional (el original usa otra URL de Google Fonts y el comparador exige `<link>` idénticos). Sin cambios de contenido: texto y JS se comparan enteros con el original; desviaciones del layout declaradas con `cssSelectoresAdmitidos` y `cssPropsAdmitidas`. Se quita de `DEFAULT_FILES` y se valida desde `_site` en `validate.yml`; el test lee `_site`. Nivel 1 nunca se fusiona sin aprobación del autor.
Decimotercera migración (2027-01-01): `temperatura-habitacion`, quinta de Nivel 1 (D101a). Sin FAQPage ni cambios en `compare-equivalence.mjs` o en el layout. El `text-align: justify` del subtítulo que pone el layout se anula en la plantilla (`cssSustituciones`) para que la página se vea igual. Además del comparador, se compararon capturas de la página antigua y la nueva.
Decimocuarta migración (2027-01-01): `ruido-bebe`, sexta de Nivel 1 (D102a). El FAQPage y las preguntas visibles salen de los mismos datos. Sin cambios en `compare-equivalence.mjs` ni en el layout; capturas y estilos calculados idénticos a 360, 390, 500 y 1200 px con todas las fichas abiertas.
Decimoquinta migración (2027-01-01): `tomas-leche`, séptima de Nivel 1 (D103a). Mismo patrón que `ruido-bebe`. Las metas `og:locale` y `og:site_name`, que el layout no lleva, van en la plantilla. Sin cambios en `compare-equivalence.mjs` ni en el layout; estilos calculados y resultados de la calculadora idénticos en las combinaciones comprobadas (ver el pull request).

## Capa 2 — agentes con IA (solo con cuenta de API y presupuesto)
- **Verificador de fuentes:** prepara PR con tabla "dato actual / dato en la fuente / enlace / cita".
- **Redactor:** actualiza o crea textos siguiendo estándares y voz.
- **Revisor adversarial de seguridad:** busca dosis, diagnósticos o promesas peligrosas.
- **Analista:** resume el informe semanal y propone prioridades.
Mientras no haya API, los mismos flujos se hacen en hilos, supervisados.

## Flujo por hilo
- Manda el «Protocolo de sesión» de `docs/CLAUDE.md` (D61a): un hilo por tarea, Claude clona el repo, edita en una rama y abre un pull request.

## Orden de migración a Eleventy
1. `talla-zapato` (Nivel 3) como piloto: comprobar mismo URL, canonical y JSON-LD que el HTML actual.
2. Resto de Nivel 3, luego Nivel 2, luego Nivel 1 (con tests y tabla de fuentes).
Cada migración debe producir HTML equivalente al actual antes de sustituirlo.
Estado (2027-01-01): 15 migradas: las 7 de Nivel 3, `percentil` (Nivel 2) y 7 de Nivel 1 (`alimentos-edad`, `introduccion-solidos`, `solidos-agua`, `contracciones`, `temperatura-habitacion`, `ruido-bebe`, `tomas-leche`). El orden real no siguió la lista: cada herramienta se migra después de auditarla. Auditadas y sin migrar: las 26 de `DEFAULT_FILES` (6 de Nivel 1). Ver `ESTADO.md`.
