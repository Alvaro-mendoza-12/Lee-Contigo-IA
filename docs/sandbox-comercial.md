# Laboratorio comercial de Beta 1.0

El operador puede comprobar cómo cambiarían los importes, las plazas y las fechas de una suscripción. La CLI toma un guion sintético, lee el catálogo y ejecuta las operaciones en memoria. Cada ejecución parte de cero. Guardar el guion permite repetir el ensayo sin credenciales, red ni base de cuentas. El resultado lleva `mode: sandbox`, `fiscal: false` y `registersSales: false`. Las órdenes y constancias de esta herramienta son exclusivamente de prueba.

## Reproducir un ciclo

Desde la raíz del repositorio, ejecutar con la versión de Node del proyecto una de las siguientes instrucciones. [Guion de prueba](ejemplo-comercial-sintetico.json) · [Catálogo de planes](../servidor-cuentas/offers.json)

```powershell
Get-Content -Raw docs/ejemplo-comercial-sintetico.json | node servidor-cuentas/billing-sandbox.mjs
```

```sh
node servidor-cuentas/billing-sandbox.mjs < docs/ejemplo-comercial-sintetico.json
```

La primera orden presenta un total hipotético de 1990 céntimos PEN, una devolución parcial de 500 y una constancia interna. La segunda cotización se cancela. Al final del guion la primera licencia alcanzó su vencimiento y ambas muestran cero plazas activas. Comparar `status`, `refundedMinor`, `startsAt`, `endsAt` y `activeSeats`. Las fechas del resultado, salvo `asOf`, se expresan en milisegundos UTC desde el epoch.

Para ensayar otro caso, copiar el JSON y modificar las fechas, los códigos y las operaciones. Cada paso requiere `op`, `order` y `at`, una fecha UTC con milisegundos. Mantener los pasos en orden cronológico y usar identificadores ficticios con prefijo `TEST-`. El límite es 500 pasos y 256 KiB. Una entrada rechazada devuelve código de salida 1 y el primer paso que falló, sin resultado parcial.

| Operación | Otros campos                                            | Efecto en el ensayo                                                                                                                                           |
| --------- | ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `quote`   | `client`, `plan`, `quantity` y opcionalmente `previous` | Fija moneda, precio y plazas desde el catálogo. Para un colegio, `quantity` representa lectores, con mínimo facturable de 25 y máximo de 2.500. La cotización vence en 72 horas. |
| `confirm` | `ref`, `amountMinor`, `currency`                        | Exige coincidencia íntegra con la cotización vigente. Los importes se expresan en céntimos enteros. El plan escolar anual termina el 1 de enero a las 00:00 de Lima. |
| `decline` | `ref`, `amountMinor`, `currency`                        | Registra un rechazo sintético para la cotización vigente. Permite un intento posterior y mantiene las plazas cerradas.                                     |
| `cancel`  | Ninguno                                                 | Cancela la cotización vigente, incluida una renovación pendiente. Las ya vencidas carecen de efecto.                                                          |
| `receipt` | `ref`                                                   | Vincula una única constancia interna a la confirmación. Tiene valor de prueba y se consulta localmente.                                                       |
| `refund`  | `ref`, `amountMinor`, `currency`                        | Acepta devoluciones parciales hasta completar el importe de esa orden. El reembolso íntegro corta sus plazas. Cada período tiene su propia conciliación.      |
| `inspect` | Ninguno                                                 | Observa el estado a la fecha del paso. La cotización y las plazas vencen exactamente en su límite UTC.                                                        |

**Renovar.** Cotizar un identificador nuevo con el mismo `client` y la orden anterior en `previous`. Confirmar cada período por separado. Un período activo acepta una sola renovación anticipada. El colegio que renueva el año lectivo anticipadamente activa sus nuevas plazas el 1 de marzo, a las 00:00 de Lima. Para los planes que renuevan por aniversario, el día 31 usa el último día disponible en febrero y recupera el 31 cuando el mes lo admite. El operador puede cancelar la renovación mientras siga pendiente.

**Reintentos.** Repetir la misma orden o referencia con sus importes y moneda originales conserva el movimiento. Reutilizar una referencia con otro pedido, operación o importe devuelve un conflicto. La salida del laboratorio debe permanecer separada del registro de entrevistados, compradores y gastos observados. [Registro de validación](validacion-comercial.md)

## Estados para una integración futura

| Campo | Qué representa |
| --- | --- |
| `status` | Estado de la orden, incluida la cotización pendiente, cancelación, vencimiento, confirmación y devolución. |
| `paymentStatus` | Estado del cobro simulado. Puede quedar pendiente, rechazado, impagado, pagado o devuelto total o parcialmente. |
| `subscriptionStatus` | Estado del derecho de uso. Puede esperar el pago, estar programado, activo, vencido, cancelado o reembolsado. |
| `activeSeats` | Plazas que habilita el período activo. Un rechazo no habilita plazas y una renovación programada comienza en la fecha pactada. |

Cuando se apruebe una pasarela, el servidor creará el pedido desde este catálogo y verificará las notificaciones firmadas del proveedor. Hay que guardar de forma duradera la referencia externa única, el pedido, el importe y la moneda, y actualizar el estado y los beneficios en la misma operación. Una devolución parcial conserva las plazas. Una devolución total revoca su período. La UI de muestra queda con el botón deshabilitado y el laboratorio sigue ensayando sus propios estados con datos ficticios.

## Estado de entrega comercial

| Estado                        | Alcance y evidencia                                                                                                                                                                                                                                                                                  | Decisión pendiente                                                                                    |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Implementado                  | Catálogo, muestra adulta, concesión gratuita, cupos, archivo y restauración de perfiles, revocación definitiva, suspensión y vencimiento. Los pilotos y los ensayos aportan cero al libro de ingresos. [Operación de licencias](operacion-licencias.md)                                              | El operador acuerda duración y capacidad de cada piloto.                                              |
| Parcialmente implementado     | El laboratorio cubre cotización, conciliación sintética, períodos, renovación manual, cancelación, devolución y constancia. La conexión con un proveedor y la emisión fiscal quedan pendientes. [Motor y CLI](../servidor-cuentas/billing-sandbox.mjs) · [Pruebas](../tests/billing-sandbox.test.ts) | Integrar proveedor solo tras aprobar vendedor y comercio.                                             |
| Pendiente                     | Contracargos de red, liquidación bancaria, impuesto y serie fiscal, notas de crédito, entrega de comprobantes, condiciones contractuales y soporte a reclamaciones.                                                                                                                                  | Aprobar la política, el responsable fiscal y el procedimiento antes de habilitar pagos.               |
| Requiere decisión del titular | Venta efectiva, país de contratación, proveedor, credenciales, aceptación de términos y suscripciones de pago. Los precios del catálogo son hipótesis para el mercado peruano. [Modelo empresarial](negocio-empresarial.md)                                                                          | Autorizar la activación y comprobar un ciclo con conciliación en el entorno de pruebas del proveedor. |

Para verificar, ejecutar `node --experimental-strip-types --test tests/billing-sandbox.test.ts tests/commercial-workspaces.test.ts tests/learning-classroom.test.ts`. La suite cubre la separación entre CLI y API, reintentos, precios escolares y familiares, fechas límite, devoluciones, aislamiento por institución e invalidación de invitaciones y credenciales de estudiante.
