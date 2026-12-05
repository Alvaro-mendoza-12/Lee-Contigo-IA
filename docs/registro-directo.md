# Alta adulta y acreditación del correo

Una familia puede crear una cuenta con su correo, contraseña, confirmación de mayoría de edad y un nombre para su espacio. Una institución también elige si representa a un colegio, academia u organización educativa. El registro crea en una transacción una identidad adulta, un espacio propio y su plan inicial. Elegir el mismo nombre que otra institución crea un espacio distinto. Las funciones para estudiantes siguen usando códigos gestionados por adultos y los perfiles ficticios autorizados en la beta.

El servidor valida la contraseña con scrypt asíncrono y limita la concurrencia. SQLite aplica hasta doce intentos de alta abierta por minuto entre todas las instancias que comparten la base, además de los límites de cuenta y de servicio. Las altas con códigos emitidos previamente siguen disponibles en `/cuenta?accion=invitacion`.

## Aviso de privacidad y condiciones

El alta directa y el alta por invitación requieren confirmar por separado la lectura del aviso de privacidad y la aceptación de las condiciones de la beta. La declaración de mayoría de edad sigue siendo una confirmación independiente. El servicio guarda las versiones vigentes y la fecha junto con la nueva cuenta en una transacción. La descarga de datos del adulto muestra la confirmación, y al dar de baja la cuenta se elimina su registro de aceptación de la base activa.

La migración v7 a v8 agrega una tabla vacía para las nuevas aceptaciones. Las cuentas y sesiones previas siguen funcionando con su historial. El comparador de migraciones comprueba que la tabla nueva esté vacía y que el contenido anterior se conserve.

Prepara la web de la revisión nueva antes de promoverla. Actualiza primero el servicio de cuentas, comprueba la migración y promueve enseguida la misma revisión de la web. Entre ambos pasos, el formulario antiguo de alta recibe `428` y los accesos existentes siguen funcionando. El backend anterior rechaza el formulario nuevo y no arranca sobre la base v8. Conserva el respaldo v7 previo al cambio para el procedimiento de reversión y revisa las altas posteriores antes de decidir una restauración.

## Cuenta Personal

El alta **Personal** crea «Mi espacio personal» para una persona adulta. No requiere nombrar una familia ni una institución. Comienza con el plan Gratuito y una plaza disponible para un lector. El plan Individual aparece como opción comercial en la página de planes. Registrarse no genera un pedido ni un cargo. Las contraseñas de alta, acceso y recuperación admiten entre 8 y 128 caracteres Unicode.

La migración v6 a v7 añade `workspaces.personal`. Los espacios existentes conservan su clase previa con valor cero. Las respuestas de destinos, lista, resumen y aula exponen `personal` como booleano y mantienen `kind` para los clientes anteriores. El comparador de despliegue comprueba que ninguna fila heredada se convierta en personal.

Si el operador concede a este espacio un piloto temporal, debe indicar una plaza. El piloto aplica los límites de actividades y materiales del plan Individual durante el periodo autorizado y conserva el historial de concesión. La comprobación de licencia impide añadir un segundo lector.

## Confirmación asistida

Quien se registra puede usar su propio espacio. Para enviar o aceptar invitaciones a espacios, recibir titularidad transferida o ser designado operador, un alta directa debe acreditar su correo. Desde **Perfil y sesiones** el adulto solicita la confirmación. Un operador emite un código con `node servidor-cuentas/admin.mjs verify-mailbox` y el correo exacto por entrada estándar. Tras comprobar la dirección, lo entrega al buzón por el canal verificado. La beta admite este procedimiento sin SMTP.

El código dura quince minutos, está ligado al identificador de la cuenta y se consume dentro de esa misma sesión adulta. El código de membresía se introduce posteriormente en el panel. Los códigos de alta, membresía, recuperación y confirmación de correo tienen usos independientes. Los códigos e identificadores de sesión se guardan como huellas.

## Activar entrega automática

Configura el transporte en el servicio privado de cuentas siguiendo el [procedimiento de correo transaccional](interno/correo-transaccional.md). El servicio admite SMTP con TLS o un ejecutable compatible con sendmail. Configura el remitente autorizado y el origen HTTPS oficial para enviar enlaces al producto. La web muestra la opción de envío cuando el servicio anuncia esa capacidad. El flujo asistido sigue disponible.

Al crear una cuenta directa en el servidor con autoservicio de correo, LeeContigo solicita el envío del código de confirmación y abre **Perfil y sesiones** para introducirlo. Desde allí se puede volver a solicitar el código o ir al espacio lector. La dirección se confirma al canjear el código. Si el transporte falla, el alta ya guardada admite otro intento de envío.

En **Recuperar el acceso**, usa el correo de la cuenta, solicita el código y escribe la nueva contraseña. Una cuenta directa pendiente recibe el código igualmente. Para recuperar sus datos requiere además la clave de respaldo descargada desde su sesión. Al usar ambos, se confirma el correo y se cierran las sesiones anteriores. La solicitud contesta de la misma forma para una dirección verificada, pendiente o inexistente. Las cuentas de invitación anteriores pueden usar soporte. El servicio admite hasta tres solicitudes de correo por dirección por hora y veinticinco por minuto en total. Repetir una solicitud automática conserva el código vigente. Si falta la clave de respaldo o falla la entrega, soporte puede comprobar la titularidad por un canal independiente.

`npm run test:cuenta:correo` comprueba en el navegador la confirmación del buzón y la recuperación con una base temporal y un buzón ficticio. La comprobación del remitente y la llegada de los mensajes se realiza en el entorno autorizado con un buzón adulto de prueba antes de activar el envío.

Los correos de verificación y recuperación automáticas incluyen un código de diez dígitos válido por quince minutos. «Cambiar mi contraseña» abre el formulario con el código cargado y el navegador quita el fragmento de la dirección en cuanto lo lee. El lector puede copiar los dígitos del mensaje y usar «Ya tengo un código» si abrió LeeContigo en otro navegador. Los enlaces anteriores siguen admitiendo «Copiar código». Soporte y las invitaciones pueden utilizar códigos largos. La verificación admite ocho intentos por cuenta adulta en quince minutos, y la recuperación aplica el mismo límite por correo.

La migración v8 a v9 añade un registro de bienvenida ligado a la cuenta adulta. Cuando el envío está habilitado, la primera confirmación efectiva del buzón o el canje de un alta entregada por correo reclama el mensaje junto con la actualización de la cuenta. El intento de envío sucede tras confirmar la transacción. Un fallo de correo deja la cuenta disponible y la bienvenida no se vuelve a reclamar. No se inicia ningún envío por migrar cuentas existentes.

Para este cambio promueve primero la web compatible con ambos formatos. Después publica el servicio de cuentas v9, que comienza a emitir los códigos breves y los enlaces nuevos. La web anterior solo aceptaba códigos largos. El comparador de migración comprueba que el registro de bienvenidas empieza vacío.

## Recuperar una cuenta

1. El adulto inicia el trámite en `/cuenta?accion=recuperar`. Soporte verifica la titularidad por su canal registrado y entrega el código de recuperación de quince minutos. Para correos verificados, se usa `admin.mjs recover` con la dirección por entrada estándar.
2. Para una cuenta directa pendiente de verificación, **Perfil y sesiones** permite descargar una clave de respaldo desde una sesión existente. La persona usa esa clave junto con el código recibido al solicitar la recuperación. Si el correo automático no está disponible, el operador verifica el buzón y recibe la clave guardada por el canal privado. Ejecuta `admin.mjs recover-with-key --confirm` con los campos `email` y `key` por entrada estándar y entrega el código al buzón confirmado. La clave se consume una sola vez. No se solicitan contraseñas.
3. Si alguien ocupó la dirección antes de verificarla, o el solicitante carece de pruebas de control de la cuenta previa, el operador verifica por separado el control del buzón y revisa el caso con el titular. Con autorización documentada, ejecuta `admin.mjs release-unverified --confirm` con campos `email` y `operator` por entrada estándar. Solo se admite para una dirección pendiente de verificación. La cuenta previa se conserva con una dirección interna aleatoria, se bloquean sus credenciales y se suspenden sus propios espacios. La dirección queda disponible para un registro limpio. Las invitaciones entrantes válidas siguen requiriendo el nuevo correo verificado y su código de membresía. La persona que recupera la dirección no hereda los datos anteriores.

Los comandos se ejecutan dentro del servicio privado dedicado con su base configurada. No pegues claves, códigos o expedientes en tickets, en argumentos del proceso ni en el historial del shell. Las copias restauradas deben pasar por `revoke-restored --confirm`, que elimina también verificaciones y claves de respaldo pendientes.

## Acceso al contenido privado

Las páginas de biblioteca, lectura, práctica, muestra y creación consultan la sesión antes de enviar contenido en HTML o React Server Components. Las sesiones infantiles se validan contra el perfil, la caducidad y la licencia. Su editor local no invoca generación adulta. La cuenta, las clases y los informes siguen comprobándose por rol. Los controles de lectura exigen una sesión también en las API que entregan pistas o fragmentos. La portada, la presentación y los planes siguen disponibles para visitantes.
