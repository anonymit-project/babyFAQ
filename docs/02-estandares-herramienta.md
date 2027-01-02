# Estándares obligatorios en CADA herramienta

## Estructura visual
- Back-link `← Volver al inicio` arriba izquierda · 13px · color var(--soft) → var(--terracota) en hover.
- Contenedor: max-width 440px mobile → ~860px desktop (media query desde 640px).
- h1: 28px mobile → 34px (480px) → 38px (640px).
- Cards en grid 2 columnas en desktop donde aplique; border-radius 20px, box-shadow sutil.
- Noise + blobs fijos como fondo decorativo; blobs reposicionados en desktop para no tapar contenido.

## SEO
- `<title>` con keyword principal · `<meta description>` 140–155 caracteres con llamada a la acción.
- `og:title` + `og:description` · `<link rel="canonical">` a la URL final.
- Un único `<h1>`, estructura semántica h2/h3 · texto total >600 palabras.
- JSON-LD (FAQPage donde aplique).

## Contenido
- Mínimo 3 secciones informativas al final (qué es X, cuándo preocuparse, consejos).
- Tono cálido y cercano, párrafos cortos, fácil de escanear.
- Sección "Fuentes consultadas" antes del disclaimer médico final. Nivel 1 y 2: documentos concretos de organismos oficiales (ver `04-fuentes-autorizadas.md`), 2–4 si los hay; se admite uno solo si no hay otro con el dato (D55e). Nivel 3: opcional; si existe, solo enlaza documentos que respalden una afirmación concreta (nunca portadas) y las tablas se rotulan como orientativas de babyFAQ (D26b).
- Mostrar "Última revisión: fecha".

## Útil de entrada (D70a)
La gracia de la web es interpretar los datos: metes tu caso y sales con algo que puedes hacer. Referencia: `calculadora-lactancia`.
- Lo primero es el control (edad, peso, temperatura…) y justo debajo la respuesta para ese caso. Avisos de urgencia aparte, normas, fuentes y matices van después.
- La respuesta dice qué hacer o qué significa, no solo qué dice cada organismo.
- Al auditar, la parte interactiva no se quita por no tener fuente. Por este orden: (1) buscar una fuente que permita mantenerla; (2) mantenerla rotulada «Orientación de babyFAQ, no oficial», separada de los datos con fuente, con excepción en `05` y test (precedentes: togs de `temperatura-habitacion` y ventana de `sueno-bebe`); (3) retirarla solo si el autor lo elige en un botón que diga qué se pierde.
- El paso 2 no vale para dosis, umbrales de fiebre o urgencia, ni para decir que algo «es seguro» (líneas rojas de `05`).

## Interactividad
- Hold-to-repeat en todos los selectores numéricos (touchstart + mousedown, aceleración progresiva).
- Resultados siempre dinámicos y contextuales, nunca un número sin explicación; al cambiar de unidad (p. ej. kg ↔ lb) todo el resultado y el texto se recalculan.
- Estados vacíos bien manejados.

## Técnico
- Contador de visitas sin cookies `<script defer src="/contador.js"></script>` (D91a; nada de Google Analytics) · `<link rel="icon" href="/favicon.svg" type="image/svg+xml">` · `<meta name="theme-color" content="#fdf6ee">` · `lang="es"`.
- En salud (Nivel 1 y 2), `<script defer src="/vigencia.js"></script>` (D113a; el layout ya lo lleva). Necesita un `<header>` y, al pie, «Última revisión: D de mes de AAAA» con el enlace a `como-verificamos.html`.
- Instalable (D89a): manifest, icono de iPhone, metas de app y registro de `sw.js`, como en cualquier otra página (lo comprueba `tests/instalar.spec.mjs`).
- `aria-label` en todos los controles interactivos (botones +/−, toggles).
- Disclaimer médico al pie en toda herramienta de salud.
- Modo claro y oscuro con el botón de sol y luna (D119a, D128a): `"oscuro": true` en el `.json` y los colores propios en el bloque `oscuro` de la plantilla (lo comprueba `tests/modo-oscuro.spec.mjs`).
- Botón «Compartir esta herramienta»: `<script src="/compartir.js">` debajo de la herramienta.
- Tipos de letra propios: `<link href="/fonts/letras.css" rel="stylesheet">` (D117a); nada de Google Fonts (lo comprueba `tests/fuentes.spec.mjs`).
- Sin dependencias de JS externo.
