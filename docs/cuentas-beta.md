# Operar las cuentas adultas de LeeContigo

La beta tiene cuentas propias para familias y equipos educativos. El servicio recibe peticiones de Next, guarda la identidad en SQLite y escucha en `127.0.0.1`. Las personas adultas pueden registrarse directamente y crear su espacio. Se conservan el alta por invitación y los códigos de estudiantes. La biblioteca privada guarda progreso por cuenta o perfil en este navegador. Los espacios con licencia vigente guardan perfiles con alias, actividades asignadas y resultados en el servidor. [Registro directo y recuperación asistida](registro-directo.md) · [Licencias y espacios educativos](operacion-licencias.md)

## Probar la beta en un equipo

El acceso adulto abre el espacio según el rol verificado por el servidor. El perfil de cuenta permite consultar y revocar sesiones. Los operadores pueden consultar el informe agregado después de que el titular autorice su designación privada. [Permisos y operación por rol](accesos-por-rol.md)

Con Node 24 LTS actualizado y las dependencias instaladas con `npm ci`, ejecuta `npm run beta:local`. Abre `http://127.0.0.1:4238` en ese equipo. El comando levanta la web y el servicio de cuentas en loopback, con una credencial interna que cambia en cada arranque. La base de prueba queda en `servidor-cuentas/lectura-local.sqlite` y está excluida de Git.

Para dar de alta un adulto, abre otra consola PowerShell en la raíz y ejecuta:

```powershell
$env:LEECONTIGO_IDENTITY_DB = (Resolve-Path 'servidor-cuentas/lectura-local.sqlite').Path
node servidor-cuentas/admin.mjs invite
```

La consola pide el correo y muestra un código de un solo uso. En «Cuenta de adulto», abre «Crear una cuenta con mi invitación», introduce ese correo y el código, y elige una contraseña. El servicio instalado en el servidor tendrá su propia base.

## Instalar en el servidor elegido

1. Instala Node 24 LTS actualizado o posterior. Copia la carpeta `servidor-cuentas/` del commit de la beta en `/opt/leecontigo/servidor-cuentas`, con permisos de lectura para el proceso. Utiliza únicamente módulos estándar de Node. Comprueba la ubicación del ejecutable con `command -v node`.
2. Crea el usuario de sistema dedicado `leecontigo-cuentas`, sin acceso interactivo. Reserva `/var/lib/leecontigo-cuentas` para sus datos, con permisos `0700`. El identificador de aplicación en SQLite impide abrir una base inicializada por otro producto. Usa un archivo nuevo, en almacenamiento persistente local.
3. Genera 32 bytes aleatorios con un gestor de secretos o `openssl rand -hex 32`. Guarda el resultado en el entorno privado del servicio y en el de Next. Usa un secreto distinto por entorno. Por ejemplo, en Linux usa `/etc/leecontigo/cuentas.env`, propiedad de root con permisos `0600`. Sus tres entradas son las siguientes.

| Variable del servicio | Valor |
| --- | --- |
| `LEECONTIGO_IDENTITY_DB` | `/var/lib/leecontigo-cuentas/identity.sqlite` |
| `LEECONTIGO_IDENTITY_PORT` | `4782` por defecto. Comprueba que está libre |
| `LEECONTIGO_IDENTITY_TOKEN` | Los 64 caracteres hexadecimales generados para este entorno |

En Linux se puede instalar esta unidad como `/etc/systemd/system/leecontigo-cuentas.service`. Ajusta `ExecStart` a la ruta comprobada de Node.

```ini
[Unit]
Description=Cuentas adultas de LeeContigo
After=network.target

[Service]
User=leecontigo-cuentas
WorkingDirectory=/opt/leecontigo
ExecStart=/usr/bin/node /opt/leecontigo/servidor-cuentas/server.mjs
EnvironmentFile=/etc/leecontigo/cuentas.env
StateDirectory=leecontigo-cuentas
StateDirectoryMode=0700
UMask=0077
Restart=on-failure
NoNewPrivileges=true
ProtectSystem=strict
ProtectHome=true
PrivateTmp=true

[Install]
WantedBy=multi-user.target
```

Ejecuta `systemctl daemon-reload`, inicia la unidad con `systemctl enable --now leecontigo-cuentas` y comprueba `curl --fail http://127.0.0.1:4782/healthz`. La respuesta esperada es `{"ready":true}`. En Windows, usa un usuario del servicio propio y una ACL que restrinja la carpeta, los archivos SQLite y sus copias a los administradores autorizados.

## Contenedor aislado en el mismo servidor

Como alternativa a la unidad de systemd, el contenedor `leecontigo-cuentas-beta` puede ejecutar `node /app/server.mjs` con Node 24. Monta la carpeta `df3b359/servidor-cuentas` de la release como `/app` en solo lectura y `~/.local/share/leecontigo/data` del operador como `/data` con escritura. Usa el UID y GID del operador, permisos `0700` en la carpeta de datos y `LEECONTIGO_IDENTITY_DB=/data/cuentas.sqlite`. Entrega el secreto mediante un archivo de entorno privado.

Configura Docker con `--network host`, `--read-only`, `--cap-drop ALL`, `--security-opt no-new-privileges` y `--restart unless-stopped`. El servicio escucha solo en el loopback del host. Comprueba `/healthz` en el puerto configurado desde ese host. La red de Docker no necesita publicar puertos.

En una terminal privada del servidor, usa la CLI del propio contenedor. Cada operación solicita el correo del adulto.

```sh
docker exec -it leecontigo-cuentas-beta node /app/admin.mjs invite
docker exec -it leecontigo-cuentas-beta node /app/admin.mjs recover
docker exec -it leecontigo-cuentas-beta node /app/admin.mjs erase --confirm
```

**Copia y reversión.** Antes de cambiar de release, crea una copia consistente de `~/.local/share/leecontigo/data/cuentas.sqlite` con `.backup` de SQLite en un destino protegido y comprueba `PRAGMA integrity_check` sobre la copia. Conserva la referencia de la imagen y el montaje de código anteriores. Para revertir una versión compatible con el esquema, detén el contenedor de cuentas y vuelve a crearlo con la release e imagen anteriores, el mismo entorno y el mismo montaje `/data`. Verifica `/healthz` y el acceso de una cuenta de prueba. Si el esquema exige restaurar datos, conserva los datos actuales por separado y aplica el procedimiento de restauración de «Datos, límites y respaldo».

## Conectar la aplicación

| Entorno de Next | Configuración |
| --- | --- |
| `LEECONTIGO_APP_ORIGIN` | Origen HTTPS público exacto de la web, por ejemplo `https://lectura.example.org` |
| `LEECONTIGO_IDENTITY_ORIGIN` | Si Next comparte host y espacio de red, `http://127.0.0.1:4782`. Entre máquinas o contenedores con redes distintas, usa un origen HTTPS propio que llegue al servicio |
| `LEECONTIGO_IDENTITY_TOKEN` | El secreto dedicado del servicio de esta beta |

El nodo dedicado de LeeContigo recibe las conexiones HTTPS con Tailscale Funnel. Su único destino es un socket privado que entrega las peticiones al puente OIDC en el puerto local 4791. La base y la API del puerto 4782 permanecen en el servidor. Para verificar el enlace, una solicitud anónima a la ruta de sesión debe recibir 401. Después se comprueba el registro, la entrada, el cierre y la revocación desde el alias público con una cuenta de prueba. El servicio conserva su secreto local. [Operar el puente OIDC](puente-vercel.md) · [Tailscale Funnel](https://tailscale.com/docs/features/tailscale-funnel)

Reinicia únicamente los procesos de LeeContigo tras actualizar los entornos. Para rotar el secreto, prepara el nuevo valor en ambos entornos y reinicia coordinadamente. Durante el intervalo de valores diferentes, los accesos privados se rechazan.

## Acceso privado a la web de preproducción

Para probar la compilación de producción por SSH, tanto Next como el servicio de cuentas pueden escuchar en el servidor en loopback. En ese caso configura Next con `LEECONTIGO_APP_ORIGIN=http://localhost:4239`, `LEECONTIGO_LOOPBACK_PREVIEW=1` y la URL local del servicio de identidad. Abre un túnel desde tu equipo con el destino SSH autorizado del servidor:

```sh
ssh -N -o ExitOnForwardFailure=yes -L 127.0.0.1:4239:127.0.0.1:4239 usuario@servidor
```

Abre `http://localhost:4239` mientras el túnel esté activo. El tramo entre equipos viaja cifrado por SSH. Los puertos del servicio y de la web quedan enlazados a loopback. El alias HTTPS de la beta es `https://lee-contigo-ia-tau.vercel.app`. Para abrir las cuentas al público, enlaza las funciones de ese proyecto con la identidad de LeeContigo, fija el alias exacto como origen de aplicación y verifica un alta, una entrada y un cierre desde ese alias. La excepción de loopback solo se usa en el servidor privado.

## Invitar, recuperar y dar de baja

Ejecuta las operaciones en el servidor con el usuario de cuentas. La CLI solo necesita la ruta de la base. En una terminal solicitará el correo. Para integraciones acepta una línea por entrada estándar. El código de un uso sale por salida estándar. Usa una terminal privada y entrega el código directamente al adulto por un canal previamente comprobado. Excluye los códigos de tickets, capturas y registros de despliegue.

```sh
sudo -u leecontigo-cuentas env LEECONTIGO_IDENTITY_DB=/var/lib/leecontigo-cuentas/identity.sqlite \
  /usr/bin/node /opt/leecontigo/servidor-cuentas/admin.mjs invite
```

- **Alta.** Verifica que el correo pertenece al adulto del piloto y envíale la invitación. En `/cuenta` elegirá crear cuenta, introducirá el mismo correo y su código, declarará ser adulto y elegirá una contraseña de 12 a 128 caracteres. La invitación vence a las 72 horas. Emitir otra para ese correo reemplaza la anterior.
- **Recuperación.** Verifica al titular por el canal registrado. Sustituye `invite` por `recover` en el comando y entrega el código únicamente al adulto. El código vence a los 15 minutos. Al cambiar la contraseña se revocan todas las sesiones y el titular vuelve a iniciar sesión. El operador nunca necesita pedir su contraseña.
- **Baja.** Tras verificar la petición del titular, sustituye `invite` por `erase --confirm`. La orden elimina de esa base la cuenta del correo indicado, sus sesiones, sus códigos y sus contadores propios. También permite cancelar una invitación pendiente. Los datos guardados en el navegador pueden borrarse desde los ajustes de lectura del dispositivo.

## Datos, límites y respaldo

La base guarda correo normalizado, UUID de cuenta, fecha de declaración adulta y un hash de la contraseña con sal aleatoria de 16 bytes. El esquema inicial usa scrypt con `N=32768`, `r=8` y `p=3`. Los códigos e identificadores de sesión se generan con 32 bytes aleatorios. La base conserva sus huellas SHA-256. Las sesiones duran 30 minutos desde su emisión. Cerrar sesión revoca en el servicio el identificador presentado. [Node Crypto](https://nodejs.org/docs/latest-v24.x/api/crypto.html) · [Parámetros scrypt de OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html#scrypt)

El servicio admite hasta 8 intentos por operación y correo en 15 minutos y 80 operaciones de credenciales por minuto entre todas las cuentas. Las operaciones cuentan tanto si tienen éxito como si fallan. Los contadores sobreviven al reinicio. Cada proceso admite dos cálculos simultáneos de contraseña. Un `429` indica en `Retry-After` cuándo reintentar. La consulta de sesión y el cierre son independientes de esos límites. La caducidad se aplica al validar y los registros temporales vencidos se purgan al arrancar, cada minuto en servicio y durante las operaciones de credenciales. La cuenta permanece hasta su baja.

Protege el volumen y cifra las copias con claves de acceso limitado. Para respaldar SQLite en uso, usa la API de copia consistente o la orden `.backup` del cliente SQLite. Define y publica la retención operativa antes del piloto, verifica periódicamente que una copia se restaura y registra quién puede hacerlo. Antes de conectar una copia restaurada, mantenla aislada, aplica las bajas y los cambios de permisos posteriores a la copia y revoca los accesos recuperados con `admin.mjs revoke-restored --confirm`. La orden elimina sesiones y códigos adultos, invitaciones de espacio y códigos de entrada y sesiones escolares. [Procedimiento de restauración](operacion-licencias.md) · [SQLite Online Backup](https://sqlite.org/backup.html)

## Aceptación antes del piloto

Desde el repositorio, `node --experimental-strip-types --test tests/identity-service.test.ts` ejecuta las pruebas del servicio sobre archivos nuevos en el directorio temporal. `npm run test:cuenta` prueba la experiencia web con su propio servicio local. En el entorno de preproducción comprueba con un correo adulto de prueba el alta por invitación, lectura pública, acceso adulto, cierre, recuperación y baja. Verifica tras reiniciar el servicio que persiste la cuenta y que un código consumido sigue inutilizable.
