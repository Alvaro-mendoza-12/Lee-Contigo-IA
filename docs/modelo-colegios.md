# Modelo comercial de LeeContigo para colegios

10 de diciembre de 2026. Propuesta para el mercado peruano. Los importes son referenciales en soles, con el IGV incluido como supuesto para comparar y modelar el margen. Las cotizaciones y el simulador no registran ventas.

## Mercado y cliente inicial

El primer segmento son colegios privados de Lima con 25 a 150 lectores de 1.º a 3.º de primaria que ya hacen lecturas semanales. Dirección decide el presupuesto y necesita ver avances por grupo. Los docentes necesitan asignar lecturas, usar material autorizado y saber a quién dar refuerzo. INEI publica matrícula privada de primaria por departamento para dimensionar el segmento. La ENLA 2025 aporta contexto educativo y una referencia nacional para 4.º de primaria. [INEI, estadísticas de educación](https://www.inei.gob.pe/estadisticas/indice-tematico/education/) · [MINEDU, ENLA 2025](https://umc.minedu.gob.pe/wp-content/uploads/2026/05/Resumen-ejecutivo-ENLA-2025.pdf)

| Referencia | Precio y forma de compra | Implicación para LeeContigo |
| --- | --- | --- |
| [Tizako Biblioteca Escolar](https://tizako.com/modulos/biblioteca-escolar) | S/ 1,90 al mes por estudiante en el primer tramo, pago mínimo mensual de S/ 250, más IGV. | Es una referencia local por estudiante y cubre catálogo, préstamos y plan lector. Dirección debe poder comprobar el valor del refuerzo y seguimiento por grupos para pagar más. |
| [Kole](https://kole.pe/pricing/?plan=esencial) | S/ 0,90 por estudiante al mes en Esencial y S/ 1,90 en Integral, con impuestos incluidos según su página. | Es un ancla de presupuesto para software de gestión escolar. El producto compite por el presupuesto con herramientas que ya cubren asistencia, notas y comunicación. |
| [MakeMake para colegios](https://info.makemake.com.co/es/planes/colegios) | Licencia institucional anual cotizada según colección y tamaño de la comunidad. | El catálogo editorial y la incorporación del colegio forman parte del valor. En LeeContigo el presupuesto inicial se puede estimar sin esperar una cotización comercial. |
| [Fiction Express Starter](https://info.fictionexpress.com/centro-de-ayuda/fiction-express/starter-la-base-pedag%C3%B3gica-de-fiction-express) | Programa de lectura y comprensión. Las páginas consultadas describen el trabajo docente y sus materiales. | El ensayo debe mostrar una secuencia de uso docente completa con actividad, evidencia y refuerzo. [Guía de implementación](https://info.fictionexpress.com/centro-de-ayuda/fe-plan-de-implementaci%C3%B3n-de-fiction-express-en-el-centro-educativo) |

## Oferta y reglas aplicadas

- **Prueba institucional.** Las nuevas activaciones duran 42 días e incluyen hasta 30 lectores ficticios. Las pruebas anteriores conservan su fecha de vencimiento registrada. La versión de ensayo conserva el requisito de cuentas adultas y el control de alta de lectores reales.
- **Colegio gratuito.** Al terminar una prueba sin otra licencia, el espacio sigue activo con 30 plazas, 30 asignaciones semanales, 10 materiales propios y 4 semanas de historial en el resumen semanal. Las nuevas altas tienen un tope de un grupo y un docente además de dirección. Los grupos, docentes, lecturas y avances existentes se conservan. Al alcanzar un cupo se pueden usar los recursos ya registrados. Solo dirección gestiona el equipo.
- **Colegio mensual y año lectivo.** Mínimo facturable de 25 plazas y estimación de hasta 2.500. Cada plaza corresponde a un lector activo, compartida por la institución. Los adultos no ocupan plazas y los lectores en uso pueden continuar cuando se llena el cupo. Las cuotas de trabajo del colegio crecen con las plazas contratadas. Las de IA, ilustraciones y voz se asignan a cada persona adulta y no se multiplican por el número de lectores.
- **Tramos acumulativos.** S/ 4,90 al mes por lector o S/ 45 por cada una de las primeras 100 plazas del año lectivo, S/ 40 por cada una de la 101 a la 300 y S/ 35 desde la 301. La plaza 101 agrega S/ 40 al total para 100 plazas. El año completo abarca marzo a diciembre. Se muestra el importe completo como referencia y el mensual sigue disponible para un periodo más corto.
- **Plazas adicionales en año lectivo.** Solo se incluyen las plazas nuevas. El importe es S/ 4,90 por cada mes restante, incluido el de alta, hasta el límite anual de su tramo. En abril, con 100 plazas ya contratadas, la siguiente plaza cuesta S/ 40 por el resto del año. Desde julio cuesta S/ 29,40. El cotizador prepara un borrador de correo de presupuesto sin enviarlo.
- **Renovación de prueba.** El simulador cierra el año lectivo el 1 de enero a medianoche de Lima. Una renovación anticipada para el siguiente año se programa para el 1 de marzo. Ninguna transición del simulador abre plazas reales. Continúan vigentes las concesiones de piloto y las reglas de permisos existentes.

| Comparación para 84 lectores | Importe total |
| --- | ---: |
| Modelo anterior, cuatro bloques de 25 durante 10 meses | S/ 4.800 |
| Modelo propuesto, 84 plazas durante 10 mensualidades | S/ 4.116 |
| Modelo propuesto, 84 plazas por el año lectivo | **S/ 3.780** |

La propuesta anual ahorra S/ 336 frente a diez mensualidades y ocupa las 84 plazas requeridas. Para hogares, Individual sigue como opción de un lector a S/ 12,90 al mes. Familia sigue con hasta tres lectores a S/ 19,90 al mes o S/ 199 al año. Las cifras de hogar también permanecen en demostración. [Catálogo](../servidor-cuentas/offers.json) · [Cuotas](../servidor-cuentas/plan-limits.json)

## Economía por plaza y validación comercial

| Escenario anual por lector | Supuesto de coste directo durante 10 meses | Contribución a S/ 45 | Contribución a S/ 35 |
| --- | ---: | ---: | ---: |
| Base, 8 prácticas al mes a S/ 0,08 más S/ 0,40 de soporte mensual imputado | S/ 10,40 | 73 % | 65 % |
| Uso y soporte caros, 8 prácticas al mes a S/ 0,16 más S/ 0,80 de soporte mensual imputado | S/ 20,80 | 45 % | 30 % |

La contribución usa el ingreso sin IGV, estimado al dividir el precio por 1,18, y descuenta tecnología y soporte. Antes de medir rentabilidad hay que añadir incorporación, adquisición, comisiones, contenidos, devoluciones y costes fijos. El precio y el margen son hipótesis. En el tramo de S/ 35 conviene comprobar el coste por plaza antes de ofrecer descuentos adicionales.

1. Entrevistar a 6–10 responsables de colegios privados de Lima. Pedir presupuesto actual, quién aprueba la compra, tamaño del grupo y qué resultado justificaría contratar. Mostrar el mismo recorrido y precio a cada participante. Registrar por separado interés, solicitud de propuesta y compra.
2. Medir por colegio los grupos activados, la primera lectura asignada y terminada, el uso semanal docente, la revisión del informe y la asignación de refuerzo. Usar perfiles ficticios mientras el alta real siga cerrada. Medir minutos de incorporación y soporte, y coste tecnológico por lector activo.
3. Revisar tras seis semanas cuántos colegios volvieron a usar la herramienta y cuántos pidieron cotización. Comparar esos datos con los costes observados antes de ampliar el piloto o negociar tarifas. Una solicitud de presupuesto no cuenta como venta.
4. Antes de vender, aprobar vendedor, facturación, condiciones de renovación y cancelación, proveedor de cobro y procedimiento de conciliación. [Laboratorio comercial](sandbox-comercial.md) · [Registro comercial](validacion-comercial.md)
