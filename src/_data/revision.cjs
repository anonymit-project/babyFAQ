// Listas de la página «Cómo verificamos la información» (D59a): salen del inventario, no se escriben a mano.
const { herramientas } = require('../../data/inventario.json');
const salud = herramientas.filter(h => h.nivel_riesgo <= 2);
const citas = salud.flatMap(h => h.fuentes);

module.exports = {
  total: herramientas.length,
  revisadas: salud.filter(h => h.ultima_revision),
  sinRevisar: salud.filter(h => !h.ultima_revision),
  practicas: herramientas.filter(h => h.nivel_riesgo === 3),
  citas: citas.length,
  citasPdf: citas.filter(f => /\.pdf/i.test(f.fuente_url)).length
};
