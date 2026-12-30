# Política de contenido médico — babyFAQ

Documento de reglas obligatorias para cualquier persona o agente que modifique datos o textos de salud.
El sitio es anónimo y sin revisor médico: la fiabilidad se garantiza **por proceso**, no por autoridad.

## Principios

1. **Ningún dato de salud sin fuente oficial.** Cada cifra, umbral, dosis o plazo debe poder rastrearse a un documento de un organismo oficial (AEP, Ministerio de Sanidad, AEMPS, OMS, AAP, SEGO, ESPGHAN, AESAN…).
2. **Cada fuente se registra en `data/inventario.json`, en la ficha de su herramienta.** Cada registro lleva `fuente_url`, `fuente_organismo`, `fecha_consulta` y `cita_literal_breve` (máx. 15 palabras, solo para verificación interna).
3. **El agente no interpreta ni "mejora" la guía oficial.** Si la fuente no dice algo, la herramienta no lo dice.
4. **Ante duda o contradicción entre fuentes, se muestra el rango más conservador y se enlaza a ambas.** Nunca se elige la más cómoda.
5. **Nunca diagnosticar.** Las herramientas orientan; no sustituyen al pediatra. Toda página de salud mantiene el disclaimer al pie.
6. **Transparencia:** cada herramienta muestra "Última revisión: fecha" y enlaza a sus fuentes.

## Niveles de riesgo y qué exige cada uno

| Nivel | Qué es | Quién aprueba el PR | Requisitos |
|---|---|---|---|
| **1** | Un error podría dañar (dosis, fiebre, urgencias, primeros auxilios, alcohol y lactancia, alimentos y sólidos, tomas de leche, contracciones, ruido, temperatura/sueño seguro, silla de coche) | Siempre el autor, con el botón «Publicar» en el hilo tras ver la tabla (D57e); nunca auto-merge | Tabla "dato actual / dato en la fuente / enlace"; tests funcionales con valores esperados; monitor de cambios en fuentes (sin implantar, ver `08`; mientras tanto, `validate:sources`) |
| **2** | Cálculo o guía contra tablas oficiales (percentiles, vacunas, edad corregida, fecha de parto, hitos…) | El autor, con el botón «Publicar» en el hilo tras ver la tabla comparativa (D57e) | Fuente por dato; tests de cálculo |
| **3** | No médicas (tallas, bolsa del hospital, juguetes, porteo, checker) | Claude, cuando pasen todos los validadores (D57e) | Validadores SEO y funcionales en verde |

## Líneas rojas (el PR se rechaza automáticamente)

- Dosis, frecuencias o máximos diarios que no coincidan **exactamente** con la fuente citada.
- Texto que afirme que algo "es seguro", "no pasa nada" o "no hace falta ir al médico" sin respaldo literal de una fuente oficial.
- Umbrales de fiebre, de urgencia o de sueño seguro sin fuente y sin fecha.
- Cualquier cambio en Nivel 1 sin tests funcionales actualizados.
- Fuentes no oficiales (blogs, foros, tiendas) como base de un dato de salud.
- Recomendaciones de producto de afiliados dentro del bloque de resultados de una herramienta de salud.

## Partes interactivas sin fuente (D70a)

No se retiran sin preguntar al autor: se sigue el orden de «Útil de entrada» en `02-estandares-herramienta.md`. No permite inventar cifras: cada excepción se decide y se documenta en esta página, y las líneas rojas siguen valiendo.

## Qué comprueba el humano (sin criterio médico)

La revisión del Nivel 1 y 2 es **administrativa**: abrir el enlace de la fuente y confirmar que el número, la edad o la frase de la tabla coincide con el de la herramienta. Si el agente no puede aportar el enlace y la cita, el PR no se revisa: se devuelve.

## Límites conocidos

- Esto detecta errores de transcripción, de lógica y cambios en las fuentes. **No** valida si una guía oficial es discutible ni si el diseño de una herramienta de decisión (p. ej. urgencias) es adecuado.
- Si en el futuro hay un profesional sanitario dispuesto a revisar, empezar por `dosis-fiebre`, `fiebre`, `cuando-urgencias` y `primeros-auxilios`.
- Excepción documentada (2026-11-08, `tomas-leche`): se permite interpolar entre dos referencias oficiales si está marcado como estimación en pantalla, no se extrapola y hay tests sobre los anclajes. No aplica a otras herramientas sin nueva decisión.
- Excepción documentada (2026-11-10, `calculadora-lactancia`): se admite una fórmula que reproduce todas las celdas de una tabla primaria arbitrada (Koren 2002), demostrado por test, con estimación marcada en pantalla y sin cálculo fuera del rango de la tabla (peso, 12 bebidas, 24 h). Extrapolación solo por proporcionalidad por debajo de la primera columna. No aplica a otras herramientas sin nueva decisión.
- Excepción documentada (2026-11-12, `dosis-fiebre`): se admite calcular dosis intermedias con una fórmula que reproduce las tablas de las fichas técnicas AEMPS (Apiretal y Dalsy), demostrado por test, con estimación marcada en pantalla entre filas, sin cálculo fuera de tabla (paracetamol >32 kg; ibuprofeno <6 meses, <5 kg o >30 kg) y redondeo siempre a la baja (paracetamol) o hacia dentro del rango (ibuprofeno). No aplica a otras herramientas sin nueva decisión.
- Excepción documentada (2026-11-20, `dosis-fiebre`): se admite la Guía de dosificación en pediatría para atención primaria (Servicio Aragonés de Salud, 2012, avalada por ArAPAP y SEUP, alojada en aepap.org) como fuente secundaria, fuera de la lista de esta política, solo para la frase sobre la alternancia de antitérmicos. Las dosis salen de las fichas técnicas de la AEMPS. El PDF se comprueba a mano. No aplica a otras herramientas sin nueva decisión.
- Excepción documentada (2026-11-18, `temperatura-habitacion`): se admiten (1) la AEPap (PSI 2009) y la Lullaby Trust como fuentes secundarias, fuera de la lista de esta política, solo para las referencias de temperatura (22 °C y 16–20 °C, mostradas juntas y con la nota de que la AAP no da cifra), los ejemplos de ropa en tres tramos y la comprobación de calor y frío; y (2) una tabla de togs por temperatura elaborada por babyFAQ, sin fuente médica, siempre rotulada en pantalla como «orientación de babyFAQ, no oficial», con franjas contiguas comprobadas por test y con el aviso de seguir la etiqueta del saco. Contradice la línea roja de fuentes no oficiales. No aplica a otras herramientas sin nueva decisión.
- Excepción documentada (2026-11-20, `primeros-auxilios`; decisión del 2026-11-11): en RCP y atragantamiento, si el ERC 2025 y la AEP discrepan, se aplica el ERC 2025 (la AEP sigue el ERC 2015) y se muestra la cifra de la AEP donde difiere (tercio inferior del esternón, 4–5 cm); quemaduras y traumatismo craneal siguen la AEP. Contradice el principio 4 (rango más conservador). Las citas en PDF se comprueban a mano y las frases sin cita quedan en comprobación (D21b en `09`). No aplica a otras herramientas sin nueva decisión.
- Excepción documentada (2026-12-13, `contracciones`): se admiten (1) la guía «Atención al Parto Normal. Guía dirigida a mujeres embarazadas…» del Ministerio de Sanidad (2010) como fuente principal y (2) el «Documento de Salud de la Embarazada» de la Consejería de Salud y Familias de la Junta de Andalucía (8.ª ed., 2020) como fuente secundaria autonómica, fuera de la lista de organismos de esta política, solo para la lista «Cuándo acudir al hospital» y la referencia de frecuencia de contracciones (cada 5 min durante 1–2 h en primer parto; cada 10 min durante 1–2 h en los demás). Se muestran como texto atribuido, con la nota de que es una fuente de una sola comunidad y de que cada hospital puede dar otra pauta. Desde el 2026-12-30 (D72a) el contador avisa cuando el registro alcanza esa referencia (1 hora como mínimo) y dice que se llame al hospital o a la matrona; nunca dice que se puede esperar, y lo advierte siempre en pantalla. Cómo se mide (media redondeada al minuto, un olvido admitido) es criterio de babyFAQ, dicho en la página y con test. No aplica a otras herramientas sin nueva decisión.
- Excepción documentada (2026-12-27, `ruido-bebe`): se admite el documento «Problemas en la lactancia» de la AEPap (congreso 2020) como fuente secundaria, fuera de la lista de esta política, solo para la ficha «Chasquidos al mamar» (signos de mal agarre), sin cifras y con atribución en pantalla. No aplica a otras herramientas sin nueva decisión.
- Excepción documentada (2026-12-28, `silla-coche`): se admiten como fuentes secundarias la AEPap (Familia y Salud, 2020), solo para el ajuste del arnés, el capazo y la contramarcha hasta los 4 años, y Tráfico del Gobierno Vasco (guía de 2026), solo para el respaldo hasta 135 cm y el Isofix desde 2006. Se admite también estimar la talla por edad con los percentiles 3–97 de la OMS, rotulado como estimación y con test. No aplica a otras herramientas sin nueva decisión.
- Excepción documentada (2026-12-28, `revisiones-pediatra`): se admiten el Programa de Salud Infantil de la AEPap (2009) y las recomendaciones de su grupo PrevInfad (Anales de Pediatría, 2026), fuera de la lista de esta política, solo para las edades de las visitas, lo que se explora y los signos de alerta del desarrollo. Donde difieren, manda PrevInfad por ser más reciente. Las vacunas salen solo del Ministerio de Sanidad. No aplica a otras herramientas sin nueva decisión.
- Excepción documentada (2026-12-28, `peso-embarazo`): se admiten (1) el IOM/NAM (EE. UU., 2009) para los rangos por IMC, el primer trimestre, el ritmo semanal y los riesgos; (2) MedlinePlus (Biblioteca Nacional de Medicina de EE. UU.), solo para los síntomas de preeclampsia; y (3) interpolar en línea recta entre dos datos del IOM (semana 13 y semana 40), rotulado como estimación en pantalla, sin extrapolar y con test. No aplica a otras herramientas sin nueva decisión.
- Excepción documentada (2026-12-29, `masaje-bebe`): se admiten (1) dos revisiones Cochrane, para lo que dicen los estudios; (2) el NHS (Reino Unido) y su servicio infantil de Derbyshire, para aceites, cuándo no dar masaje y estreñimiento; y (3) una ponencia de una enfermera de Osakidetza publicada por el Gobierno Vasco (2004), solo para cómo se hacen los movimientos y las señales del bebé. No aplica a otras herramientas sin nueva decisión.
- Excepción documentada (2026-12-29, `bano-bebe`): se admite el NHS (Reino Unido), para el primer mes sin jabón ni aceites, la frecuencia, la profundidad del agua, cómo lavarlo y sujetarlo, la costra láctea y la rutina de sueño. No aplica a otras herramientas sin nueva decisión.
- Excepción documentada (2026-12-29, `fecha-parto`): se admiten (1) MedlinePlus (Biblioteca Nacional de Medicina de EE. UU.), para los cambios del bebé por semanas y cuándo se notan los movimientos; (2) un artículo de investigadores de los NIH (Human Reproduction, 2013), solo para cuántos partos llegan en la fecha; (3) el NHS (Reino Unido), como referencia del ajuste por la duración del ciclo; y (4) mover la fecha y las semanas según el ciclo, rotulado como estimación en pantalla y con test. No aplica a otras herramientas sin nueva decisión.
- Excepción documentada (2026-12-30, `sueno-bebe`): se admiten (1) Familia y Salud, la web para familias de la AEPap, para las siestas, los despertares, la rutina y cuándo consultar (las horas salen de la OMS); y (2) una guía de ventana de sueño, hora de acostarse y día de ejemplo elaborada por babyFAQ, sin fuente médica, siempre rotulada en pantalla como «orientación de babyFAQ, no oficial», como los togs, con test de que cuadra con las horas de la OMS; la Sleep Foundation se cita solo para comparar. Contradice la línea roja de fuentes no oficiales. No aplica a otras herramientas sin nueva decisión.
- Excepción documentada (2026-12-30, `solidos-agua`, `introduccion-solidos` y `alimentos-edad`): se admiten (1) la AEPap (Familia y Salud, 2018, y Programa de Salud Infantil, 2009), solo para el agua antes y después de los 6 meses, darla en vaso y el número de comidas al día; (2) pasar las onzas de la AAP a ml redondeando a 30 ml por onza; y (3) una resta rotulada «cuenta de babyFAQ» (4 vasos de bebidas menos 2 de leche), con test. No aplica a otras herramientas sin nueva decisión.
- Excepción documentada (2026-12-30, `regresiones-sueno`): se admiten (1) Familia y Salud y el Programa de Salud Infantil de la AEPap (2009), para los despertares, las siestas, los miedos y cómo responder; (2) dos estudios (118 bebés, 1991; 28 bebés, Universidad de Haifa, 2013), solo para cuántos se despiertan y cuánto dura el cambio al gatear, y Raising Children Network (Australia), solo para la palabra «regresión»; y (3) los nombres y edades populares de las regresiones y las ideas para llevarlo mejor, sin fuente médica, siempre rotulados en pantalla como «orientación de babyFAQ, no oficial» y con test; la Sleep Foundation se cita solo para comparar. No aplica a otras herramientas sin nueva decisión.
- Excepción documentada (2026-12-30, `hora-acostarse`): se admiten (1) Familia y Salud, de la AEPap, para las siestas, las señales de sueño, la rutina y cuándo consultar; (2) Raising Children Network (Australia), solo para las señales de sueño del recién nacido y para comparar el tiempo despierto; y (3) la hora de acostarse, la duración de la noche, la ventana de sueño y el horario de siestas elaborados por babyFAQ, sin fuente médica, siempre rotulados en pantalla como «orientación de babyFAQ, no oficial», con test de que coinciden con `sueno-bebe` y cuadran con las horas de la OMS; la Sleep Foundation se cita solo para comparar. No aplica a otras herramientas sin nueva decisión.

## Orden de auditoría inicial (una herramienta a la vez)

1. `calculadora-lactancia` y `tomas-leche` (más impresiones y Nivel 1).
2. `primeros-auxilios`, `dosis-fiebre`, `fiebre`, `cuando-urgencias`.
3. `temperatura-habitacion` (recibe tráfico desde asistentes de IA y es de sueño seguro).
4. Resto de Nivel 1, luego Nivel 2.

Estado (2026-12-30): Nivel 1 completo. De Nivel 2, están auditadas `percentil`, `vacunas`, `revisiones-pediatra`, `peso-embarazo`, `masaje-bebe`, `bano-bebe`, `fecha-parto`, `sueno-bebe`, `regresiones-sueno` y `hora-acostarse`.
