# Correo transaccional de LeeContigo

El servicio de cuentas admite SMTP autenticado con TLS para verificar el correo adulto, recuperar contraseñas, enviar invitaciones y dar la bienvenida tras acreditar un buzón. Las claves se configuran exclusivamente en el servidor de cuentas. Para activar el servicio se necesitan un proveedor SMTP, un remitente verificado con ese proveedor y un buzón de prueba autorizado. La dirección publicada de soporte recibe consultas.

## Preparación en el servidor

Con el usuario operativo de LeeContigo, copia `~/.local/share/leecontigo/service.env` a un archivo privado en el mismo servidor con modo `0600`. Conserva los parámetros de la base, el puerto y el secreto del puente. Completa los siguientes valores con el editor del servidor. El archivo usa el formato de Docker `KEY=VALUE`, con una entrada por variable.

| Variable | Valor |
| --- | --- |
| `LEECONTIGO_APP_ORIGIN` | Origen HTTPS de la web de LeeContigo, sin rutas ni parámetros. |
| `LEECONTIGO_MAIL_FROM` | Dirección exacta autorizada por el proveedor para enviar en nombre de LeeContigo. |
| `LEECONTIGO_SMTP_HOST` | Nombre de host SMTP del proveedor. |
| `LEECONTIGO_SMTP_PORT` | Puerto publicado por el proveedor. El valor predeterminado es `587`. |
| `LEECONTIGO_SMTP_TLS` | `starttls` para negociación obligatoria o `tls` para TLS desde la conexión. Si se deja vacío, el puerto `465` usa `tls` y los demás usan `starttls`. |
| `LEECONTIGO_SMTP_USER` y `LEECONTIGO_SMTP_PASSWORD` | Credenciales SMTP de LeeContigo. |
| `LEECONTIGO_SENDMAIL_PATH` | Vacío para SMTP. |
| `LEECONTIGO_SMTP_ENABLED` y `LEECONTIGO_SELF_SERVICE_MAIL` | `0` durante la preparación. Configura ambas en `1` en el archivo candidato al activar el correo. |

Configura SPF, DKIM y DMARC según el proveedor del remitente. Guarda los secretos en el servidor con permisos privados. La configuración de Vercel se conserva.

## Comprobación y activación

Ejecuta los comandos desde el directorio de la versión instalada. `comprobar` abre una conexión privada, negocia TLS y autentica la cuenta SMTP sin enviar mensajes. Comprueba antes del cambio si el remitente está aprobado también en el panel del proveedor.

```sh
bash operaciones/activar-correo.sh comprobar ARCHIVO_PRIVADO
bash operaciones/activar-correo.sh activar ARCHIVO_PRIVADO
```

`activar` verifica primero la conexión. Reinicia solo el contenedor de cuentas y conserva la base y el servidor web. Persiste el archivo candidato cuando el servicio vuelve a responder. Si falla al arrancar, el script vuelve al contenedor y la configuración anteriores.

Con un buzón adulto de prueba autorizado, solicita un código en **Cuenta → Perfil y sesiones**. Abre el enlace, copia el código y confirma el correo. Comprueba que la bienvenida llega una sola vez. Prueba la recuperación con el mismo buzón y verifica que la contraseña y la sesión anteriores quedaron revocadas. Invita desde el panel escolar a otro buzón de ensayo y comprueba que acepta el acceso con el rol previsto. Registra la hora y el resultado sin incluir códigos. La prueba de conexión comprueba autenticación y TLS. La entrega al buzón y la presentación de los botones se comprueban en este ensayo.

Para volver a la atención asistida, prepara una copia privada de la configuración actual con ambas opciones en `0` y `LEECONTIGO_SENDMAIL_PATH` vacío. Ejecuta `bash operaciones/activar-correo.sh desactivar ARCHIVO_PRIVADO`. El panel ofrecerá el canal de soporte.

Las pruebas del repositorio usan un buzón ficticio y un relay local con certificado de prueba. Ejecuta `npm run test:cuenta:correo` para verificar la experiencia de cuenta con el buzón ficticio.
