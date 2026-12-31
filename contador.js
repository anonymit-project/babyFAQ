// Contador de visitas sin cookies (GoatCounter, D91a).
// Envía la página, su título y, si vienes de otra web, cuál. No guarda ni lee nada en el móvil.
// Parámetros: https://www.goatcounter.com/help/pixel
(function () {
  'use strict';
  const CONTADOR = 'https://babyfaq.goatcounter.com/count';

  // Solo cuenta en la web publicada: ni copias, ni pruebas, ni navegadores automáticos
  const activo = location.hostname === 'babyfaq.es' && !navigator.webdriver;

  function enviar(datos) {
    if (!activo) return;
    const url = CONTADOR + '?' + new URLSearchParams(datos);
    if (navigator.sendBeacon && navigator.sendBeacon(url)) return;
    new Image().src = url + '&rnd=' + Math.random().toString(36).slice(2, 7);
  }

  function visita() {
    // Sin lo que vaya detrás de «?»: puede llevar identificadores de otras webs
    const datos = { p: location.pathname.replace(/^\/index\.html$/, '/'), t: document.title };
    if (datos.p !== '/' && !datos.p.endsWith('.html')) datos.p += '.html';
    try {
      const origen = new URL(document.referrer);
      if (origen.hostname !== location.hostname) datos.r = origen.origin + origen.pathname;
    } catch { /* sin página de origen */ }
    enviar(datos);
  }

  // Si la página se abre en segundo plano, espera a que se vea
  if (document.visibilityState === 'visible') visita();
  else document.addEventListener('visibilitychange', function alVerse() {
    if (document.visibilityState !== 'visible') return;
    document.removeEventListener('visibilitychange', alVerse);
    visita();
  });
})();
