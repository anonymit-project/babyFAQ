// Avisa arriba de la página cuando sus datos de salud se quedan antiguos (D113a). Nadie tiene que tocar nada:
// compara la fecha de hoy con la «Última revisión» del pie y, si la etiqueta lleva data-calendario="2027",
// con el año del calendario de vacunas. Al revisar la página y cambiar esas fechas, el aviso se va solo.
(function () {
  'use strict';
  const ANOS = 2; // a partir de cuántos años sin revisar se avisa
  const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const CALENDARIO = 'https://www.sanidad.gob.es/areas/promocionPrevencion/vacunaciones/calendario/home.htm';

  const cabecera = document.querySelector('header');
  // Solo las páginas de salud revisadas: son las que enlazan «Cómo verificamos la información» junto a la fecha
  const pie = [...document.querySelectorAll('.disclaimer')]
    .find(p => p.textContent.includes('Última revisión:') && p.querySelector('a[href="/como-verificamos.html"]'));
  if (!cabecera || !pie) return;

  const hoy = new Date();
  const avisos = [];

  const calendario = Number(document.currentScript.dataset.calendario);
  if (calendario && hoy.getFullYear() > calendario) {
    avisos.push(`<strong>Las vacunas de esta página son las del calendario de ${calendario}</strong> y pueden haber cambiado. ` +
      `Mira el vigente en la <a href="${CALENDARIO}" target="_blank" rel="noopener">web del Ministerio de Sanidad</a> o pregunta en tu centro de salud.`);
  }

  const fecha = pie.textContent.match(/Última revisión:\s*(\d{1,2}) de ([a-z]+) de (\d{4})/);
  if (fecha && hoy >= new Date(Number(fecha[3]) + ANOS, MESES.indexOf(fecha[2]), Number(fecha[1]))) {
    avisos.push(`<strong>Esta página lleva más de ${ANOS} años sin revisarse</strong> (desde el ${fecha[1]} de ${fecha[2]} de ${fecha[3]}) y las recomendaciones pueden haber cambiado. ` +
      'Confirma lo importante con tu pediatra o tu matrona, o en las fuentes del final de la página. En una emergencia, llama al 112.');
  }
  if (!avisos.length) return;

  const caja = document.createElement('div');
  caja.className = 'vigencia';
  caja.setAttribute('role', 'note');
  caja.style.cssText = 'margin:0 0 20px;padding:14px 16px;background:#fdf1dc;border:1px solid #d9a548;border-radius:14px;color:#3d2b1f;font-size:14px;line-height:1.5;text-align:left';
  caja.innerHTML = avisos.map((a, i) => `<p style="margin:${i ? '10px' : 0} 0 0">${i ? '' : '<span aria-hidden="true">🗓️ </span>'}${a}</p>`).join('');
  for (const a of caja.querySelectorAll('a')) a.style.color = 'inherit';
  // El cartel del 112 siempre va primero
  const urgente = cabecera.nextElementSibling;
  (urgente && urgente.matches('.emergency-banner, .alert-card') ? urgente : cabecera).after(caja);
})();
