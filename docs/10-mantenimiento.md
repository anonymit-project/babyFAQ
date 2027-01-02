# Mantenimiento sin Claude

La web son páginas fijas en GitHub: funciona sin suscripciones, sin servidor y sin que nadie la toque. Esta guía es lo único que conviene mirar, una vez al año (unos 30 minutos, mejor en enero).

## Lo que puede tumbar la web entera
1. **Dominio `babyfaq.es`** (CDmon): renovación automática activada y tarjeta sin caducar. Si caduca, la web desaparece.
2. **Correos de la web:** entrar en cada uno al menos una vez al año. Google puede borrar las cuentas con 2 años sin uso (https://support.google.com/accounts/answer/12418290), y sin correo no se recuperan GitHub ni el dominio.
3. **Cuenta de GitHub:** entrar una vez al año y comprobar que se conservan los códigos de recuperación.

## Lo que se cuida solo
- **Datos de salud antiguos:** `vigencia.js` pone un aviso arriba de cada herramienta de salud cuando pasan 2 años desde su «Última revisión».
- **Vacunas:** `vacunas` y `revisiones-pediatra` avisan desde el 1 de enero siguiente al año de su calendario y enlazan al oficial.
- **Servicios externos:** si falla GoatCounter, solo se dejan de contar visitas; si falla Formspree, solo deja de funcionar el formulario de sugerencias. Las herramientas siguen igual.

No hacer nada es una opción válida: la web sigue en pie y dice de cuándo son sus datos.

## Si quieres actualizar (opcional)
**Ver qué enlaces se han roto.** En GitHub: Actions → «Validar» → «Run workflow». Al terminar, abre `fuentes-y-tests`: cada ✗ es una fuente movida o que ya no dice lo mismo; un «!» no es un fallo. No hay revisión programada a propósito: daría avisos que nadie miraría y GitHub las apaga en repositorios sin actividad.

**Cambiar el calendario de vacunas** (sale hacia diciembre):
Cada página está en dos ficheros de `src/herramientas/`: el `.njk` lleva los textos visibles y las dosis; el `.json`, el título, la descripción que sale en Google, la fecha de revisión y el año del calendario. Se editan en la web de GitHub (icono del lápiz): no hay que instalar nada, GitHub monta la página solo.
1. Abre el [calendario oficial](https://www.sanidad.gob.es/areas/promocionPrevencion/vacunaciones/calendario/home.htm) y compáralo casilla a casilla con «Ver calendario completo» de https://babyfaq.es/vacunas.html.
2. Cambia las dosis en `VISITS` de `src/herramientas/vacunas.njk` y de `src/herramientas/revisiones-pediatra.njk`, y las tablas de `tests/vacunas.spec.mjs` (`CALENDARIO`) y de `tests/revisiones-pediatra.spec.mjs` (`VISITAS`). Revisa también los textos que nombran edades o dosis.
3. Cambia el año: busca el antiguo (p. ej. `2027`) en los dos `.njk` y en los dos `.json` y pon el nuevo en todos los sitios que hablen del calendario, incluido `"calendario"` de los `.json`, que es lo que apaga el aviso. En las fuentes de `vacunas.njk`, cambia también la fecha de aprobación.
4. Cambia la fecha de revisión (`"ultimaRevision"` en los dos `.json`) y pon la misma en `"ultima_revision"` de las dos herramientas en `data/inventario.json`. Se escribe año-mes-día: `2027-12-28`.
5. Solo la primera vez: en `.github/workflows/validate.yml`, borra los dos pasos «Equivalencia con el HTML original» de `vacunas` y de `revisiones-pediatra` (dos líneas cada uno: `- name:` y `run:`). Comparan la página con la de 2027 y, al cambiarla, darían error.

**Cambiar otra página de salud:** solo con la fuente oficial delante (`docs/05-politica-medica.md`). No cambies la fecha de «Última revisión» sin haber comparado los datos: es lo que apaga el aviso. Todas las herramientas están en `src/herramientas/`: se editan ahí y hay que borrar también su paso «Equivalencia con el HTML original», si lo tienen, como en el punto 5. Algunas comparten datos y se cambian a la vez (un test compara al menos parte y falla si dejan de cuadrar):
- Señales de alarma del bebé (fiebre, vómitos, pañales, peso): `crisis-lactancia`, `reflujo-bebe`, `ruido-bebe`, `colicos-bebe`, `llanto-bebe`, `cuando-urgencias` y `tomas-leche`.
- Fiebre y golpes: `fiebre`, `cuando-urgencias` y `primeros-auxilios`.
- Comida: `introduccion-solidos`, `alimentos-edad` y `solidos-agua`; los pescados con mercurio, también en `alimentacion-embarazo`.
- Sueño: `sueno-bebe` y `hora-acostarse`.
- Embarazo (trimestres): `fecha-parto`, `tamano-bebe` y `semanas-a-meses`.
- Dientes: `denticion` y `denticion-alivio`.
- Tablas de la OMS de `percentil`: las usan también `cuna-a-cama` y `silla-coche`.

**Publicar:** haz el cambio en una rama y abre un pull request (una propuesta de cambios). Con los dos checks en verde, fusiónalo: se publica solo en unos minutos. Si «Publicar en GitHub Pages» falla, la web anterior sigue en línea; suele bastar con subir la versión de las acciones (`uses: …@vN`) en `.github/workflows/`.
