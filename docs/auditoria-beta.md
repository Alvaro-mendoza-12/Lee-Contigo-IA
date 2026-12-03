# Auditoría para abrir la beta de LeeContigo

3 de diciembre de 2026 · Rama `preproducción` · Base `f420091` de `mejoras`

**Decisión de lanzamiento.** La biblioteca, la guía, los planes de muestra y la propuesta para centros están publicados en el proyecto de LeeContigo del equipo Novvin. Se verificaron biblioteca y planes desde Internet sin sesión de Vercel. La web usa un nodo Tailscale dedicado y la identidad OIDC del proyecto para acceder al servicio privado de cuentas. El nodo respondió desde Internet y rechazó peticiones anónimas. Las invitaciones del piloto se tramitan mediante soporte. Antes de cobrar, confirmar licencias, tratamiento de datos y costos. El [plan de mercado](mercado-beta.md) y su [modelo de rentabilidad](rentabilidad-beta.xlsx) fijan el precio piloto, las hipótesis de renovación y el criterio de continuidad.

## Qué se puede usar

| Situación | Qué ocurre en la beta |
| --- | --- |
| Un niño visita la biblioteca | Puede elegir un cuento disponible, leer en dos niveles según sus desbloqueos, pedir pistas editoriales y practicar comprensión. Puede escuchar con la síntesis de su dispositivo si está disponible. |
| Una familia retoma el cuento | La guía lee el marcador de este navegador. Permite volver al pasaje o conversar sobre una lectura terminada. Al elegir «Buscar pistas», el lector invita a justificar la respuesta con el texto. |
| Entra una persona adulta invitada | Activa su cuenta propia de LeeContigo con un código de un solo uso. Los servicios externos de texto, ilustración y voz comprueban la sesión adulta en el servidor. Crear un cuento sigue requiriendo revisar la idea. |
| Se cierra la sesión en un equipo compartido | Se revoca la sesión en el servicio de cuentas y se quita la cookie del navegador. Los libros, puntos y marcadores siguen siendo compartidos por ese perfil de navegador. Pueden borrarse desde Mis libros y los ajustes de progreso. |
| Se agota una cuota o se cae un proveedor | Las pistas preparadas y la lectura del catálogo siguen disponibles. En creación, la indisponibilidad de la revisión de seguridad impide entregar un cuento generado. Los dibujos vectoriales sirven de respaldo a las imágenes. |

## Hallazgos que condicionan la salida

| Prioridad | Hallazgo y evidencia | Responsable y criterio de cierre |
| --- | --- | --- |
| Publicación verificada | El entorno Production de Novvin sigue la rama `preproducción` y sirve la beta en su alias HTTPS. Un navegador sin sesión puede acceder a la biblioteca y a los planes. | Tras un cambio, contrastar el SHA en el panel y comprobar la biblioteca, la muestra de pago y el estado de la cuenta desde fuera. [Beta pública](https://lee-contigo-ia-tau.vercel.app) · [Panel del proyecto](https://vercel.com/novvin/lee-contigo-ia) |
| Antes de invitar | El servicio independiente de cuentas se instaló con Node 24, un directorio persistente exclusivo y escucha privada en loopback. El puente OIDC en el puerto local 4791 une la web pública con la API privada. | La migración conservó los datos y dejó un respaldo verificado. Al rotar el nodo o el proyecto, verificar alta, recuperación, acceso y cierre desde el alias público. [Guía del servicio de cuentas](cuentas-beta.md) |
| Antes de recoger datos de familias | La cuenta corresponde al adulto. La declaración de mayoría de edad acredita lo que declara quien entra. No verifica identidad legal, parentesco o consentimiento del tutor. La idea libre puede contener datos pese a los filtros. | Responsable de privacidad e institución delimitan los datos del piloto, nombre y contacto del responsable, canal de derechos, retención y transferencias a encargados. En Perú, revisar consentimiento y verificación cuando se traten datos de menores de 14 años en servicios digitales. [Reglamento de la Ley 29733, art. 25](https://www.gob.pe/institucion/anpd/normas-legales/6554453-16-2024-jus) |
| Antes de cobrar | El plan contratado de hosting y los derechos comerciales de narración y de los recursos del catálogo requieren confirmación. | Operación verifica facturación y licencia de cada proveedor habilitado. Puede ofrecer el catálogo con voz del dispositivo y dejar ElevenLabs desactivado. [Vercel Hobby](https://vercel.com/docs/plans/hobby) · [Planes de ElevenLabs](https://elevenlabs.io/pricing) · [Licencias del repositorio](../licencias/README.md) |
| Durante el piloto | Los límites de texto, imágenes y voz se calculan por cuenta adulta y por instancia. Varios procesos pueden admitir más consumo agregado, incluso ante fallos de proveedor. | Operación usa un grupo de invitación acotado y comprueba un techo de gasto con sus proveedores. Antes de ampliar, implementar cuotas compartidas y medir costo por aula con facturas, reintentos y minutos de soporte. |
| Antes de ampliar | Los marcadores y XP describen actividad en un navegador compartido. No se ha medido aprendizaje, retención comercial ni accesibilidad con niños en dispositivos físicos. | Un docente revisa las historias y pistas elegidas. El piloto observa comprensión a partir de una explicación oral y recoge totales por aula. Probar lectores de pantalla, móviles de gama baja y conexión escolar. |
| Atención a familias | «Esta pista necesita revisión» permite apartar la pista localmente. No abre un caso al equipo. | Acordar con cada centro un contacto adulto verificable para reportar cuento, página e incidencia. Evitar pedir nombres o respuestas infantiles en el reporte. |

## Cómo activar cuentas y consultas del piloto

1. Desplegar el servicio propio con una base y un secreto exclusivos de LeeContigo. La [guía de cuentas](cuentas-beta.md) detalla configuración, invitaciones de un solo uso, recuperación, revocación y baja de adultos.
2. El piloto usa `https://lee-contigo-ia-tau.vercel.app`. Configurar el origen de la web, el origen del servicio de identidad y la credencial entre servicios en los secretos de ese entorno. Si web y servicio se alojan juntos, el servicio puede escuchar solo en la interfaz local. Si se alojan separados, la web necesita una ruta de servidor a servidor con TLS hacia ese destino.
3. Abrir una invitación de prueba desde un navegador limpio. Comprobar registro, acceso, generación autorizada con presupuesto limitado, recuperación, cierre y rechazo de la antigua sesión. Comprobar también que la biblioteca funciona durante una caída del servicio de cuentas.
4. Usar el buzón adulto administracion@novvinapp.com para atender consultas de colegios. En `/colegios`, el centro puede calcular el importe, imprimir su propuesta y, cuando existe buzón, abrir un borrador de correo. Registrar por separado las propuestas entregadas, pedidos pagados y renovaciones en el piloto. El presupuesto en pantalla no representa una venta.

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

La prueba integrada levanta Next y el servicio real de identidad de LeeContigo con una base SQLite de prueba. Comprueba el recorrido de la cuenta y la autorización de la API. Las pruebas de visitante comprueban pistas editoriales y el rechazo de generación, voz e imágenes sin sesión. Las de acompañamiento siguen un cuento hasta su marcador y vuelven tras terminarlo. El análisis de dependencias productivas con `npm audit --omit=dev` devolvió cero avisos conocidos en esta revisión. El gasto real de proveedores y la calidad pedagógica requieren observación durante el piloto.
