# Auditoría para abrir la beta de LeeContigo

3 de diciembre de 2026 · Rama `preproducción` · Beta pública

La portada, los planes de muestra y la propuesta para centros son públicos. La biblioteca, los cuentos completos, el taller y los paneles verifican el acceso en el servidor. La web usa un nodo Tailscale exclusivo de LeeContigo y la identidad OIDC de su proyecto en Vercel para consultar el servicio privado de cuentas. Los precios y la rentabilidad siguen siendo hipótesis de la beta. [Análisis de negocio y precios](negocio-empresarial.md) · [Modelo de rentabilidad](modelo-empresarial.html)

## Qué se puede usar

| Situación | Qué ocurre en la beta |
| --- | --- |
| Una persona entra a leer | «Comenzar» abre la biblioteca si ya hay una sesión válida y pide iniciar sesión en una visita nueva. Allí se puede elegir un cuento, leer en dos niveles según los desbloqueos y practicar comprensión. El código de estudiante abre las lecturas de su perfil de prueba. |
| Una familia retoma el cuento | La guía lee el marcador de este navegador. Permite volver al pasaje o conversar sobre una lectura terminada. Al elegir «Buscar pistas», el lector invita a justificar la respuesta con el texto. |
| Entra una persona adulta | Puede abrir un espacio Personal, Familia o Institución. Las invitaciones entre cuentas requieren correo verificado. Los servicios de texto, ilustración y voz comprueban la sesión y los permisos en el servidor. |
| Se cierra la sesión en un equipo compartido | Se revoca la sesión y se elimina la cookie del navegador. El navegador puede conservar marcadores y puntos asociados a su cuenta o perfil. El regreso al catálogo privado requiere una sesión válida. |
| Se agota una cuota o se cae un proveedor | Las pistas preparadas y la lectura del catálogo siguen disponibles. En creación, la indisponibilidad de la revisión de seguridad impide entregar un cuento generado. Los dibujos vectoriales sirven de respaldo a las imágenes. |

## Hallazgos que condicionan la salida

| Prioridad | Hallazgo y evidencia | Responsable y criterio de cierre |
| --- | --- | --- |
| Publicación | El entorno Production de Novvin sigue la rama `preproducción` y sirve la beta en su alias HTTPS. | Tras un cambio, contrastar el SHA en el panel, abrir «Visit» y comprobar el recorrido desde «Comenzar» en un navegador limpio. [Beta pública](https://lee-contigo-ia-tau.vercel.app) · [Panel del proyecto](https://vercel.com/novvin/lee-contigo-ia) |
| Antes de invitar | El servicio independiente de cuentas se instaló con Node 24, un directorio persistente exclusivo y escucha privada en loopback. El puente OIDC en el puerto local 4791 une la web pública con la API privada. | La migración conservó los datos y dejó un respaldo verificado. Al rotar el nodo o el proyecto, verificar alta, recuperación, acceso y cierre desde el alias público. [Guía del servicio de cuentas](cuentas-beta.md) |
| Antes de incorporar menores reales | Los perfiles de estudiante del aula son ficticios. La declaración de mayoría de edad corresponde a quien abre la cuenta adulta. | Identificar al responsable, verificar la autorización correspondiente y definir canal de derechos, retención y encargados antes de tratar datos de menores. En Perú aplica el artículo 25 del reglamento para servicios digitales dirigidos a menores de 14 años. [Reglamento de la Ley 29733, art. 25](https://cdn.www.gob.pe/uploads/document/file/7568330/6426760-decreto-supremo-n-016-2024-jus-reglamento-de-la-ley-n-29733-ley-de-proteccion-de-datos-personales-publicado-nov-2024.pdf#page=8) |
| Antes de incorporar colegios a escala | La beta admite verificación de correo y recuperación asistidas. La operación del piloto puede ensayar un grupo, docentes y códigos de estudiantes en una base ficticia. | Configurar la entrega verificable de correos y probar invitación, recuperación y revocación con cuentas de ensayo. [Registro y recuperación](registro-directo.md) · [Ensayo del colegio](incorporacion-colegios.md) |
| Antes del uso comercial | Los botones de pago son de muestra. El laboratorio de licencias puede simular una compra en una base aislada con constancia no fiscal. El plan Hobby de Vercel se limita a uso no comercial. | Contratar un alojamiento apto para uso comercial, comprobar los derechos de narración y catálogo, habilitar una pasarela y verificar conciliación, cancelación, devolución y comprobante fiscal antes de aceptar dinero. [Uso comercial de Vercel](https://vercel.com/docs/limits/fair-use-guidelines#commercial-usage) · [Licencias del repositorio](../licencias/README.md) |
| Durante el piloto | Los límites de texto, imágenes y voz se calculan por cuenta adulta y por instancia. Varios procesos pueden admitir más consumo agregado, incluso ante fallos de proveedor. | Operación usa un grupo de invitación acotado y comprueba un techo de gasto con sus proveedores. Antes de ampliar, implementar cuotas compartidas y medir costo por aula con facturas, reintentos y minutos de soporte. |
| Antes de ampliar | Los marcadores y XP describen actividad en un navegador compartido. No se ha medido aprendizaje, retención comercial ni accesibilidad con niños en dispositivos físicos. | Un docente revisa las historias y pistas elegidas. El piloto observa comprensión a partir de una explicación oral y recoge totales por aula. Probar lectores de pantalla, móviles de gama baja y conexión escolar. |
| Atención a familias | «Esta pista necesita revisión» permite apartar la pista localmente. No abre un caso al equipo. | Acordar con cada centro un contacto adulto verificable para reportar cuento, página e incidencia. Evitar pedir nombres o respuestas infantiles en el reporte. |

## Cómo activar cuentas y consultas del piloto

1. Desplegar el servicio propio con una base y un secreto exclusivos de LeeContigo. La [guía de cuentas](cuentas-beta.md) detalla configuración, invitaciones de un solo uso, recuperación, revocación y baja de adultos.
2. El piloto usa `https://lee-contigo-ia-tau.vercel.app`. Configurar el origen de la web, el origen del servicio de identidad y la credencial entre servicios en los secretos de ese entorno. Si web y servicio se alojan juntos, el servicio puede escuchar solo en la interfaz local. Si se alojan separados, la web necesita una ruta de servidor a servidor con TLS hacia ese destino.
3. Probar registro e inicio de sesión desde un navegador limpio y la entrada directa en un navegador con sesión vigente. Comprobar recuperación, cierre y rechazo de la antigua sesión. Cuando el servicio de cuentas no responde, la portada sigue disponible y el catálogo privado espera una sesión comprobada.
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

La prueba integrada levanta Next y el servicio de identidad con una base SQLite de ensayo. Comprueba la autorización de los paneles, los cupos, los permisos de dirección y docente y el acceso del lector por código. El laboratorio puede ensayar una licencia de 50 plazas y verificar que repetir una confirmación no duplica plazas ni registra ingresos. El gasto real de proveedores y la calidad pedagógica requieren observación durante el piloto.
