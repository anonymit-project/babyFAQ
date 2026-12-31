// Contador de visitas sin cookies (GoatCounter, D91a).
// Envía la página, su título y, si vienes de otra web, cuál. No guarda nada en el móvil,
// salvo si alguien pide que no se cuenten sus visitas: babyfaq.es/#no-contar (y #si-contar para volver).
// Parámetros: https://www.goatcounter.com/help/pixel
(function () {
  'use strict';
  const CONTADOR = 'https://babyfaq.goatcounter.com/count';

  // Solo cuenta en la web publicada: ni copias, ni pruebas, ni navegadores automáticos
  const activo = location.hostname === 'babyfaq.es' && !navigator.webdriver;

  const CLAVE = 'no-contar';
  function excluido() {
    try { return localStorage.getItem(CLAVE) === '1'; } catch { return false; }
  }

  function atenderPeticion() {
    if (location.hash !== '#no-contar' && location.hash !== '#si-contar') return;
    const excluir = location.hash === '#no-contar';
    history.replaceState(null, '', location.pathname + location.search);
    try {
      if (excluir) localStorage.setItem(CLAVE, '1');
      else localStorage.removeItem(CLAVE);
      alert(excluir ? 'Hecho: tus visitas desde este navegador ya no se cuentan.' : 'Hecho: tus visitas desde este navegador se vuelven a contar.');
    } catch {
      alert('No se ha podido guardar: este navegador no lo permite.');
    }
  }
  atenderPeticion();
  addEventListener('hashchange', atenderPeticion);

  function enviar(datos) {
    if (!activo || excluido()) return;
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

  // Para contar un uso dentro de la página (p. ej. el botón «Compartir»). El nombre no empieza por «/»
  window.contarEvento = (nombre, titulo) => enviar({ p: nombre, t: titulo, e: true });

  // Si la página se abre en segundo plano, espera a que se vea
  if (document.visibilityState === 'visible') visita();
  else document.addEventListener('visibilitychange', function alVerse() {
    if (document.visibilityState !== 'visible') return;
    document.removeEventListener('visibilitychange', alVerse);
    visita();
  });
})();
