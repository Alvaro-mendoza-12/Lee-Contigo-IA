# Operación interna de LeeContigo Beta 1.0

**Destinatarios.** El operador de la beta administra el host y el proyecto de despliegue. La persona responsable de privacidad tramita derechos sobre datos. El titular del producto autoriza altas de centros, cambios de infraestructura y gastos. Este documento contiene procedimientos internos. Las ubicaciones concretas de SSH, responsables nominales, claves, direcciones de túneles y expedientes de soporte se custodian fuera del repositorio.

## Manual del superadministrador

El panel web `/operacion` presenta agregados a las cuentas adultas expresamente designadas. La migración v4 a v5 verifica que la lista de operadores se inicia vacía. Una restauración con `revoke-restored` elimina las designaciones para que el operador reaplique únicamente las vigentes. [Designar, auditar y revocar accesos](../accesos-por-rol.md)

1. Confirma la petición por el canal adulto del centro o familia y verifica la representación del solicitante. Copia el identificador de espacio que la persona envía desde su panel. Para una invitación o recuperación usa la CLI de cuentas y entrega el código por el canal adulto verificado. El operador nunca necesita la contraseña del solicitante. [Cuentas e invitaciones](../cuentas-beta.md)
2. Concede las plazas y el vencimiento autorizados mediante la CLI `billing.mjs`. Registra la referencia operativa y el operador. Consulta la concesión y el evento resultante. Comprueba quién conserva los permisos tras una transferencia, revocación o suspensión. [Licencias y roles](../operacion-licencias.md)
3. Para un incidente de acceso, suspende solo el espacio afectado cuando corresponda. Para corregir una cuenta o tramitar una baja, sigue el procedimiento de privacidad, documenta quién lo autorizó y conserva aparte la constancia de cambios que deban reaplicarse al restaurar. Los procedimientos de prueba emplean cuentas y alumnos ficticios. [Derechos y tratamiento de datos](../privacidad-empresarial.md)
4. Revisa cada jornada la salud, la última copia y las incidencias sin atender. Al entregar el turno informa del último commit verificado, hora de la copia, resultado del simulacro y responsable de las incidencias abiertas. La beta opera con licencias piloto gratuitas. La autorización de pagos es una decisión separada del despliegue.

[Preparar el correo automático](correo-transaccional.md) · [Instalar la custodia cifrada externa](custodia-externa.md)

## Supervisión, soporte e incidentes

La instalación Linux usa Docker, SQLite, Node 22.23+ con `node:sqlite.backup`, OpenSSL 3, Python 3.12+ y systemd de usuario con persistencia tras cerrar sesión. La web, las cuentas y el puente escuchan en loopback. El nodo dedicado ofrece rutas HTTPS independientes para la web del servidor y para el puente de Vercel, que autentica las llamadas con OIDC. El secreto y la base de cuentas permanecen en el host. [Contrato y revocación del puente](../puente-vercel.md)

| Indicador | Frecuencia y alcance | Acción |
| --- | --- | --- |
| Salud de cuentas, autenticación web privada, código de estudiante y rechazo de solicitudes sin OIDC | Cada cinco minutos. La sonda de sesión usa una cookie aleatoria y comprueba el formulario real. | Si falla, revisa el proceso y su conectividad antes de reiniciarlo. Un HTTP 200 con la pantalla de indisponibilidad cuenta como fallo. |
| Espacio y antigüedad de la copia | El mismo monitor exige al menos 1 GiB, 10 % libre y una copia de menos de 24 h. | Comprueba el directorio de destino, capacidad y timer. Protege la última copia íntegra. |
| Acceso y versión desde el alias público | Prueba tras el despliegue con `node operaciones/salud.mjs DIRECTORIO_COPIAS --publico --commit SHA`. Usa el SHA completo de 40 caracteres autorizado para la entrega. | Una cookie sintética recorre Vercel, OIDC, el nodo dedicado y cuentas. La comprobación `commitVercel` falla si el alias todavía sirve otra versión. |
| Web HTTPS servida por el host | Configura `LEECONTIGO_HEALTH_PUBLIC_ORIGIN` con el origen público HTTPS de LeeContigo en un archivo de configuración de `leecontigo-beta-salud.service`. El temporizador usa el mismo origen cada cinco minutos. | `sesionHttps` valida el formulario con una cookie sintética. `commitHttps` compara la versión HTTPS con la versión local. El resultado queda en systemd y en el archivo de estado. |
| Restauración aislada | Mensual y antes de cambios de esquema. | Investiga errores de descifrado, identidad, integridad, relaciones o revocación. |

Los resultados de la sonda incluyen estado, hora y latencia por comprobación. El último resultado queda en `~/.local/share/leecontigo/operacion/estado/salud.json`. Un servicio fallido sale con código distinto de cero y queda visible en systemd. El operador de turno debe consultar la cola de fallos; un aviso por mensajería externa requiere un destino autorizado. El monitor privado no consume cuotas de IA, voz o generación.

El servicio de cuentas aplica por cuenta adulta y por ventana de diez minutos 12 consultas de tutor, 24 de ayuda contextual y 24 de narración con hasta 8 000 caracteres. Las respuestas editoriales servidas desde caché quedan fuera de estos límites. Si no se puede reservar cuota, la lectura mantiene las pistas preparadas y la opción de voz del dispositivo. Los contadores vencidos se eliminan en la limpieza periódica de cuentas.

El panel de superadministración y su informe agregado muestran el estado de las seis comprobaciones privadas cuando la última lectura es válida y tiene hasta quince minutos. En una publicación completa, el servicio de cuentas recibe el directorio de estado en modo de solo lectura. El panel distingue una lectura ausente de una desactualizada. El estado del correo confirma qué transporte está configurado y si el autoservicio está habilitado. La comprobación de entrega se realiza aparte.

```sh
systemctl --user list-timers 'leecontigo-beta-*'
systemctl --user --failed
journalctl --user -u leecontigo-beta-salud.service -n 10 --no-pager
systemctl --user start leecontigo-beta-respaldo.service
systemctl --user start leecontigo-beta-simulacro.service
```

Soporte recibe la consulta por el enlace adulto del producto. Registra fecha UTC, ruta, versión, gravedad, código de incidencia y alcance. No incluyas alias de niños, respuestas, archivos, tokens, contraseñas o códigos de invitación en tickets. Para indisponibilidad general atiende primero web, cuentas, espacio de disco y último cambio. Para un problema institucional verifica la membresía y el estado de su licencia.

Ante una posible exposición, detén la función, sesión o acceso afectado; aísla el servicio si el alcance es incierto. Informa al responsable de privacidad y al titular usando los contactos custodiados. Conserva metadatos mínimos bajo acceso restringido, fija el periodo afectado, revoca los accesos comprometidos, corrige la causa y prueba el aislamiento entre espacios antes de reabrir. El responsable determina las comunicaciones y plazos aplicables. Registra causa, alcance confirmado, acciones, hora de recuperación y seguimiento.

## Respaldo cifrado y restauración

El instalador crea tres timers exclusivos de LeeContigo. Las copias se ejecutan a las 00:15 y 12:15 UTC; el primer lunes de cada mes se practica una restauración. Las ejecuciones de calendario persisten tras un reinicio. La copia usa la API online de SQLite y comprueba identificador de aplicación, versión, integridad y claves foráneas antes de publicar el archivo CMS. El cifrado usa AES-256-GCM y RSA-OAEP con SHA-256. El archivo se publica atómicamente y el descifrado requiere un directorio nuevo. [SQLite Online Backup](https://www.sqlite.org/backup.html) · [OpenSSL CMS](https://docs.openssl.org/3.0/man1/openssl-cms/)

Para preparar un host beta nuevo, instala el certificado público y la clave de recuperación en `~/.local/share/leecontigo/operacion/claves/` como `recuperacion.pem` y `recuperacion.key`. La carpeta requiere modo 0700 y la clave 0600. En el piloto, el ensayo automático usa una clave local con esos permisos. El titular debe designar custodio y destino independiente para conservar una copia cifrada y su material de recuperación en dominios de fallo distintos. Las copias del mismo host cubren errores lógicos y fallos de despliegue. Una pérdida completa del disco requiere esa segunda custodia.

Para guardar una copia fuera del host, monta primero un directorio privado en el destino aprobado. Comprueba que el montaje sigue activo y que vive en un equipo o almacenamiento independiente. Usa una copia CMS ya generada. El destino debe permitir enlaces duros para publicar el archivo completo sin reemplazar una versión anterior.

```sh
node operaciones/respaldo.mjs custodiar COPIA.cms DIRECTORIO_MONTADO
```

El comando comprueba el archivo, compara el SHA-256 y devuelve la referencia para el registro de operación. Si la misma copia ya está en custodia, verifica su contenido. Conserva las copias existentes. Registra aparte quién custodia la clave de recuperación. Para ensayar la recuperación fuera del host, usa la copia custodiada en el procedimiento de restauración y arranca el servicio de ensayo en una red aislada.

Ejecuta `bash operaciones/instalar-tareas.sh` con la cuenta operativa. La instalación comprueba la herramienta SQLite y el servicio de usuario, instala únicamente las unidades `leecontigo-beta-*` y ejecuta copia, simulacro y salud antes de habilitar los tres timers. Para reinstalar se reutiliza el material de recuperación. Protege las claves antiguas durante una rotación mientras sobrevivan archivos que las necesiten. Hasta aprobar el plazo de conservación, el instalador preserva las copias existentes y alerta sobre espacio disponible; una depuración requiere identificar los archivos exactos y verificar al menos una copia recuperable dentro de la política aprobada.

Para recuperar el servicio, el operador sigue estos pasos:

1. Contén la incidencia, detén las escrituras de la beta, conserva la base afectada y los archivos WAL/SHM bajo acceso restringido. Anota el último commit, esquema, hora y causa de la elección de respaldo.
2. En almacenamiento autorizado del host de recuperación, ejecuta `node operaciones/respaldo.mjs restaurar COPIA.cms DIRECTORIO_NUEVO CERTIFICADO.pem CLAVE.key`. La operación falla si el directorio ya existe, el archivo fue alterado, la clave no corresponde o SQLite detecta inconsistencias. El primer arranque de ensayo va sin red y con solo ese directorio montado.
3. Migra usando el servicio correspondiente al SHA autorizado. Ejecuta `admin.mjs revoke-restored --confirm` dentro del ensayo con `LEECONTIGO_IDENTITY_DB` apuntando a la copia; así revocas sesiones e invitaciones que podrían haber sido consumidas después del respaldo. Verifica los registros y campos de credenciales temporales que comprueba `tareas-beta.sh simulacro`.
4. Reaplica las bajas, rectificaciones, suspensiones y cambios de permiso posteriores al respaldo desde el registro operativo autorizado. Comprueba los recuentos y valida con los responsables los cambios que no puedan reconstruirse. Si hubo escrituras posteriores, conserva ambas versiones y registra la conciliación.
5. Monta la copia aprobada como volumen persistente del servicio, comprueba salud y acceso con datos ficticios, abre el tráfico y registra tiempo de recuperación y pérdida efectiva. Informa del alcance y la decisión al titular. El objetivo inicial es RPO de 24 horas y RTO de cuatro horas. Un simulacro local cronometrado no mide una recuperación de máquina completa.

## Publicar y mantener la versión

Desde un checkout íntegro y con CI aprobado, obtiene el SHA exacto de `origin/preproducción`. Empaqueta el código Git de ese SHA y calcula su digest. Copia el archivo y `operaciones/publicar-beta.sh` por el SSH autorizado del operador. Revisa los cambios del propio script antes de ejecutarlo. Ejemplo para una terminal POSIX:

```sh
commit=$(git rev-parse origin/preproducción)
git archive --format=tar.gz --output=producto-beta.tar.gz "$commit" -- app components lib public servidor-cuentas operaciones scripts docs package.json package-lock.json next.config.ts next-env.d.ts tsconfig.json
sha256sum producto-beta.tar.gz
# Ya en el servidor beta, con los valores del paso anterior
bash publicar-beta.sh "$commit" producto-beta.tar.gz "$digest" completo
```

Usa `solo-web` cuando el servicio de cuentas, su esquema y el contrato de identidad permanecen idénticos. `completo` prepara la build desde el lockfile, crea una copia cifrada, ensaya la migración sin red y congela brevemente los dos servicios para obtener una copia final. Compara las tablas y las columnas anteriores sin mostrar sus contenidos. En v4 compara el borrado previsto de invitaciones para espacios con licencias anteriores y la revocación de las cuatro credenciales temporales de perfiles con huella activa. También comprueba que los perfiles heredados siguen pendientes de declaración sintética. Cualquier otra diferencia en los datos anteriores detiene la migración. Construye con la imagen Node fijada por digest, conserva los límites y arranca las cuentas con un volumen nuevo. Tras el corte, comprueba la muestra, el acceso, el código estudiantil, el aula de prueba y el worker PDF. En Vercel, ejecuta la comprobación de acceso público con el SHA autorizado. La configuración de Vercel y el nodo OIDC requieren sus propios cambios autorizados.

En GitHub Actions, la compilación aplica las exclusiones de `.vercelignore` antes de construir y restituye los archivos de prueba antes de ejecutar Playwright. Así se comprueban el paquete que recibe Vercel y los recorridos de navegador con bases de ensayo. [Exclusiones de Vercel](https://vercel.com/docs/deployments/vercel-ignore)

El esquema v12 amplía las habilidades y los grados de ayuda de la observación semanal. La migración reconstruye la tabla con la misma clave y el mismo vínculo al perfil. La comparación debe conservar todas las observaciones anteriores antes del corte. El despliegue completo conserva la copia cifrada previa. Si ya hay observaciones nuevas tras el corte, conserva la base v12 y concilia las escrituras antes de cualquier reversión.

Si falla el ensayo, los procesos previos siguen atendiendo. Si falla el corte, el script intenta restaurar los contenedores anteriores. Si la nueva base recibió escrituras, conserva ambas y deja los servicios afectados detenidos para conciliarlas. Código de salida 22 indica ese caso. Tras una salida fallida, conserva primero las evidencias y extrae el motivo del registro operativo. El siguiente intento debe usar una ruta de release nueva; preserva bajo otro nombre la versión fallida y cualquier directorio de ensayo. No reutilices la ruta de una base anterior como destino de extracción.

## Secretos y migración a alojamiento comercial

### Rotar la credencial de OpenRouter

1. Revoca las claves comprometidas en OpenRouter y genera una clave dedicada de LeeContigo. [Claves de OpenRouter](https://openrouter.ai/settings/keys)
2. Guarda la nueva clave como secreto de servidor `OPENROUTER_API_KEY` para Production en el proyecto `novvin/lee-contigo-ia`. Retira las entradas antiguas de `OPENROUTER_API_KEY_N` y `OPENROUTER_API_KEYS` que hayan sido revocadas. Evita copiar el valor a archivos versionados, tickets o registros. [Secretos en Vercel](https://vercel.com/docs/environment-variables/sensitive-environment-variables)
3. Despliega de nuevo y comprueba la ruta de IA con una sesión adulta y contenido ficticio. Registra el resultado sin incluir la clave ni el contenido de la solicitud. Las claves adicionales comparten los límites de la cuenta. El respaldo de OpenRouter admite solo modelos gratuitos. [Límites de OpenRouter](https://openrouter.ai/docs/api_reference/limits)

Para incorporar un lote sin reemplazar la configuración anterior, guarda una lista JSON como secreto de Production `OPENROUTER_API_KEYS_ADDITIONAL`. El servidor sigue probando primero las credenciales anteriores y descarta las repetidas entre los dos lotes y las entradas individuales. Verifica la autenticación con el proveedor antes de incorporar las claves. [Identificar la clave actual en OpenRouter](https://openrouter.ai/docs/api/api-reference/api-keys/get-current-api-key)

### Secretos de infraestructura

La cuenta de servicio tiene acceso a sus volúmenes y env privados. Revisa modo 0600 de los archivos de secretos y 0700 de su carpeta. En el diseño actual el grupo Docker tiene control operativo amplio del host; limita y revisa su pertenencia. Los procesos web, cuentas y puente se ejecutan sin privilegios de root y con sistema de archivos de solo lectura salvo sus montajes imprescindibles. El puente usa la clave del servicio únicamente en el host. Mantén el token compartido fuera de Vercel, telemetría, tickets y repositorio. Una rotación exige actualizar coordinadamente cuentas, web privada y puente; valida el camino privado y OIDC con una sesión sintética. Ante compromiso, verifica también los permisos del proyecto Vercel y del nodo dedicado.

Para una migración comercial, el titular selecciona alojamiento autorizado con volumen persistente, ubicación y condiciones adecuadas. Acuerda responsable, retención, destino independiente, custodia y conectividad antes de copiar información. Vercel documenta Hobby para uso personal no comercial; la titularidad de un alias público no acredita un plan comercial. El operador compara requisitos, exporta el mismo SHA y lockfile, prepara las variables privadas y realiza un ensayo cifrado en destino sin red. Compara contenido y mide duración antes de reservar el corte. La fase final usa congelación de escrituras, copia definitiva, migración y reversión coordinada como en el entorno beta. Las contrataciones, cambios de facturación y apertura de tráfico comercial requieren autorización del titular. [Condiciones de Hobby](https://vercel.com/docs/plans/hobby)

## Paso de beta a operación comercial

Cada revisión anota en el registro operativo privado quién comprobó el criterio, cuándo y con qué evidencia. Los expedientes de autorización, los datos de los centros y los secretos permanecen en sus canales autorizados. La rama y el despliegue pueden estar listos para probar mientras haya decisiones pendientes.

| Criterio | Evidencia para cerrar el punto | Quién lo confirma |
| --- | --- | --- |
| Misma versión en GitHub y Vercel | CI aprobado para el SHA, sonda del alias con ese SHA, inicio de sesión y ruta de colegio probados con cuentas ficticias. Probar el despliegue anterior como destino de reversión antes de ampliar el acceso. | Operación |
| Entrega de correo adulto | Confirmación y recuperación con buzones de prueba autorizados. Revisar entrega, caducidad, reutilización y continuidad por soporte. Identificar remitente, servicio y responsable de la bandeja. | Operación y soporte |
| Aviso y derechos | Completar `LEECONTIGO_PRIVACY_CONTROLLER_NAME` y `LEECONTIGO_PRIVACY_CONTROLLER_ADDRESS` con los datos públicos del titular. Validar canal de derechos, destinatarios, transferencias y plazos antes de publicar el aviso aplicable. Tramitar la inscripción del banco según corresponda. [Reglamento peruano, art. 6](https://cdn.www.gob.pe/uploads/document/file/7568330/6426760-decreto-supremo-n-016-2024-jus-reglamento-de-la-ley-n-29733-ley-de-proteccion-de-datos-personales-publicado-nov-2024.pdf#page=6) · [Trámite ante la ANPD](https://www.gob.pe/8060-inscribir-banco-de-datos-en-el-registro-nacional-de-proteccion-de-datos-personales) | Titular y responsable de privacidad |
| Alumnado real | Mantener el alta real apagada en la beta pública. Para un piloto familiar, aprobar el aviso, el método de verificación, la evidencia de representación, los permisos y la retirada. Los centros siguen usando perfiles ficticios mientras se define su procedimiento institucional. [Aprobación, emisión de códigos y retirada](derechos-y-conservacion.md#aprobación-para-un-piloto-familiar-en-perú) | Titular y responsable de privacidad |
| Alojamiento y recuperación | Confirmar términos de uso comercial del alojamiento y capacidad de la ruta de cuentas. Designar custodio y guardar una copia cifrada fuera del host. Ensayar en una máquina independiente que se puede restaurar y volver a servir. [Uso comercial de Vercel](https://vercel.com/docs/limits/fair-use-guidelines#commercial-usage) · [Límites de Tailscale Funnel](https://tailscale.com/docs/features/tailscale-funnel#requirements-and-limitations) | Titular y operación |
| Cobros y licencias de contenido | Validar derechos para el catálogo y la narración. Confirmar comercio y facturación. Ensayar conciliación, renovación, cancelación y devolución en la pasarela antes de aceptar cargos reales. El simulador sirve para comprobar precios y plazas. | Titular y administración |

## Evidencia operacional del ensayo

Ejecuta `node --experimental-strip-types --test tests/identity-load.test.ts` para ensayar el inicio de una jornada escolar contra el servicio HTTP real. Cada prueba abre una base desechable, usa cuentas ficticias y escucha únicamente en loopback. El servicio procesa dos contraseñas en paralelo y admite ocho solicitudes en espera durante un máximo de 3,5 segundos. El ensayo exige que ocho docentes puedan entrar a la vez y que las sesiones activas sigan disponibles durante un pico de 56 peticiones. También verifica el avance de 25 lectores, 250 consultas de vigencia y un doble envío por lector. Los tiempos que imprime corresponden al host del ensayo.

La prueba `recuperacion-lectura` corta una vez el envío desde Chromium. Confirma que la opción sigue seleccionada, que el lector puede reintentar y que el adulto ve el resultado en el informe. Se ejecuta con `npm run test:cuenta`.

El contenedor de cuentas y el laboratorio de restauración tienen `/tmp` escribible mediante `tmpfs`. SQLite lo usa para archivos de trabajo de operaciones como la revocación y la baja. La prueba de carga termina con la baja de la titular ficticia y comprueba que se cierren el acceso adulto y las 25 sesiones de lectores.

El mismo archivo incluye una carga sostenida de seis colegios con docentes y 25 lectores ficticios por centro. Intercala consultas de vigencia, lecturas, respuestas y reenvíos, talleres e informes de grupo. La copia intermedia se abre por separado para verificar integridad y relaciones. El ensayo comprueba los 600 resultados de lectura, los 150 talleres y la separación de los materiales por colegio. Utiliza una base desechable propia, sin correo ni servicios externos. Para reproducir la sesión de cinco minutos en Linux:

```sh
LEECONTIGO_LOAD_SECONDS=300 node --experimental-strip-types --test --test-name-pattern='carga sostenida' tests/identity-load.test.ts
```

El ensayo de contención comprueba que la consulta de vigencia y el informe docente puedan leer datos confirmados mientras otra conexión tiene una transacción de escritura abierta. Las operaciones de guardar conservan su transacción de escritura, incluidas las comprobaciones de plazas y permisos.

Para ensayar una jornada con más colegios, ajusta `LEECONTIGO_LOAD_SCHOOLS`. Cada colegio añade 25 lectores. La preparación de las invitaciones se reparte en ventanas simuladas. Los grupos entran en tandas y luego se solapan durante todo el tramo cronometrado con tiempo real. El informe mide los accesos, la vigencia, el guardado y los informes docentes. El laboratorio admite hasta 48 colegios y 20 minutos por ejecución. El alcance se limita a la API de cuentas en loopback.

```sh
LEECONTIGO_LOAD_SCHOOLS=24 LEECONTIGO_LOAD_SECONDS=720 node --experimental-strip-types --test --test-name-pattern='carga sostenida' tests/identity-load.test.ts
```

Para medir el servicio con su propio límite de un núcleo y 256 MiB, ejecuta `bash operaciones/ensayar-carga.sh 24 720` en el host de ensayos con la imagen fijada ya instalada. Docker aísla la red del laboratorio y reserva otros recursos al generador de peticiones.

El laboratorio registra el máximo de conexiones activas y los rechazos por saturación del listener. El servicio interno de cuentas limita el total a 192 conexiones. La medición directa del servicio no incluye el puente de Vercel ni el navegador.

Los accesos correctos consumen su código una vez. Los intentos fallidos tienen su propio límite de espera. La regresión comprueba el acceso con un código vigente cuando ese límite ya se alcanzó y comprueba que un código consumido siga rechazándose.

Las respuestas y el cierre de talleres pueden compartir una transacción de hasta 24 solicitudes y una espera de agrupación de 8 ms. Cada acción conserva el control de permisos, intentos y duplicados. El servidor responde después de confirmar la transacción. Un error de validación solo rechaza la solicitud correspondiente. Un fallo de SQLite cancela todo el lote para que ninguna respuesta confirme un guardado incompleto.

La versión 18 añade las observaciones de localización de pistas en una tabla nueva. Las marcas previas siguen siendo observaciones de la explicación. La publicación completa ensaya la migración en una copia restaurada y verifica que la tabla nueva empiece vacía y que los registros anteriores conserven su contenido. El servicio de cuentas y las tareas de respaldo deben usar la versión que acepta la nueva tabla. La publicación conserva la copia anterior y detiene la reversión automática si la base nueva recibió escrituras que requieren conciliarse.

El 3 de diciembre de 2026 a las 23:17 UTC se verificaron en el servidor beta los tres timers y el primer archivo cifrado de la base v3, de 266 860 bytes y modo 0600. La restauración en un directorio independiente, revocación en contenedor sin red y verificación de integridad y relaciones finalizaron en 1 segundo. La sonda privada pasó seis comprobaciones y la consulta de Vercel con una sesión sintética pasó la séptima. En una base de pruebas, seis procesos intentaron la misma concesión y registraron una sola licencia y un evento. Una carga sintética local de 48 solicitudes HTTP simultáneas combinó 24 lecturas de sesión con 24 creaciones idempotentes de un espacio. Pasaron 48 de 48 con p95 de 237 ms en esa ejecución; ese dato no constituye un compromiso de capacidad para un colegio. La prueba criptográfica también rechazó un archivo alterado y la restauración sobre un destino existente. Repite las pruebas con `node --experimental-strip-types --test tests/operaciones-beta.test.ts`. El informe de cierre distingue esa evidencia de la aprobación legal y comercial y de la recuperación frente a pérdida física del host.
