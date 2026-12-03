# Operar los pilotos gratuitos de LeeContigo

La persona adulta crea su espacio de familia o colegio. El operador acuerda la duración y los cupos, verifica el identificador del espacio con su titular y concede el acceso desde el servidor privado. La pantalla de planes permite explorar una muestra. Las licencias piloto tienen origen `pilot` y el historial de cobros previos conserva su origen `paid`.

## Conceder acceso

La CLI requiere acceso local a la base persistente de cuentas de LeeContigo. Establece `LEECONTIGO_IDENTITY_DB` en la ruta absoluta de esa base y ejecuta la CLI con la cuenta de servicio autorizada. El enlace «Solicitar plazas gratuitas al equipo» del panel incluye el identificador del espacio en el mensaje de correo. Usa un identificador de operador trazable y una referencia de autorización única. Conserva los datos de menores y los nombres de familias fuera de esos campos.

1. Ejecuta `node servidor-cuentas/billing.mjs grant-pilot` desde la raíz. Entrega un objeto JSON por entrada estándar, sustituyendo el identificador ilustrativo por el del espacio autorizado.
2. Comprueba la salida con `source`, `workspaceId`, `reference`, `operator`, `seats`, `startsAt` y `endsAt`. Las fechas son milisegundos UTC desde el epoch. La concesión y su evento `pilot_granted` se guardan en una transacción.
3. Pide al titular actualizar su panel. La capacidad cubre perfiles de estudiantes activos. Archivar un perfil libera la plaza y restaurarlo requiere un cupo disponible.

```json
{"workspaceId":"<ID del espacio>","seats":25,"days":30,"reference":"PILOTO-001","operator":"OPS-01"}
```

La concesión empieza en el instante del comando y dura entre 1 y 365 días de 24 horas. El operador selecciona entre 1 y 3 plazas para una familia o entre 1 y 2500 para un colegio. La capacidad concedida debe alcanzar para los perfiles activos existentes. El acceso a tareas se cierra al llegar al vencimiento. El equipo adulto conserva los resultados y puede continuar con el mismo espacio tras una nueva concesión.

Repetir la referencia original con el mismo espacio, cupos, operador y plazo devuelve las fechas iniciales, incluso después del vencimiento. Un cambio de datos bajo esa misma referencia devuelve `pilot_reference_conflict`. Una concesión que se solape con otro piloto o un periodo histórico pagado devuelve `license_overlap`. Para renovar, ejecuta la concesión al vencer con la nueva referencia autorizada. El historial de concesiones permite identificar cuándo y quién otorgó cada periodo.

| Comando de `node servidor-cuentas/billing.mjs` | Entrada | Resultado |
| --- | --- | --- |
| `grant-pilot` | JSON del ejemplo | Concesión gratuita con cupos y vencimiento. |
| `revoke-pilot` | JSON con `workspaceId`, `reference` original y `operator` | Finaliza la concesión indicada y conserva quién la revocó y cuándo. |
| `pilots` | Ninguna | Historial de pilotos y operadores con las fechas UTC. |
| `overview` | Ninguna | Familias, colegios, licencias vigentes, `activePilotLicenses`, plazas y ocupación. `reconciledGross` solo suma cobros históricos por moneda. |
| `ledger` | Ninguna | Consulta del libro anterior de cobros conciliados. |
| `pending` | Ninguna | Consulta histórica de pedidos pendientes todavía dentro de su cotización. |
| `suspend` o `resume` | JSON con `workspaceId` y `operator` | Pausa o restablece el acceso dentro de sus fechas originales. |
| `transfer-owner` | JSON con `workspaceId`, `email` y `operator` | Cambia la titularidad a la cuenta verificada y revoca las invitaciones pendientes al equipo, los códigos de lector y sus sesiones en ese espacio. El titular anterior conserva rol de acompañante o docente hasta que el nuevo titular lo retire. |

Las cuentas de adultos pueden consultar desde el panel el historial que les corresponde. La API de espacios rechaza las operaciones de compra, cancelación, conciliación y concesión. Los pilotos se guardan en `workspace_pilots`. Una concesión deja en cero su contribución a ventas, caja y MRR.

## Revocar o pausar

El operador verifica con el titular el identificador del espacio, la referencia y el motivo por el canal de soporte autorizado, `administracion@novvinapp.com`. Para una pausa temporal usa `suspend`. Para retirar definitivamente una concesión usa `revoke-pilot`. Ejemplo de entrada a ese comando:

```json
{"workspaceId":"<ID del espacio>","reference":"PILOTO-001","operator":"OPS-01"}
```

Comprueba en `pilots` que `revokedAt` y `revokedBy` identifican la actuación, y en el resumen del espacio que la capacidad efectiva se ha cerrado. `endsAt` en el registro de la concesión conserva su vencimiento original. El fin efectivo es el primero entre esa fecha y la revocación. Repetir el comando devuelve el registro inicial de revocación. Un piloto vencido devuelve `pilot_expired` y ya tiene acceso cerrado. Guardar la referencia de autorización separada de nombres o datos de estudiantes.

Pausar o revocar invalida las invitaciones pendientes del espacio y los códigos y sesiones de estudiante. Al reanudar una pausa, el titular puede emitir invitaciones y códigos nuevos mientras siga vigente la licencia. Después de revocar se necesita otra concesión con referencia nueva y suficientes plazas para los perfiles activos. Al vencer o revocar, la titularidad, los permisos adultos ya aceptados y las herramientas para gestionar registros se conservan. Archivar un perfil es la operación individual que permite liberar su plaza.

El ensayo local de pedidos, renovaciones, cancelaciones, devoluciones y constancias tiene su propio manual. [Laboratorio comercial sintético](sandbox-comercial.md)

## Invitaciones y envío de correo

El titular del espacio administra los permisos. Un colegio incorpora docentes. Una familia incorpora acompañantes. Las invitaciones se vinculan al correo normalizado del adulto y caducan en un máximo de 72 horas o al finalizar la licencia si vence antes. Reenviarlas sustituye la invitación anterior para ese correo en ese espacio. El código de espacio requiere una sesión autenticada en la cuenta del destinatario.

La entrega automática usa la interfaz local de un MTA compatible con Sendmail. Configurar estas variables **en el proceso del servicio de cuentas** y reiniciarlo.

| Variable | Valor |
| --- | --- |
| `LEECONTIGO_SENDMAIL_PATH` | Ruta absoluta al binario confiable del MTA, por ejemplo `/usr/sbin/sendmail`. El servicio invoca el binario directamente con `-i -t`. |
| `LEECONTIGO_MAIL_FROM` | Buzón remitente del dominio autorizado para correo transaccional. |
| `LEECONTIGO_APP_ORIGIN` | Origen público HTTPS de la web para el enlace a la página de cuenta. El enlace no contiene códigos. |

El operador debe configurar el relay, autenticación del dominio y gestión de rebotes con su proveedor de correo. Una salida exitosa del MTA indica aceptación en cola. Verificar la recepción con un buzón adulto controlado antes de anunciar altas por correo.

Con correo disponible, el titular puede solicitar su alta y el propietario puede invitar a otra persona directamente. El servicio entrega en privado el código de registro cuando hace falta y el código de espacio si hay una invitación. El titular no recibe códigos que puedan abrir la cuenta del destinatario. Si una entrega falla antes de ser aceptada por el MTA, sus códigos nuevos se invalidan. Se limitan envíos por destinatario, remitente y globalmente. Una solicitud de alta de una cuenta existente recibe una respuesta genérica.

Sin MTA configurado, la invitación de espacio ofrece un código para entregar al adulto mediante su correo verificado. Quien todavía no tenga cuenta completa primero el alta individual con el operador. La invitación del titular por sí sola no verifica la titularidad de un buzón nuevo. La recuperación de contraseña continúa por el canal de verificación del operador. [Operación de cuentas](cuentas-beta.md)

Al retirar un docente o acompañante se eliminan sus asignaciones de grupos o perfiles en ese espacio. Al borrar una cuenta titular se suspenden sus espacios. Verificar la representación del sustituto y transferir la titularidad antes de reactivar el servicio. Los pedidos conciliados se conservan para la gestión comercial. Establecer con el operador los plazos aplicables de retención y supresión de expedientes educativos y comprobantes.

## Migración y restauración

El servicio reconoce su identificador SQLite y migra desde v1, v2 o v3 a v4 en una transacción. Conserva cuentas, sesiones adultas, espacios, ciclos, asignaciones, concesiones existentes y sus fechas. La v4 añade el registro de revocaciones y la declaración explícita de datos sintéticos por perfil. Los perfiles antiguos quedan pendientes de revisión por el titular y pierden sus credenciales de estudiante. En espacios con historial de licencia, se descartan las invitaciones pendientes de v2 y v3 que no estaban vinculadas a un plazo de licencia. El titular puede reemitirlas durante la vigencia de su espacio.

Antes de migrar, crea una copia consistente mediante SQLite Backup o `.backup` y prueba la apertura con la versión nueva usando otra ruta. Comprueba `PRAGMA integrity_check`, `PRAGMA foreign_key_check`, los recuentos y los vencimientos. Con WAL activo, una copia suelta del archivo principal puede omitir cambios pendientes. Conserva respaldo y binario previos bajo acceso restringido. Si necesitas volver a la versión anterior, detén escrituras, guarda la base v4 completa y restaura como pareja la versión anterior y su copia compatible. Reconcilia los cambios posteriores sobre una copia antes de reabrir el servicio.

Antes de poner en servicio una base restaurada, mantén detenidos los procesos que escriben en ella. Apunta `LEECONTIGO_IDENTITY_DB` a la copia restaurada y ejecuta `node servidor-cuentas/admin.mjs revoke-restored --confirm`. Una transacción revoca las sesiones adultas, códigos de cuenta, inscripciones, invitaciones y credenciales de entrada o sesión de los perfiles. Aplica las bajas, suspensiones, transferencias, recuperaciones de contraseña y retiros de permisos posteriores a la copia. Coteja también las concesiones, revocaciones, fechas y cupos con el registro operativo antes de restablecer accesos.

Las pruebas en bases temporales se ejecutan con `node --experimental-strip-types --test tests/commercial-workspaces.test.ts tests/identity-service.test.ts`.
