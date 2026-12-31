// Botón «Compartir» de cada herramienta: va donde está su etiqueta <script>.
// Comparte solo la dirección oficial de la página (canonical), nunca lo que la persona haya puesto.
// Cada uso se cuenta con contador.js como evento «compartir-<página>».
(function () {
  'use strict';
  const aqui = document.currentScript;
  const canonical = document.querySelector('link[rel="canonical"]');
  if (!aqui || !canonical) return;
  const url = canonical.href;

  const estilo = document.createElement('style');
  estilo.textContent =
    '.compartir{margin:12px 0;text-align:center;font-size:13px;color:#7a5c4e}' +
    '.compartir button{font:inherit;color:inherit;background:#fffcf8;border:1px solid #c4a898;border-radius:20px;padding:0 18px;min-height:44px;cursor:pointer}' +
    '.compartir p{margin:6px 0 0;line-height:1.5}' +
    '.compartir a{color:inherit;display:inline-block;padding:6px 12px}' +
    '.compartir input{font:inherit;color:inherit;width:100%;max-width:360px;margin-top:6px;padding:8px;border:1px solid #c4a898;border-radius:8px;text-align:center}' +
    '@media print{.compartir{display:none}}';

  const caja = document.createElement('div');
  caja.className = 'compartir';
  caja.innerHTML =
    '<button type="button" aria-label="Compartir esta herramienta"><span aria-hidden="true">🔗 </span>Compartir esta herramienta</button>' +
    '<p role="status"></p>' +
    '<p><a href="/privacidad.html">Privacidad</a></p>';
  const aviso = caja.querySelector('p');

  function contar() {
    const pagina = new URL(url).pathname.replace(/^\/|\.html$/g, '');
    if (window.contarEvento) window.contarEvento('compartir-' + pagina, 'Compartir: ' + document.title);
  }

  // Sin menú de compartir: copiar el enlace; si tampoco se puede, enseñarlo para copiarlo a mano
  async function copiar() {
    try {
      await navigator.clipboard.writeText(url);
      aviso.textContent = 'Enlace copiado. Ya puedes pegarlo en un chat.';
      contar();
    } catch {
      aviso.textContent = 'Copia este enlace:';
      const campo = document.createElement('input');
      campo.readOnly = true;
      campo.value = url;
      campo.setAttribute('aria-label', 'Enlace a esta herramienta');
      aviso.append(campo);
      campo.select();
    }
  }

  caja.querySelector('button').addEventListener('click', async () => {
    aviso.textContent = '';
    if (!navigator.share) return copiar();
    try {
      await navigator.share({ url });
      contar();
    } catch (e) {
      // Cerrar el menú sin compartir (AbortError) o pulsar dos veces no es un fallo
      if (e.name !== 'AbortError' && e.name !== 'InvalidStateError') copiar();
    }
  });

  aqui.before(estilo, caja);
})();
