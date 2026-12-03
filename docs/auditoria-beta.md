# Auditoría para abrir la beta de LeeContigo

3 de diciembre de 2026 · Rama `preproducción` · Base `f420091` de `mejoras`

**Decisión de lanzamiento.** La biblioteca y la guía están listas para una demostración local. Para invitar a familias a la web hacen falta un alojamiento accesible, el alta del dominio en Novvin y una prueba con una cuenta adulta invitada. Para cobrar por el piloto también hay que confirmar licencias, condiciones de tratamiento de datos y costo real por aula. El [plan de mercado](mercado-beta.md) define qué se ofrecerá y cómo decidir si merece una segunda venta.

## Qué se puede usar

| Situación | Qué ocurre en la beta |
| --- | --- |
| Un niño visita la biblioteca | Puede elegir un cuento disponible, leer en dos niveles según sus desbloqueos, pedir pistas editoriales y practicar comprensión. Puede escuchar con la síntesis de su dispositivo si está disponible. |
| Una familia retoma el cuento | La guía lee el marcador de este navegador. Permite volver al pasaje o conversar sobre una lectura terminada. Al elegir «Buscar pistas», el lector invita a justificar la respuesta con el texto. |
| Entra una persona adulta invitada | LeeContigo verifica la cuenta Novvin y su segundo factor cuando corresponde. Los servicios externos de texto, ilustración y voz comprueban la sesión adulta en el servidor. Crear un cuento sigue requiriendo revisar la idea. |
| Se cierra la sesión en un equipo compartido | Se retira la cookie del navegador. Los libros, puntos y marcadores siguen siendo compartidos por ese perfil de navegador. Pueden borrarse desde la biblioteca y los ajustes correspondientes. |
| Se agota una cuota o se cae un proveedor | Las pistas preparadas y la lectura del catálogo siguen disponibles. En creación, la indisponibilidad de la revisión de seguridad impide entregar un cuento generado. Los dibujos vectoriales sirven de respaldo a las imágenes. |

## Hallazgos que condicionan la salida

| Prioridad | Hallazgo y evidencia | Responsable y criterio de cierre |
| --- | --- | --- |
| Antes de invitar | La URL pública devolvió HTTP 402 con `DEPLOYMENT_DISABLED` en `/acompanar`. La vista previa anterior de `mejoras` también lo devolvió pese a figurar como `READY`. La respuesta HTTP no identifica la causa. | Operación revisa el proyecto en el alojamiento. Comprobar desde fuera que inicio, biblioteca y cuenta devuelven la aplicación del commit previsto. [Estado público del proyecto](https://lee-contigo-ia.vercel.app/acompanar) |
| Antes de invitar | El Funnel de Lightgif/Novvin respondió 200 en `/ready`. El preflight de `/v1/auth/login` para el dominio actual de LeeContigo devolvió 204 sin permitir ese origen. El origen oficial de Novvin sí recibió la cabecera. | Administración de Novvin autoriza el origen HTTPS exacto del piloto y operación carga las invitaciones. Completar entrada, segundo factor si aplica, salida y rechazo posterior con una cuenta de prueba del operador. |
| Antes de recoger datos de familias | La cuenta corresponde al adulto. La declaración de mayoría de edad acredita lo que declara quien entra. No verifica identidad legal, parentesco o consentimiento del tutor. La idea libre puede contener datos pese a los filtros. | Responsable de privacidad e institución delimitan los datos del piloto, nombre y contacto del responsable, canal de derechos, retención y transferencias a encargados. En Perú, revisar consentimiento y verificación cuando se traten datos de menores de 14 años en servicios digitales. [Reglamento de la Ley 29733, art. 25](https://www.gob.pe/institucion/anpd/normas-legales/6554453-16-2024-jus) |
| Antes de cobrar | El plan contratado de hosting y los derechos comerciales de narración y de los recursos del catálogo requieren confirmación. | Operación verifica facturación y licencia de cada proveedor habilitado. Puede ofrecer el catálogo con voz del dispositivo y dejar ElevenLabs desactivado. [Vercel Hobby](https://vercel.com/docs/plans/hobby) · [Planes de ElevenLabs](https://elevenlabs.io/pricing) · [Licencias del repositorio](../licencias/README.md) |
| Durante el piloto | Los límites de texto, imágenes y voz se calculan por cuenta adulta y por instancia. Varios procesos pueden admitir más consumo agregado, incluso ante fallos de proveedor. | Operación usa un grupo de invitación acotado y comprueba un techo de gasto con sus proveedores. Antes de ampliar, implementar cuotas compartidas y medir costo por aula con facturas, reintentos y minutos de soporte. |
| Antes de ampliar | Los marcadores y XP describen actividad en un navegador compartido. No se ha medido aprendizaje, retención comercial ni accesibilidad con niños en dispositivos físicos. | Un docente revisa las historias y pistas elegidas. El piloto observa comprensión a partir de una explicación oral y recoge totales por aula. Probar lectores de pantalla, móviles de gama baja y conexión escolar. |
| Atención a familias | «Esta pista necesita revisión» permite apartar la pista localmente. No abre un caso al equipo. | Acordar con cada centro un contacto adulto verificable para reportar cuento, página e incidencia. Evitar pedir nombres o respuestas infantiles en el reporte. |

## Cómo activar la cuenta en un despliegue de la rama

1. Asignar una URL HTTPS estable al despliegue del piloto. Comprobar que sirve esta rama. En el proyecto de Lightgif, las referencias operativas son `docs/oficial/03-backend-mini-pc.md` y `docs/oficial/06-operaciones-runbook.md`. Usar el origen HTTPS del Funnel que sirve la API de Novvin. Un host público como Vercel necesita llegar a ese origen desde su propio entorno.
2. Añadir el origen **exacto** de la web al listado existente `CORS_ORIGIN` de Novvin, conservando los demás clientes. Aplicar el cambio según el procedimiento de ese servicio. Usar el dominio fijo del piloto bajo control del operador, sin comodines de vista previa. La web de LeeContigo recibe las credenciales del adulto en este diseño, por lo que el dominio y su despliegue forman parte del perímetro de confianza.
3. En el almacén de secretos del entorno de esta rama, configurar las cuatro variables de [.env.example](../.env.example). `LEECONTIGO_AUTH_ORIGIN` identifica al servidor de Novvin y `LEECONTIGO_APP_ORIGIN` identifica a LeeContigo. `LEECONTIGO_SESSION_SECRET` es una clave propia aleatoria de 32 bytes en hexadecimal. `LEECONTIGO_BETA_INVITATIONS` contiene los correos de los adultos invitados. Vacío cierra el acceso. El valor único `*` abre el acceso a cualquier cuenta Novvin que declare mayoría de edad.
4. Volver a desplegar tras cargar las variables. Verificar que el preflight para la web de la beta devuelve su origen en `Access-Control-Allow-Origin` y completar la prueba real. En caso de incidencia, retirar las invitaciones o rotar la clave y aplicar la configuración en todas las instancias. Los cambios de lista o de clave invalidan las sesiones propias anteriores. Para regresar al catálogo público se puede dejar el acceso adulto cerrado.

**Contrato comprobado en el código de Novvin.** LeeContigo realiza el inicio con `POST /v1/auth/login`, el origen canónico y la cabecera `X-Novvin-Web-Session: web-v1`. Procesa el desafío de segundo factor y cierra la sesión web temporal con `DELETE /v1/auth/web-session`. Solo tras confirmarse la revocación emite su cookie de 30 minutos, `HttpOnly`, `SameSite=Lax` y `Secure` en HTTPS. En el navegador de LeeContigo no se instalan cookies ni tokens sociales de Novvin. La recuperación y el alta de la cuenta de adulto corresponden a Novvin.

La cookie propia es firmada y contiene un identificador seudónimo y la caducidad. Cerrar sesión elimina la copia de ese navegador. Una copia previa podría seguir siendo válida hasta caducar o hasta que se invalide la configuración. Para una expansión que requiera bajas individuales inmediatas, conviene añadir revocación por sesión o federación con un cliente exclusivo de LeeContigo.

## Cómo reproducir las comprobaciones

Tras instalar las dependencias fijadas en el lockfile y Chromium, ejecutar desde la raíz:

```sh
npm ci
npx playwright install chromium
npm run lint
npm run typecheck
npm test
npm run build
npm run test:e2e
npm run test:cuenta
npm audit --omit=dev
```

La prueba de cuenta usa dos servicios de bucle local y datos ficticios. Comprueba el desafío de segundo factor, la cookie, la persistencia tras recargar y la autorización de la API antes y después de salir. El recorrido de visitante comprueba los respaldos editoriales y el rechazo de generación, voz e imágenes sin sesión. Las pruebas de acompañamiento siguen un cuento hasta su marcador, comprueban la pregunta de evidencia y vuelven tras terminarlo. El análisis de dependencias productivas con `npm audit --omit=dev` devolvió cero avisos conocidos en esta revisión. El estado de los proveedores de IA y la generación con cuota comercial requieren una prueba separada con la configuración del piloto.
