# LeeContigo como producto de lectura familiar y escolar

Para el alcance efectivamente entregado, la matriz de los trece recorridos y las limitaciones operativas vigentes, consulta el [informe de cierre de Beta 1.0](cierre-beta-1.0.md).

**Decisión del titular, 3 de diciembre de 2026.** Ofrecer una beta pública de lectura y licencias gratuitas de piloto para familias y colegios. Los precios y el pago se muestran para evaluar la propuesta comercial. El botón de pago está deshabilitado y el servidor rechaza pedidos monetarios nuevos. El catálogo se abre desde Internet. Vercel enlaza con las cuentas y el aula del servidor del operador mediante un nodo Tailscale exclusivo de LeeContigo. El contacto de soporte es administracion@novvinapp.com. Para medir aprendizaje y uso hay un plan semanal por lector y un registro de cohortes. Confirmar pagos y renovaciones de clientes exigirá una futura autorización comercial.

### Alcance disponible tras el piloto inicial

En preproducción el titular puede asignar el mismo material autorizado a otros lectores de su espacio. Las actividades admiten texto escrito, fragmentos TXT y extracción local de una página PDF con texto seleccionable. El adulto revisa el fragmento y puede retirarlo. El plan semanal combina el resultado de las preguntas con una observación explícita del acompañante. Las imágenes escaneadas, el alojamiento de libros completos, el OCR y la valoración automática de voz siguen como propuestas de inversión. Los criterios de las fases siguientes sobre pagos describen el escenario futuro que se deberá aprobar. [Operar licencias de piloto](operacion-licencias.md) · [Validar uso y costes reales](validacion-comercial.md)

## Auditoría de partida

La revisión tomó como base `f8e4385` y siguió el recorrido desde las páginas de Next hasta las sesiones, los ficheros locales, los proveedores y la base SQLite.

| En la versión de partida | Evidencia | Consecuencia y decisión |
| --- | --- | --- |
| Existían catálogo, dos niveles editoriales, narración, preguntas y pistas | `app/biblioteca`, `components/reader.tsx`, `components/practice.tsx` y pruebas del lector | Conservar la lectura abierta. Aprovechar la biblioteca para demostrar valor antes de contratar. |
| Existía una guía para adultos y marcadores de dispositivo | `app/acompanar`, `lib/reading-place.ts`, `lib/progreso.ts` | Un navegador compartido mezcla la actividad local. Añadir perfiles con su propio acceso para las tareas asignadas, sin atribuir XP del navegador a un niño. |
| Se podía invitar, recuperar y revocar una cuenta adulta | `lib/adult-session.ts`, `servidor-cuentas/store.mjs` y `tests/identity-service.test.ts` | Reutilizar la identidad de LeeContigo. Incorporar membresía por espacio, titularidad, docentes y acompañantes. |
| La página institucional emitía una propuesta imprimible por cuatro semanas | `app/colegios/proposal.tsx`; no existían pedidos ni plazas persistentes | Conservar ese servicio acompañado y añadir licencias mensuales separadas. Guardar el precio de cada pedido, verificar el cobro y calcular vencimiento. |
| La creación con IA dependía de proveedores, revisión y cuotas por instancia | `app/api`, `lib/creation-limits.ts`, `lib/story-safety-review.ts` | El material asignado debe funcionar con texto y preguntas revisados por el adulto, incluso sin presupuesto de IA. Medir el coste antes de incluir créditos pagados. |
| Había una instalación privada en un único servidor; la web histórica tenía bloqueo de alojamiento | [Auditoría previa](auditoria-beta.md) y [operación de cuentas](cuentas-beta.md) | Mantener el piloto acotado. Separar el despliegue privado de cualquier anuncio de disponibilidad pública. |
| No había métricas pedagógicas longitudinales, compras verificadas ni renovación observada | [Investigación anterior](mercado-beta.md) | La elección del precio es una hipótesis. Registrar familias activas y facturas reales, abandonos y razones. Usar actividades equivalentes para medir aprendizaje. |

## Qué recibe cada persona

| Persona y entrada | Tarea que justifica su acceso | Indicador de valor | Mejora posterior |
| --- | --- | --- | --- |
| Estudiante, `/aprender` | Entrar con código de lector, abrir su tarea, leer y responder. Un segundo intento con pista da espacio para volver al texto. | Segunda lectura voluntaria y evidencia que puede explicar fuera de la pantalla. | Desbloquear formatos por dominio demostrado con revisión adulta. |
| Padre, madre o tutor, `/aula` | Crear perfil con alias, ajustar el nivel, asignar un texto y ver actividades terminadas. Llevar la pregunta a una conversación familiar. | Familias con dos prácticas en semanas distintas y capacidad de describir la siguiente necesidad del lector. | Validar con cada familia si el plan semanal y sus observaciones ayudan a elegir la siguiente práctica. |
| Docente, `/aula` | Preparar un cuaderno con una pregunta y una pista, asignarlo al curso o al lector y comprobar quién necesita otra explicación. | Minutos reales de preparación y reutilización, lectores que completan una actividad asignada, revisión de dificultades. | Banco de rúbricas, evaluación inicial y seguimiento de cohortes. |
| Dirección, `/panel` | Simular el coste por bloques, solicitar plazas gratuitas, revisar vigencia, invitar docentes y retirar permisos. Abrir el aula para organizar perfiles y materiales. | Plazas utilizadas, docentes activos y aulas que renuevan al terminar el periodo. | Importación de matrículas, sedes, facturas descargables y comparación agregada entre periodos. |
| Operador | Gestionar altas, conceder plazas gratuitas y consultar registros históricos con herramientas privadas. Atender incidencias y revisar vencimientos. | Tiempo hasta activación, discrepancias y repetición de incidencias por institución. | Consola con roles de soporte/finanzas/contenidos, catálogo versionado, agregados y registro de acciones administrativas. |

## Progresión educativa

La edad orienta la elección inicial. El adulto observa qué hace el lector con un pasaje breve, elige el nivel de trabajo y puede corregirlo. Un niño de once años que necesita practicar sonidos puede hacerlo con un tema de su interés. Una respuesta de opción múltiple no acredita fluidez, dominio global ni un diagnóstico.

| Referencia orientativa | Evidencia que el adulto puede recoger | Próximo paso y material que lo permite |
| --- | --- | --- |
| 6–7, inicio | Relaciona una letra con su sonido, une sílabas y encuentra una palabra en dos frases. | Lectura compartida de frases cortas. Señalar la palabra, pronunciarla, reconstruirla y volver a leer la frase. Registrar qué apoyo necesitó. |
| 8–9, fluidez y sentido | Conserva el sentido al releer, explica una palabra por contexto y señala una pista literal. | Pasaje breve con vocabulario contextual, pregunta sobre un detalle y nueva explicación con sus palabras. |
| 10–12, interpretación | Contrasta dos afirmaciones, distingue hecho de opinión e infiere una intención a partir de evidencia. | Cuaderno con dos perspectivas, elección de la afirmación mejor sustentada y conversación para justificar y refutar otra opción. |

Para evaluar avance, un docente selecciona dos textos distintos de dificultad comparable y usa una rúbrica breve de localización, inferencia y justificación. Registra por habilidad si hubo ayuda y si el lector señaló evidencia. Separa primer intento, segundo intento con pista y explicación oral. Calibra dos docentes sobre una muestra antes de comparar grupos. Los estudios en inglés orientan el diseño de estas actividades. La graduación y el vocabulario de textos en español requieren validación local. [IES, habilidades iniciales](https://ies.ed.gov/ncee/wwc/PracticeGuide/21) · [IES, intervenciones lectoras para grados 4–9](https://ies.ed.gov/ncee/wwc/PracticeGuide/29)

## Cartera de funcionalidades e inversión

Estimaciones internas para decidir qué experimentar. Un día de equipo se presupuesta a S/400 como hipótesis de trabajo. Los importes son incrementales si se contratara el trabajo descrito, excluyen impuestos, contenidos licenciados y proveedores. Complejidad baja/mediana/alta según dependencias. No se suman filas solapadas al presupuesto de fase.

| Funcionalidad y prioridad | Problema, usuario y funcionamiento | Beneficio educativo y comercial observable | Dependencia, complejidad, esfuerzo y coste estimados |
| --- | --- | --- | --- |
| P0. Perfil y nivel ajustable | En el mismo equipo dos lectores necesitan materiales distintos. El adulto asigna un alias, un nivel y un grupo. | Pasaje accesible por lector y continuidad entre sesiones. Medir perfiles con segunda semana de uso. | Identidad y licencia, mediana, 3–5 días, S/1.200–2.000. |
| P0. Cuaderno con comprensión | El docente ya prepara textos y necesita repartirlos. Carga texto autorizado, pregunta, opciones y pista. | La consigna coincide con el curso. Medir minutos de preparación y porcentaje que reutiliza una lectura. | Aislamiento, derechos y control de longitud, mediana, 4–7 días, S/1.600–2.800. |
| P0. Seguimiento por actividad | Una respuesta final oculta la ayuda recibida. Guardar intentos y cierre, mostrar al adulto el resultado. | El adulto puede escoger refuerzo. Medir siguiente actividad asignada y revisiones semanales. | Datos por perfil y rúbrica local, mediana, 3–5 días, S/1.200–2.000. |
| P0. Plazas y encargados | El comprador necesita incorporar o quitar lectores y delegar trabajo. Pedido, conciliación, invitación y revocación. | Da continuidad al trabajo escolar y permite facturar por capacidad. Medir activación y plazas utilizadas. | Libro de pedidos, permisos y canal de entrega, alta, 6–10 días, S/2.400–4.000. |
| P1. Informe por habilidades y objetivos familiares | Un resumen de tareas no indica qué practicar. Agregar rúbricas, tendencia y una actividad breve para casa revisada por docente. | Acción comprensible para padres y señal de renovación. Entrevistar a quien usa el informe. | Muestras equivalentes, revisión profesional, mediana, 5–8 días, S/2.000–3.200. |
| P1. Diagnóstico inicial acompañado y glosario | Un nivel inicial mal elegido frustra. Lectura breve observada más definiciones infantiles revisadas en contexto. | Ajustar el punto de partida, medir cambios de nivel aceptados por el docente. | Autoría local y prueba de lectura, mediana, 6–10 días, S/2.400–4.000. |
| P1. Renovación por pasarela y comprobante | Cada conciliación manual consume tiempo. Si se autoriza vender en el futuro, checkout alojado, cobros verificados, baja, avisos al adulto y comprobante fiscal. | Continuidad de aprendizaje y menos horas de soporte por alta. | Comercio habilitado, fiscalidad, proveedor y firma de eventos, alta, 8–14 días, S/3.200–5.600 más comisión. |
| P2. PDF, libros y editorial | Transcribir material largo consume tiempo. Almacenar por espacio, revisar derechos y accesibilidad, extraer solo contenido autorizado. | Más textos del currículo y posible licencia editorial. Medir coste por lector de material realmente usado. | Contrato territorial, almacenamiento privado, revisión de archivos y retirada, alta, 10–18 días, S/4.000–7.200 más derechos. |
| P2. IA para adaptación y preguntas | Un texto puede exceder el nivel. Borrador a partir de material autorizado, revisión adulta obligatoria y prueba de fidelidad. | Ahorro docente medible y posible ampliación de plan. | Derechos de adaptación, contrato de datos, límite de coste distribuido y evaluación, alta, 10–16 días, S/4.000–6.400 más consumo. |
| P3. Fluidez oral y pronunciación | Algunas dificultades no aparecen en las respuestas. Comenzar con rúbrica de lectura presencial. Evaluar audio opcional solo con evidencia de utilidad. | Detección pedagógica más temprana, contrastada por especialista. | Consentimiento específico, sesgo por acento, evaluación de alternativas locales, alta, exploración 5–10 días, S/2.000–4.000. |
| P3. Redes, licencias docentes y multisede | Dirección necesita coordinar varios grupos y contratos. Probar primero administración delegada y agregados por sede. | Ahorra horas administrativas y amplía contrato cuando existe uso sostenido. | Demanda firmada y separación por sede, alta, 8–15 días, S/3.200–6.000. |

La narración del dispositivo, la biblioteca y los juegos de comprensión ya permiten enseñar el producto. Reservar certificados para hitos pedagógicos revisados. Aplazar rankings, rachas de pago y recompensas por conectarse. El precio aparece en recorridos de adultos.

## Arquitectura y operación

Next sirve catálogo, páginas de adultos y lector escolar. Guarda la credencial de sesión en una cookie HTTP-only. Las operaciones privadas se envían desde Next al servicio de LeeContigo, con credencial de servicio y una sesión de usuario o lector. La base privada relaciona espacios, miembros, pedidos, perfiles, materiales y asignaciones. La posesión de un identificador de espacio o de pedido debe ser insuficiente para acceder. Las invitaciones de pertenencia y el alta de la identidad resuelven permisos distintos.

Para la beta, SQLite en almacenamiento persistente de un único escritor reduce gasto fijo y carga operativa. Medir latencia de lectura/escritura, tamaño de base y copias, espera por escritura, tasa de errores y horas de interrupción. Umbrales propuestos de revisión: p95 de escritura por encima de 500 ms sostenidos en tres sesiones de aula o copia/restauración que exceda la ventana acordada. Probar concurrencia real antes de incorporar un colegio grande. En ese punto, migrar con copia de ensayo, conteos por espacio, verificación de relaciones y plan de vuelta a una base gestionada con transacciones. Llevar archivos futuros a almacenamiento privado con autorizaciones de corta duración.

Antes de abrir el piloto con menores, probar restauración en una ruta aislada, revocar sesiones y credenciales temporales restauradas, aplicar bajas posteriores a la copia y verificar un espacio con datos ficticios. Propuesta inicial de servicio para acordar con el primer centro: copia diaria cifrada, pérdida máxima tolerada de 24 horas y recuperación en cuatro horas. Estos objetivos requieren un simulacro cronometrado. Registrar incidencias con identificadores opacos. Medir facturas y utilización por cliente sin enviar alias a analítica comercial. [Servicio existente](cuentas-beta.md) · [Privacidad, derechos y requisitos por país](privacidad-empresarial.md)

## Hoja de ruta con condiciones de avance

| Fase | Objetivo, trabajo y dependencias | Complejidad y presupuesto orientativo | Beneficio y riesgo | Criterio de cierre propuesto |
| --- | --- | --- | --- | --- |
| 1 · Producto comercial mínimo | Conceder licencias gratuitas por CLI y probar paneles y tareas con material autorizado. Antes de cobrar a terceros, resolver entidad vendedora, contacto, fiscalidad, URL HTTPS, correo y autorización de datos. | Mediana/alta, 15–25 días, S/6.000–10.000. | Primer ingreso trazable. La atención manual puede consumir todo el margen familiar. | Prueba completa sin datos reales, restauración, primer pago externo conciliado y primera tarea completada por cliente autorizado. |
| 2 · Consolidación | Añadir checkout recurrente, cancelación, comprobantes, reembolsos, exportación por lector y consolas operativas. Depende de empresa, proveedor, controles y uso repetido. | Alta, 25–40 días, S/10.000–16.000 más servicios. | Reduce soporte y mejora renovación. Riesgo de cobrar dos veces o mostrar informes equívocos. | Reintento de evento sin cobro doble, devolución conciliada, baja verificada y segunda factura aceptada. |
| 3 · Diferenciación | Probar diagnóstico, adaptación y resúmenes con educadores. Extender libros/PDF cuando se obtengan derechos. | Alta, 30–50 días, S/12.000–20.000 más autoría y licencias. | Mejora adecuación y ahorro docente. Riesgos de pérdida de fidelidad, sesgo y coste variable. | Docente aprueba muestra local, se mide beneficio frente a material manual y el coste por actividad cabe en el margen. |
| 4 · Expansión | Repetir el piloto en un segundo país con aliado local, precio en moneda local, revisión normativa y soporte. Añadir sede/SSO si los contratos lo exigen. | Alta, 20–45 días por país, S/8.000–18.000 más comercialización. | Mayor distribución. Riesgo de localización y ciclos de compra largos. | Un socio operativo, contratos locales y renovaciones observadas con margen positivo antes de abrir el siguiente país. |

## Riesgos, oportunidades y responsables

| Señal que vigilar | Quién responde y cómo | Oportunidad o decisión |
| --- | --- | --- |
| El colegio pide muchas plazas pero pocos docentes asignan una segunda lectura | Producto observa activación por aula y entrevista al docente que dejó de usarla. | Financiar inducción solo si reduce el coste de activación y mejora renovación. |
| Los niños aciertan por repetición o un adulto contesta por ellos | Dirección pedagógica contrasta resultados del primer intento y explicación oral con un pasaje nuevo. | Usar informes como guía de intervención y revisar distractores antes de afirmar impacto. |
| Sube el coste de IA, soporte o adquisición | Finanzas mide contribución por segmento y coste por renovación. | Mantener catálogo y material propio disponibles, acotar créditos y detener canales con retorno insuficiente. |
| Una invitación llega a la persona equivocada o un docente cambia de centro | Titular revoca invitación o membresía, revisa grupos y registra incidencia. | Introducir revisión periódica de accesos y delegación acotada antes de multisede. |
| Hay libros sin autorización, contenido impropio o petición de baja | Responsable de derechos/privacidad recibe la solicitud, limita el acceso y documenta retirada. | Obtener acuerdo editorial o sustituir obras por textos propios. |
| Una transferencia aparece dos veces o el pago se devuelve | Finanzas coteja referencia, moneda, importe y estado; conserva rastro de ajuste. | Automatizar conciliación y reembolsos cuando el coste y volumen lo justifiquen. |
| Una caída de red deja sin clase a un grupo | Operación ensaya continuidad con actividad ya preparada fuera de línea y restaura el servicio. | Evaluar paquetes de bajo consumo tras medir conectividad en colegios reales. |

## Índice de los entregables

| Entregable solicitado | Ubicación |
| --- | --- |
| 1 y 2. Diagnóstico ejecutivo y auditoría | Decisión y auditoría de partida de este documento; [auditoría de la beta inicial](auditoria-beta.md). |
| 3 a 6. Mercado, oportunidades, modelo, planes y precios | [Estudio empresarial](negocio-empresarial.md) y [reglas de operación de licencias](operacion-licencias.md). |
| 7 a 10. Paneles, catálogo educativo, personalización y arquitectura | Perfiles, progresión, cartera de inversión y arquitectura de este documento. Los informes CSV de aula y de lector respetan el alcance del adulto que los descarga. |
| 11. Seguridad y cumplimiento | [Protección infantil por mercado](privacidad-empresarial.md). |
| 12 y 13. Finanzas y crecimiento | [Calculadora de escenarios](modelo-empresarial.html) y [estrategia de mercado](negocio-empresarial.md). |
| 14 y 15. Hoja de ruta y matriz de riesgos y oportunidades | Fases y responsables de este documento. |

Registrar fecha, denominador y fuente de cada métrica observada antes de usarla en una propuesta a un colegio.
