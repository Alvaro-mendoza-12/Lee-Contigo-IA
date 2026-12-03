# Operar las licencias de LeeContigo

El comprador crea un espacio de familia o colegio desde su cuenta adulta. El panel calcula el precio en el servidor y genera un pedido pendiente. El operador comprueba el abono en el extracto bancario o en el sistema de su proveedor y registra la conciliación desde el servidor privado. Ese paso habilita las plazas. La biblioteca de lectura libre continúa disponible durante todo el proceso.

## Catálogo y ciclos

Los precios iniciales son hipótesis comerciales en soles. El catálogo compartido por la web y el servicio contiene los **importes finales** en céntimos. Cada pedido guarda los valores que aceptó el comprador. Una solicitud familiar permite tres perfiles, con cobro mensual de S/ 19,90 o anual de S/ 199,00. Una solicitud escolar permite de uno a cien bloques de 25 plazas a S/ 120,00 por bloque y mes. Comparar margen, uso y renovaciones efectivas durante el piloto. [Catálogo operativo](../servidor-cuentas/offers.json) · [Análisis de mercado](mercado-beta.md)

- **Inicio y renovación.** La primera conciliación inicia el periodo. Una renovación anticipada comienza al vencer el ciclo pagado. El aniversario usa UTC y conserva el día original cuando un mes corto termina antes. Un ciclo iniciado el 31 de enero de 2027 vence el 28 de febrero y su renovación vence el 31 de marzo. Después de una interrupción, el siguiente abono inicia un ciclo nuevo.
- **Ampliación escolar.** Durante un ciclo activo, solicitar más bloques del mismo plan cotiza las plazas adicionales por el tiempo restante. El servidor redondea el importe hacia arriba al céntimo y mantiene el vencimiento original. La cotización dura hasta 24 horas o hasta el vencimiento del ciclo, lo que ocurra antes. Las otras cotizaciones vencen en siete días. El comprador puede cancelar un pedido pendiente y pedir una nueva cotización.
- **Cambio y reducción.** Cambiar entre mensual y anual o reducir bloques genera un pedido para el próximo ciclo. El centro debe archivar los perfiles que excedan las plazas solicitadas antes de solicitar y regularizar la reducción. Hasta que comience un ciclo futuro más pequeño, una nueva asignación debe caber tanto en el periodo activo como en el ya pagado. Solo se puede prepagar una renovación futura por espacio.
- **Vencimiento.** El servicio evalúa las fechas en cada acceso. El estudiante accede al trabajo asignado con una licencia vigente. El adulto conserva el acceso a pedidos y resultados ya registrados. Archivar un perfil libera su plaza. Reponerlo vuelve a comprobar el cupo desde la misma transacción.
- **Renovación y cancelación.** Cada ciclo requiere una solicitud y un pago expresos. Para terminar al vencimiento basta con dejar de renovar. Un pedido pendiente se puede cancelar desde el panel. Un pago fuera de plazo o con otro importe queda para revisión humana. El operador comprueba con el comprador si procede devolución o nueva cotización.

## Conciliación y seguimiento

Usar la CLI bajo la cuenta de servicio autorizada, con `LEECONTIGO_IDENTITY_DB` apuntando a la ruta absoluta y persistente de la base de LeeContigo. La API pública del panel carece de operación para confirmar un cobro. El parámetro `operator` identifica al responsable que firma la conciliación bajo los controles de acceso del host.

| Comando desde la raíz | Entrada | Resultado |
| --- | --- | --- |
| `node servidor-cuentas/billing.mjs pending` | Ninguna | Cotizaciones pendientes vigentes con ID, importe y moneda. |
| `node servidor-cuentas/billing.mjs settle` | Objeto JSON por stdin con `orderId`, `currency`, `amountMinor`, `operator`, `reference` y, opcionalmente, `receiptRef` | Conciliación atómica y fechas UTC en milisegundos. |
| `node servidor-cuentas/billing.mjs ledger` | Ninguna | Historial de pagos conciliados con pedido, referencia, operador, importe, moneda, fechas y comprobante externo si se registró. |
| `node servidor-cuentas/billing.mjs receipt` | JSON con `orderId`, `receiptRef` y `operator` | Vincula el comprobante fiscal emitido después de conciliar. Reenviar la misma referencia es seguro. |
| `node servidor-cuentas/billing.mjs decline` | JSON con `orderId` y `operator` | Cierra un pedido pendiente al confirmar que falló el pago. Se conserva el evento de rechazo sin activar plazas. |
| `node servidor-cuentas/billing.mjs overview` | Ninguna | Familias y colegios, licencias vigentes, plazas contratadas y ocupadas, pedidos pendientes y cobros brutos históricos por moneda. |
| `node servidor-cuentas/billing.mjs suspend` o `resume` | JSON con `workspaceId` y `operator` | Pausa o restablece el acceso a la licencia; conserva los periodos y sus fechas. |
| `node servidor-cuentas/billing.mjs transfer-owner` | JSON con `workspaceId`, `email` de la nueva cuenta verificada y `operator` | Entrega la titularidad. El titular anterior conserva rol de acompañante o docente hasta que el nuevo titular lo retire. |

1. Identificar el pedido en `pending`. Acordar con el comprador el medio de pago empresarial y comunicarle el ID por el canal adulto verificado. El repositorio no contiene cuentas bancarias de cobro.
2. Comprobar el abono liquidado, importe y moneda en el sistema financiero. Comparar con el pedido, verificar que siga vigente y registrar el identificador confirmado. Una captura enviada por el comprador requiere contrastación con el extracto.
3. Entregar a `settle` el ID del pedido y el importe en unidades menores. Para S/ 120,00 usar `amountMinor: 12000` y `currency: "PEN"`. Usar una referencia única, por ejemplo con identificador del canal y su referencia de operación. Los identificadores admiten letras ASCII, cifras y `._:/-`; omitir números de tarjeta, datos personales y credenciales.
4. Contrastar la respuesta con el historial del panel. El mismo pedido y la misma referencia se pueden reenviar tras un corte de conexión. Una segunda referencia para el mismo pedido, una referencia usada en otro pedido, una cotización vencida o un importe incorrecto se rechazan. Cada abono y su activación se escriben en una sola transacción SQLite.
5. Emitir el comprobante válido con el sistema de facturación del operador. `receiptRef` enlaza una referencia externa disponible en el momento de conciliar. El historial es operativo. La emisión tributaria, devoluciones, contracargos, conciliación automática y cargos recurrentes quedan en los sistemas financieros externos. El agregado del operador expresa **cobros brutos conciliados**, antes de comisiones, impuestos y devoluciones; calcular el ingreso neto con los extractos y comprobantes reales.

## Invitaciones y envío de correo

El rol propietario administra los cobros y los permisos. Un colegio incorpora docentes. Una familia incorpora acompañantes. Las invitaciones se vinculan al correo normalizado del adulto y caducan en 72 horas. Reenviarlas sustituye el código del espacio anterior. El código de espacio requiere una sesión autenticada en la cuenta del destinatario.

La entrega automática usa la interfaz local de un MTA compatible con Sendmail. Configurar estas variables **en el proceso del servicio de cuentas** y reiniciarlo.

| Variable | Valor |
| --- | --- |
| `LEECONTIGO_SENDMAIL_PATH` | Ruta absoluta al binario confiable del MTA, por ejemplo `/usr/sbin/sendmail`. El servicio invoca el binario directamente con `-i -t`. |
| `LEECONTIGO_MAIL_FROM` | Buzón remitente del dominio autorizado para correo transaccional. |
| `LEECONTIGO_APP_ORIGIN` | Origen público HTTPS de la web para el enlace a la página de cuenta. El enlace no contiene códigos. |

El operador debe configurar el relay, autenticación del dominio y gestión de rebotes con su proveedor de correo. Una salida exitosa del MTA indica aceptación en cola. Verificar la recepción con un buzón adulto controlado antes de anunciar altas por correo.

Con correo disponible, el comprador puede solicitar su alta y el propietario puede invitar a otra persona directamente. El servicio entrega en privado el código de registro cuando hace falta y el código de espacio si hay una invitación. El comprador no recibe códigos que puedan abrir la cuenta del destinatario. Si una entrega falla antes de ser aceptada por el MTA, sus códigos nuevos se invalidan. Se limitan envíos por destinatario, remitente y globalmente. Una solicitud de alta de una cuenta existente recibe una respuesta genérica.

Sin MTA configurado, la invitación de espacio ofrece un código para entregar al adulto mediante su correo verificado. Quien todavía no tenga cuenta completa primero el alta individual con el operador. La invitación del comprador por sí sola no verifica la titularidad de un buzón nuevo. La recuperación de contraseña continúa por el canal de verificación del operador. [Operación de cuentas](cuentas-beta.md)

Al retirar un docente o acompañante se eliminan sus asignaciones de grupos o perfiles en ese espacio. Al borrar una cuenta titular se suspenden sus espacios. Verificar la representación del sustituto y transferir la titularidad antes de reactivar el servicio. Los pedidos conciliados se conservan para la gestión comercial. Establecer con el operador los plazos aplicables de retención y supresión de expedientes educativos y comprobantes.

## Migración y restauración

La versión 2 del esquema añade espacios, membresías, pedidos, periodos, invitaciones y tablas educativas. El servicio reconoce el `application_id` propio, ejecuta la migración v1 → v2 en una transacción y conserva credenciales y sesiones adultas. Abrir una base existente no concede licencias ni crea compras.

Antes de desplegar, hacer una copia consistente con SQLite Backup o `.backup` y probar su restauración con una ruta aislada de la base real. En modo WAL, copiar únicamente el archivo principal con el proceso escribiendo puede dejar fuera transacciones aún en el WAL. Reservar una ventana breve de escritura para la migración y conservar acceso restringido al respaldo. Para volver al binario v1, detener las escrituras y restaurar conjuntamente binario anterior y copia v1. Las operaciones registradas en v2 desde la copia requieren conciliación antes de reabrir el acceso.

**Al restaurar un respaldo para la versión 2**, mantén el servicio de la copia detenido y apunta `LEECONTIGO_IDENTITY_DB` únicamente a su ruta aislada. Ejecuta `node servidor-cuentas/admin.mjs revoke-restored --confirm`. En una transacción, la orden vacía `sessions`, `codes`, `enrollment_codes` y `workspace_invitations`, y elimina las huellas y caducidades de entrada y sesión de todos los perfiles de `learning_profiles`. De ese modo los códigos consumidos después de la copia y las sesiones revocadas no vuelven a ser válidos. El registro comercial, los perfiles y los materiales se conservan. Aplica de nuevo las bajas, suspensiones, retiros de miembros, cambios de contraseñas y permisos registrados después de la copia; concilia pedidos e importes contra extractos reales antes de admitir tráfico. Para una vuelta completa a software y copia v1, su esquema tiene solo `sessions` y `codes` como credenciales temporales; vacíalas dentro de una transacción SQLite en esa copia, antes de conectarla.

Pruebas locales con datos sintéticos: `node --experimental-strip-types --test tests/commercial-workspaces.test.ts tests/identity-service.test.ts`. Para validar un despliegue se puede comprobar `/healthz` y abrir un espacio de prueba **sin conciliar pagos ficticios en el libro real**.
