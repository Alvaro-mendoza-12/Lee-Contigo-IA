# Cerrar el piloto con cobros y costos observados

El titular puede abrir el [registro de cohortes](registro-cohortes.html) en su navegador y conservar junto a él [su archivo de cálculo](metricas-cohortes.js). Funciona sin conexión y permite guardar el resultado en un CSV local. La distribución empieza con **cero ofertas, ventas y renovaciones registradas**. El primer pago debe respaldarse con una operación conciliada en el sistema que utiliza el vendedor.

**Etapa actual.** El titular ha confirmado que la demostración es gratuita, sin comercio contratado ni cobros habilitados. El único contacto autorizado de soporte es `administracion@novvinapp.com`. El registro abre en **Demo y cortesías gratuitas**. Permite medir demos a adultos, cuentas adultas gratuitas, sesiones de lectura agregadas y costo de ofrecerlas. Cada fila de demo excluye altas pagadas, renovaciones, ingresos y costos de servicio pagado. La opción comercial sirve para cierres futuros respaldados por abonos, cuando el titular autorice vender.

## Revisión de precios para Perú, 4 de diciembre de 2026

**Decisión para la beta.** Mantener **S/ 19,90 por mes o S/ 199 por año para Familia** y **S/ 120 por mes por bloque de 25 plazas para Colegio**. Familia incluye hasta tres lectores. El anual cuesta S/ 39,80 menos que doce mensualidades, un 16,7 %. Con 25 lectores activos, Colegio equivale a S/ 4,80 por lector al mes. Con 26 sube a S/ 240 por dos bloques y a S/ 9,23 por lector. Conservar el número de plazas efectivamente ocupadas al evaluar la propuesta. [Catálogo único en PEN](../servidor-cuentas/offers.json) · [Planes públicos](https://lee-contigo-ia-tau.vercel.app/planes)

| Referencia | Precio o evidencia publicada | Qué comprobar con adultos |
| --- | --- | --- |
| Macro, Perú | S/ 24,90 por mes o S/ 199 al año para una biblioteca digital personal. El catálogo de la suscripción excluye los textos escolares. | Si el seguimiento de tres lectores y la siguiente práctica justifican una suscripción familiar del mismo importe anual. [Editorial Macro](https://editorialmacro.com/personal/) |
| Smile and Learn y BNP, Perú | La ficha peruana de Apple lista Premium a S/ 21,90. La periodicidad de esa compra queda sin especificar en la ficha. La BNP ofrece préstamo digital gratuito. | Si el hogar prefiere contenidos de varias materias, préstamo de libros o una rutina específica de comprensión. [App Store Perú](https://apps.apple.com/pe/app/smile-and-learn/id1062523369) · [Biblioteca Nacional del Perú](https://www.bnp.gob.pe/preguntas-frecuentes/) |
| BeeReaders, Perú, y Fiction Express, Latinoamérica | Un colegio de Ica documenta BeeReaders en su oferta de 2026. La guía peruana del proveedor exige elegir colegio al tramitar la licencia. Fiction Express publica cuestionarios, seguimiento y una prueba. En estas páginas falta un precio institucional público comparable. | Pedir al decisor el presupuesto que realmente usa, el número de lectores y su cotización vigente. [Colegio de La Cruz, p. 20](https://www.colegiodelacruzica.edu.pe/wp-content/uploads/2025/12/BOLETIN-INFORMATIVO-DISPOSICIONES-GENERALES-PARA-EL-ANO-2026-CEP-DE-LA-CRUZ.pdf#page=20) · [Beeverso](https://soporte.beeverso.org/preguntasfrecuentes/como-comprar-la-licencia-en-efectivo) · [Fiction Express](https://lat.fictionexpress.com/) |

### Margen y recuperación de la captación

Los escenarios usan importes finales, impuesto total de 18 % si corresponde, costes de servicio del [modelo moderado](negocio-empresarial.md#modelo-financiero-empresarial), comisión familiar de referencia de 3,44 % más S/ 0,74 por pago y transferencia escolar sin comisión como supuesto. Los resultados usan el neto de impuestos. El costo variable familiar antes de comisión es S/ 3,16 por mes. El escolar es S/ 36 por bloque, incluidos 45 minutos de soporte a S/ 24 por hora. La captación supuesta es S/ 32 por hogar y S/ 180 por colegio. Todas estas cifras son hipótesis para contrastar con facturas, ventas y renovaciones. [Culqi](https://ayuda.culqi.com/portal/es/kb/articles/cual-es-la-comision-de-culqionline) · [SUNAT](https://orientacion.sunat.gob.pe/3053-concepto-tasa-y-operaciones-gravadas-igv-empresas)

| Oferta de referencia | Neto mensual | Costo directo mensual | Margen bruto | Meses para recuperar captación |
| --- | ---: | ---: | ---: | ---: |
| Familia mensual, S/ 19,90 | S/ 16,86 | S/ 4,58 | S/ 12,28 · 72,8 % | 2,61 |
| Familia anual, S/ 199, devengado por mes | S/ 14,05 | S/ 3,79 | S/ 10,26 · 73,0 % | 3,12 |
| Colegio, un bloque de S/ 120 | S/ 101,69 | S/ 36,00 | S/ 65,69 · 64,6 % | 2,74 |
| Colegio, mismo precio con 60 minutos de soporte | S/ 101,69 | S/ 42,00 | S/ 59,69 · 58,7 % | 3,02 |

**Decisiones de ensayo.** Para el plan anual, medir captación por canal. Con estos costos, el CAC máximo para recuperar la inversión en tres meses es **S/ 30,78**. El adelanto de caja financia doce meses de servicio. El precio escolar conserva el objetivo de margen bruto de 60 % si el costo directo permanece por debajo de **S/ 40,68 por bloque**. Preguntar aparte a centros de 26 a 35 alumnos por el salto a dos bloques. Contrastar ocupación, minutos de implantación y valor del informe antes de ofrecer descuentos.

Una eventual comparación controlada puede mostrar **S/ 17,90** a hogares y **S/ 110 por bloque** a colegios, con las mismas prestaciones y canal. Para igualar el margen bruto inicial por oferta antes de fijos, los precios menores necesitarían una tasa de compra respectivamente **15,3 %** y **14,8 %** mayor, si el uso, el costo por oferta y la renovación permanecen iguales. Los importes alternativos quedan como hipótesis de investigación. El rendimiento del negocio sigue dependiendo de costos fijos, retención y volumen.

En [Planes](https://lee-contigo-ia-tau.vercel.app/planes), **Opinar sobre los precios** abre un borrador voluntario al buzón adulto con la oferta mostrada. Registrar la opinión por modalidad y contar respuestas favorables, negativas e indecisas. Los clics y las opiniones forman evidencia de interés declarado. El cierre comercial requiere ofertas a decisores identificados, pagos conciliados y renovaciones, según el procedimiento de cohortes.

## Qué validar mientras el pago está deshabilitado

Para organizar pruebas con acompañantes, estudiantes bajo autorización, docentes, dirección y administración institucional, utiliza el protocolo por perfil y la hoja de observación. [Investigación con cinco perfiles](investigacion-cinco-perfiles.md)

Dedica quince minutos a cada adulto durante el piloto peruano. Empieza con familias que hayan intentado acompañar una lectura esta semana y con docentes que hayan preparado una actividad. Para estudiar la compra escolar, entrevista también a la persona que decide el presupuesto. Incluye adultos que abandonaron la prueba. Registra el segmento, el canal y el número de personas a quienes se ofreció participar. Cuatro conversaciones concertadas de veinte invitaciones representan cuatro testimonios.

| Momento | Pregunta o tarea | Evidencia que se registra |
| --- | --- | --- |
| Antes de enseñar la web | «Cuéntame la última vez que te costó elegir qué leer o qué practicar después. ¿Qué hiciste?». Al docente, «¿Cómo preparaste la última actividad y cómo decidiste a quién ayudar?». | Alternativa que utilizó, minutos aproximados y gasto reciente si lo recuerda. Anotar «desconocido» cuando corresponda. |
| Durante la muestra | Pedir que el adulto elija una lectura ficticia, pruebe una respuesta y diga qué practicaría después. Para un docente, observar también cómo asigna un fragmento a su grupo de prueba. | Tarea terminada por sí solo, con ayuda o abandonada. Anotar el punto de dificultad y los minutos. Evitar nombres de niños y documentos escolares. |
| Tras mostrar el precio | «Si el próximo mes estuviera disponible a este precio, ¿qué alternativa elegirías y por qué?». En colegios, «¿Quién podría aprobarlo, de qué presupuesto saldría y cuándo lo revisaría?». | Plan y precio mostrados, opción elegida, objeción principal y si realmente decide el presupuesto. Contar también las respuestas negativas y las indecisas. |
| Una semana después, con permiso del adulto | «¿Volviste a usar la actividad? Cuéntame qué pasó la última vez». Si pidió una segunda demostración o una reunión con dirección, comprobar si ocurrió. | Repeticiones efectivas y reuniones realizadas, con sus denominadores. Mantener separados los compromisos verbales y los comportamientos observados. |

Ejemplo de ficha vacía para cada cohorte, que puede imprimir el operador:

| Plan y precio mostrados | Invitaciones | Entrevistas hechas | Decisores entrevistados | Eligieron el plan | Prefirieron otra opción | Indecisos | Repitieron a los 7 días / adultos con seguimiento |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| Familia mensual, S/ 19,90 | | | | | | | |
| Familia anual, S/ 199 | | | | | | | |
| Colegio, S/ 120 al mes por bloque de 25 plazas | | | | | | | |

Cuenta una elección por adulto entre los planes que se le mostraron. Para una comparación de precios, registra también el tamaño de cada grupo y mantén iguales la demostración, el periodo y el canal. Si se valora la lectura pero pocos adultos pueden decidir la práctica siguiente sin ayuda, revisa el informe y repite la tarea con otro grupo. Si las familias repiten pero prefieren su alternativa gratuita, contrasta el beneficio que obtienen y el coste de servirlas antes de invertir en captación. Una intención declarada vale como respuesta de entrevista. Solo un pago conciliado puede alimentar los ingresos del modelo. [Muestra lectora](https://lee-contigo-ia-tau.vercel.app/muestra) · [Precios demostrativos](https://lee-contigo-ia-tau.vercel.app/planes)

## Primeras dos cohortes comerciales, tras autorizar ventas

1. Escoger una provincia peruana y un canal de contacto adulto. Proponer para cada cohorte familiar 20 primeras ofertas con objetivo de diez pagadores. En colegios, 20 centros, seis reuniones y dos centros pagadores. Repetir en otro mes. El pagador es un único hogar o comprador institucional, incluso si una institución tiene varios grupos. Los objetivos de captación propuestos son S/ 320 por cohorte familiar y S/ 360 por cohorte escolar. Registrar el gasto realmente incurrido, aunque cierre por encima del objetivo o no dé ninguna venta.
2. En el equipo del titular, abrir el registro y anotar la cohorte de primera oferta, plan, canal y mes. Se puede guardar un borrador con campos pendientes. Introducir las cifras agregadas sin nombres, correos, DNI, referencias del banco, respuestas de lectura ni identificadores de menores. El registro comercial privado del titular permite deduplicar compradores antes de volcar el agregado. El archivo se distribuye vacío.
3. Semanalmente, comparar las primeras ofertas emitidas, primeras ventas conciliadas y fechas de vencimiento del grupo. Al terminar cada mes, conciliar abonos y devoluciones, calcular devengo neto, asignar costos por facturas y horas y pasar la fila a **Cerrado y contrastado**. Completar también los meses intermedios de la cohorte, incluido un mes sin actividad. Usar el dato cero cuando haya sido comprobado. Si faltan facturas o una devolución sigue abierta, conservar el borrador o corregir el cierre cuando llegue la evidencia.
4. Descargar el registro tras los cambios. Al reabrir, cargar el CSV y confirmar su importación. Se validan las filas juntas antes de actualizar las claves coincidentes. El archivo descargado debe guardarse fuera del repositorio y de carpetas compartidas públicamente. El navegador no envía al servidor los datos introducidos. Mantener los archivos de períodos cerrados como respaldos fechados en el almacenamiento privado elegido por el titular.

## Qué se mide y cómo se decide

| Medida | Numerador y denominador | Evidencia del titular |
| --- | --- | --- |
| Conversión de cohorte | Altas pagadas acumuladas / compradores únicos que recibieron primera oferta. El mes de pago puede ser posterior al de oferta. | Oferta registrada y primer abono liquidado. Una renovación o ampliación escolar conserva la cuenta original. |
| Renovación | Pagos de renovación atribuibles a los vencimientos del mes / cuentas elegibles en ese mes. Las decisiones abiertas producen datos provisionales. | Vencimiento contractual y abono conciliado. Un anual se observa en su aniversario. Corregir atrasos en la fila de vencimiento aunque el abono de caja aparezca después. |
| CAC | Gastos atribuibles de captación, incluidas horas comerciales de ofertas fallidas / primeros compradores pagadores. | Gastos reales, horas de reuniones a tarifa de costo y facturas del canal. Separar del soporte después del alta. |
| Margen bruto observado | Ingreso devengado neto de impuestos y devoluciones menos comisiones, tecnología variable, derechos y soporte. La proporción divide ese margen por ingreso devengado neto positivo. | Comprobantes, facturas, consumo del servidor e intervenciones de soporte valorizadas. Separar mantenimiento y personal fijo para el resultado operativo. |
| Cuentas-mes y recuperación simple | Cuentas-mes = suma de fracciones de servicio de cada cuenta durante cada mes. Recuperación simple = CAC / (margen bruto observado / cuentas-mes). | Una escuela con tres bloques sigue siendo una cuenta. Registrar el costo y el ingreso de sus tres bloques. Como control adicional, el informe compara el margen acumulado de una selección con la captación acumulada. |
| Caja | Suma de abonos liquidados brutos y devoluciones de caja, identificados por separado. El mes se determina en Lima. | Extracto bancario o del proveedor. Anticipos anuales, tasas y plazos de disponibilidad pueden separar caja e ingreso. |

La herramienta informa el tamaño de muestra de cada plan. Para revisar un canal se requieren dos cohortes de meses distintos con diez familias o dos colegios pagadores cada una y, en cada cohorte, al menos ese mismo número de decisiones de renovación. Debe haber tres meses cerrados distintos con vencimientos y al menos 20 decisiones de renovación familiares o cuatro escolares. La tabla de decisión excluye el mes en curso, conserva en los indicadores generales el cierre parcial que se haya registrado y pide completar huecos internos de una cohorte. El titular debe verificar que haya cerrado hasta el último mes elegible y resolver cualquier diferencia de caja. Si se quiere decidir sobre una campaña, filtrar por su canal y comprobar que la mezcla de cohortes sea representativa.

Conservar el límite de 60 % de margen bruto observado para cada plan. El modelo moderado usa retención mensual de 91 % en familias, retención al aniversario de 65 % en planes familiares anuales y retención mensual de 90 % en colegios. El límite de recuperación simple del CAC es tres meses en familias y seis en colegios. Cuando se alcanzan esos criterios, trasladar el CAC, la comisión, los costos, la retención y los tiempos medidos a la [calculadora de hipótesis](modelo-empresarial.html). Duplicar las bajas y exigir LTV/CAC proyectado de al menos 3 antes de subir presupuesto. Una cohorte con 2 de 2 colegios renovados aún es evidencia de solo dos decisiones. La rentabilidad total requiere cubrir también el costo fijo, las devoluciones pendientes y el trabajo comprometido en años prepagados. [Modelo y decisiones de inversión](negocio-empresarial.md)

## Control privado de los abonos

El comando de operación `ledger` contiene referencias de pago, de comprobante y de operador. En el entorno autorizado del servicio, conectar por una tubería su salida al agregador. Este ejemplo usa PowerShell y crea el CSV de control en la carpeta privada elegida por el titular. Usar un directorio con acceso restringido.

```powershell
$carpetaPrivada = Read-Host "Ruta de una carpeta privada ya existente"
$marca = Get-Date -Format "yyyyMMdd-HHmmss-fff"
$controlCobros = Join-Path -Path $carpetaPrivada -ChildPath "control-caja-pen-$marca.csv"
$totales = node servidor-cuentas/billing.mjs ledger | node scripts/cohortes-cobros.mjs
if ($LASTEXITCODE -ne 0 -or -not $totales) { throw "Revisa el historial antes de exportar" }
$totales | Set-Content -LiteralPath $controlCobros -Encoding utf8
```

Ejecutar en el directorio de la aplicación con `LEECONTIGO_IDENTITY_DB` ya apuntando a su base real y comprobar el éxito de ambos procesos y el archivo antes de contrastar. Para una prueba técnica usar una base separada y datos de prueba que permanezcan fuera del registro real. El archivo agregado contiene únicamente la cabecera `mes,plan,pagos,bruto_centimos` y los totales de abonos conciliados por plan en PEN y mes de Lima. Se incluyen las ampliaciones de bloques porque también producen abonos. El agregador valida duplicados y rechaza monedas o planes fuera de su alcance.

En el registro, usar **Cargar control de caja del servidor**. La comparación incluye todas las filas cerradas, independientemente de los filtros visibles, y muestra las diferencias de recuento e importe frente al historial completo del servidor. Un cierre sin abonos y un historial vacío pueden cuadrar a cero. La coincidencia no acredita un depósito bancario ni los costos, impuestos, renovaciones o comisiones. Si el piloto cubre solo parte del negocio, comparar con un extracto administrativo del mismo alcance y documentar la cobertura. No enviar el historial de `ledger` al navegador. [Operación de cobros](operacion-licencias.md)

## Comisión de Mercado Pago Perú y costo medible

Referencias públicas consultadas el 3 de diciembre de 2026. En su página de Checkout, Mercado Pago Perú muestra 3,49 % más S/ 1 al instante o 3,29 % más S/ 1 con disponibilidad a 14 días. La página específica de suscripciones usa ambos importes y menciona IGV adicional. En Link de pago, la tabla y su sección de preguntas muestran porcentajes distintos, y la sección de preguntas cita 3,99 % o 3,79 % más S/ 1 e IGV. El titular debe confirmar producto, importe fijo, tasa, impuesto sobre comisión, devoluciones y fecha de disponibilidad en su propia oferta comercial antes de seleccionar este proveedor. El estudio no dispone de una cuenta de comercio contratada ni de liquidaciones de esta plataforma. [Checkout Perú](https://www.mercadopago.com.pe/herramientas-para-vender/check-out) · [Suscripciones Perú](https://www.mercadopago.com.pe/herramientas-para-vender/suscripciones) · [Link de pago Perú](https://www.mercadopago.com.pe/herramientas-para-vender/link-de-pago)

| Importe cobrado | Comisión orientativa al instante, 3,49 % + S/ 1 | Comisión orientativa a 14 días, 3,29 % + S/ 1 |
| --- | ---: | ---: |
| Familia mensual, S/ 19,90 | S/ 1,69 | S/ 1,65 |
| Familia anual, S/ 199 | S/ 7,95 | S/ 7,55 |
| Bloque escolar, S/ 120 | S/ 5,19 | S/ 4,95 |

Esta tabla calcula el porcentaje sobre el total y suma la parte fija, antes de un posible impuesto sobre la comisión. Por ejemplo, S/ 19,90 al instante serían aproximadamente S/ 2,00 si al total del cargo se añadiera 18 %. Registrar en la herramienta solo el costo comprobado atribuible al mes, con el tratamiento fiscal adoptado por el titular. La liquidación del cobrador y el informe de transferencias permiten contrastar abono bruto, cargo realmente descontado, impuesto sobre la comisión, devolución y neto recibido. En caso de tarjeta, transferencia y proveedor mixtos, sumar las comisiones efectivas de todas las operaciones del grupo. La comisión de pasarela y el impuesto sobre el servicio vendido tienen bases distintas. [Referencia del IGV en operaciones gravadas](https://orientacion.sunat.gob.pe/3053-concepto-tasa-y-operaciones-gravadas-igv-empresas)

Para costos técnicos, contar la factura mensual por texto, voz, imágenes y almacenamiento. Si la factura es común a más productos, usar consumo atribuible del período y documentar el reparto en la contabilidad privada. Aplicar el mismo criterio a licencias editoriales variables. Para soporte y captación se mide duración real por costo por hora. No trasladar los S/ 0,08 por práctica del escenario moderado a un cierre observado sin conciliarlos con el consumo. [Costos del flujo y referencias de proveedores](mercado-beta.md#costos-del-recorrido)
