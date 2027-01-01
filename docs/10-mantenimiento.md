# Mantenimiento sin Claude

La web son páginas fijas en GitHub: funciona sin suscripciones, sin servidor y sin que nadie la toque. Esta guía es lo único que conviene mirar, una vez al año (unos 30 minutos, mejor en enero).

## Lo que puede tumbar la web entera
1. **Dominio `babyfaq.es`** (CDmon): renovación automática activada y tarjeta sin caducar. Si caduca, la web desaparece.
2. **Correos de la web:** entrar en cada uno al menos una vez al año. Google puede borrar las cuentas con 2 años sin uso (https://support.google.com/accounts/answer/12418290), y sin correo no se recuperan GitHub ni el dominio.
3. **Cuenta de GitHub:** entrar una vez al año y comprobar que se conservan los códigos de recuperación.

## Lo que se cuida solo
- **Datos de salud antiguos:** `vigencia.js` pone un aviso arriba de cada herramienta de salud cuando pasan 2 años desde su «Última revisión».
- **Vacunas:** `vacunas` y `revisiones-pediatra` avisan desde el 1 de enero siguiente al año de su calendario y enlazan al oficial.
- **Servicios externos:** si falla GoatCounter, solo se dejan de contar visitas; si falla Google Fonts, la letra es otra; si falla Formspree, solo deja de funcionar el formulario de sugerencias. Las herramientas siguen igual.

No hacer nada es una opción válida: la web sigue en pie y dice de cuándo son sus datos.

## Si quieres actualizar (opcional)
**Ver qué enlaces se han roto.** En GitHub: Actions → «Validar» → «Run workflow». Al terminar, abre `fuentes-y-tests`: cada ✗ es una fuente movida o que ya no dice lo mismo; un «!» no es un fallo. No hay revisión programada a propósito: daría avisos que nadie miraría y GitHub las apaga en repositorios sin actividad.

**Cambiar el calendario de vacunas** (sale hacia diciembre):
1. Abre el [calendario oficial](https://www.sanidad.gob.es/areas/promocionPrevencion/vacunaciones/calendario/home.htm) y compáralo casilla a casilla con «Ver calendario completo» de `vacunas.html`.
2. Cambia las dosis en `VISITS` de `vacunas.html` y de `revisiones-pediatra.html`, y la tabla de `tests/vacunas.spec.mjs`.
3. Cambia el año en los textos de las dos páginas y en `data-calendario` (la etiqueta de `vigencia.js`).
4. Cambia la fecha de «Última revisión» en las dos páginas y en `data/inventario.json`. El aviso se quita solo.

**Cambiar otra página de salud:** solo con la fuente oficial delante (`docs/05-politica-medica.md`). No cambies la fecha de «Última revisión» sin haber comparado los datos: es lo que apaga el aviso.

**Publicar:** haz el cambio en una rama y abre un pull request (una propuesta de cambios). Con los dos checks en verde, fusiónalo: se publica solo en unos minutos. Si «Publicar en GitHub Pages» falla, la web anterior sigue en línea; suele bastar con subir la versión de las acciones (`uses: …@vN`) en `.github/workflows/`.
