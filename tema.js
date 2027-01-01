// Botón de sol y luna para elegir modo claro u oscuro (D128a). Mientras no se toca, la web sigue el ajuste del móvil.
// La elección se guarda solo en este navegador y vale para todas las páginas.
// No repite colores: enciende o apaga los bloques «@media (prefers-color-scheme: dark)» que ya trae cada página.
// La etiqueta va detrás del </style> y sin «defer», para que la página no parpadee con el otro modo al abrirse.
(function () {
  'use strict';
  const CLAVE = 'babyfaq-tema'; // «claro» u «oscuro»
  const sistema = window.matchMedia('(prefers-color-scheme: dark)');
  const bloques = [...document.styleSheets]
    .filter(hoja => hoja.ownerNode.tagName === 'STYLE')
    .flatMap(hoja => [...hoja.cssRules])
    .filter(regla => regla.media && regla.media.mediaText.includes('prefers-color-scheme: dark'))
    .map(regla => [regla, regla.media.mediaText]);
  const meta = document.querySelector('meta[name="color-scheme"]');
  const barras = [...document.querySelectorAll('meta[name="theme-color"]')].map(m => [m, m.content]);

  let tema = null;
  function leer() {
    try {
      const v = localStorage.getItem(CLAVE);
      return v === 'claro' || v === 'oscuro' ? v : null;
    } catch {
      return tema; // sin permiso para guardar: la elección dura lo que dure la página
    }
  }

  let boton;
  function aplicar() {
    const oscuro = tema ? tema === 'oscuro' : sistema.matches;
    for (const [regla, original] of bloques) {
      regla.media.mediaText = !tema ? original : oscuro ? 'screen' : 'not all';
    }
    if (meta) meta.content = !tema ? 'light dark' : oscuro ? 'dark' : 'light';
    // Barra del navegador: la primera etiqueta lleva el color claro y la segunda el oscuro
    if (barras.length === 2) {
      for (const [m, original] of barras) m.content = tema ? barras[oscuro ? 1 : 0][1] : original;
    }
    if (boton) boton.setAttribute('aria-pressed', String(oscuro));
  }
  function releer() {
    tema = leer();
    aplicar();
  }

  releer();
  sistema.addEventListener('change', aplicar);
  window.addEventListener('pageshow', releer); // al volver atrás a una página ya abierta
  window.addEventListener('storage', releer); // cambiado en otra pestaña

  const SOL = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
  const LUNA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>';

  document.addEventListener('DOMContentLoaded', () => {
    const caja = document.querySelector('.container');
    if (!caja) return;
    const estilo = document.createElement('style');
    estilo.textContent =
      '.tema{position:absolute;top:27px;right:24px;z-index:2;min-height:44px;padding:0;background:none;border:0;cursor:pointer;animation:none;-webkit-tap-highlight-color:transparent}' +
      '.tema span{display:flex;gap:2px;padding:2px;border:1px solid rgba(196,168,152,0.55);border-radius:20px}' +
      '.tema svg{width:24px;height:24px;padding:5px;border-radius:50%;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;color:#a8928a}' +
      '.tema[aria-pressed="false"] svg:first-child{background:#f3ddc9;color:#8a4a30}' +
      '.tema[aria-pressed="true"] svg:last-child{background:#55423a;color:#f1e6dc}' +
      '@media (min-width:640px){.tema{right:40px}}' +
      '@media print{.tema{display:none}}';
    boton = document.createElement('button');
    boton.type = 'button';
    boton.className = 'tema';
    boton.title = 'Modo oscuro';
    boton.setAttribute('aria-label', 'Modo oscuro');
    boton.innerHTML = `<span>${SOL}${LUNA}</span>`;
    boton.addEventListener('click', () => {
      tema = boton.getAttribute('aria-pressed') === 'true' ? 'claro' : 'oscuro';
      try { localStorage.setItem(CLAVE, tema); } catch { /* vale solo para esta página */ }
      aplicar();
    });
    document.head.append(estilo);
    caja.prepend(boton);
    aplicar();

    // A la misma altura que «Volver al inicio», que cada página coloca un poco distinto
    const volver = caja.querySelector('.back-link');
    if (!volver) return;
    const alinear = () => { boton.style.top = `${volver.offsetTop + volver.offsetHeight / 2 - 22}px`; };
    alinear();
    window.addEventListener('load', alinear); // con los tipos de letra ya puestos
    window.addEventListener('resize', alinear);
  });
})();
