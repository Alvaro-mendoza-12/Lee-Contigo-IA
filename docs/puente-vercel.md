# Identidad de Vercel para LeeContigo

Las funciones del proyecto `novvin/lee-contigo-ia` pueden usar un token OIDC de Vercel para llamar al servicio de cuentas. Los identificadores de Vercel designan al equipo que despliega el software. Las cuentas adultas, sus sesiones y los perfiles de lectura pertenecen a la base propia de LeeContigo.

## Contrato entre las funciones y el servidor

Una función de producción obtiene el token mediante `getVercelOidcToken({ audience: "urn:leecontigo:identidad:produccion" })` en el servidor. Lo envía en `Authorization: Bearer <OIDC>` con el JSON de la operación. Las credenciales de los adultos y estudiantes viajan dentro del cuerpo, según el contrato del servicio de cuentas. Vercel documenta el intercambio de audiencia y los claims de equipo, proyecto y entorno. [Referencia OIDC de Vercel](https://vercel.com/docs/oidc/reference)

El puente permite `POST` a las rutas exactas `/v1/register`, `/v1/recover`, `/v1/login`, `/v1/session`, `/v1/logout`, `/v1/enroll`, `/v1/workspace` y `/v1/learning`. Acepta JSON de hasta 4 KiB o 64 KiB para el aula. Tras verificar la identidad, crea una solicitud nueva al servicio de cuentas con su credencial local. La respuesta conserva los estados, los cuerpos JSON válidos del servicio y el plazo de reintento de un 429. Una identidad de despliegue rechazada recibe 401; una dependencia indisponible devuelve 503.

El emisor fijo es `https://oidc.vercel.com/novvin`. Sus claves públicas se obtienen por HTTPS en `/novvin/.well-known/jwks`, con verificación RS256. Se exige audiencia exclusiva, asunto `owner:novvin:project:lee-contigo-ia:environment:production`, nombres, identificadores estables y entorno de producción exactos. El servicio comprueba `iat`, `nbf` y `exp`. La ventana máxima corresponde a las dos horas de las funciones de producción, con 30 segundos de tolerancia para relojes adelantados. La expiración se comprueba en cada solicitud. Mantén el reloj del servidor sincronizado. [Discovery del emisor](https://oidc.vercel.com/novvin/.well-known/openid-configuration) · [Duración y claims](https://vercel.com/docs/oidc/reference)

## Operación privada

El proceso usa Node 24 o posterior y funciona de forma independiente del servicio de cuentas. Para habilitarlo, el operador proporciona estas variables exclusivamente al proceso del puente.

| Variable                           | Valor                                                                                        |
| ---------------------------------- | -------------------------------------------------------------------------------------------- |
| `LEECONTIGO_VERCEL_BRIDGE_ENABLED` | `1` para iniciar.                                                                            |
| `LEECONTIGO_VERCEL_TEAM_ID`        | ID estable del equipo propietario, con prefijo `team_`, verificado en los ajustes de Vercel. |
| `LEECONTIGO_VERCEL_PROJECT_ID`     | ID estable del proyecto, con prefijo `prj_`, verificado en su configuración.                 |
| `LEECONTIGO_IDENTITY_TOKEN`        | Secreto local de 64 dígitos hexadecimales que ya utiliza el servicio de cuentas.             |

Inicia `node servidor-cuentas/vercel-bridge.mjs` desde la raíz de la versión verificada. Escucha en `127.0.0.1:4791` y usa el servicio de cuentas en `127.0.0.1:4782`. En contenedores, comparte el espacio de red de ambos procesos o la red del host para que esas dos direcciones correspondan a los servicios correctos. El proceso necesita conexión HTTPS saliente al emisor para descargar las claves públicas. La caché dura cinco minutos y las descargas por cambio de clave se agrupan, con un mínimo de 30 segundos entre intentos. Una caché vencida requiere renovar las claves para admitir solicitudes.

Ante una decisión de publicación, dirige el origen HTTPS dedicado de LeeContigo al **puerto 4791**. La rama incluye la dirección pública del nodo vinculada al ID exacto del proyecto. Solo se usa en Production. Para rotarla, configura la variable de servidor `LEECONTIGO_VERCEL_IDENTITY_ORIGIN` con el nuevo origen HTTPS y despliega `preproducción`. El valor `disabled` deshabilita el acceso público tras un despliegue. Para interrumpirlo inmediatamente, detén la entrada del nodo. El SDK obtiene una identidad temporal en cada petición y usa el dominio público del proyecto para verificar el origen de los formularios. La clave del servicio permanece en el host. La selección de audiencia y la verificación de IDs excluyen las funciones de preview y desarrollo. El modo privado anterior puede seguir comunicándose por loopback con el servicio de cuentas.

## Comprobación y retirada

Ejecuta `node --experimental-strip-types --test tests/vercel-bridge.test.ts` con claves sintéticas. Las pruebas ejercitan firma RSA, sustitución del contenido, límites de tiempo, permisos del proyecto, rotación de claves, errores de red y el recorrido HTTP. Para una prueba operativa autorizada de extremo a extremo, una función de producción puede consultar `/v1/session` con un identificador de sesión sintético válido en formato. La respuesta esperada es `401 invalid_credentials`. Un `401 unauthorized_service` indica rechazo de la identidad OIDC en el puente. Ambas respuestas permiten comprobar el recorrido sin crear cuentas ni enviar mensajes.

Para retirar el acceso, desactiva la ruta HTTPS dedicada y detén el proceso del puente. Conserva el servicio de cuentas y sus datos bajo la configuración privada.
