# INFORME FINAL DE CIERRE DEL PROYECTO LEECONTIGO — BETA 1.0

## 1. Estado final del producto

**Dictamen de entrega: APROBADO CON OBSERVACIONES: puede utilizarse como piloto controlado.** El alcance es lectura como visitante y ensayos de aulas familiares e institucionales con datos ficticios. El titular puede utilizar el recorrido público para mostrar el producto y el panel privado para evaluar una operación realista. Se excluyen del alcance autorizado los expedientes de menores reales y la venta.

## 2. Funcionalidades y matriz de cierre

La revisión compara la rama `preproducción` con los documentos de [producto](producto-empresarial.md), [negocio](negocio-empresarial.md), [validación](validacion-comercial.md), [privacidad](privacidad-empresarial.md) y [cuentas](cuentas-beta.md). Los hitos `d6b434c`, `9624600`, `3e2f379` y `dd8a4bd` permiten distinguir la primera beta, el acceso público y el recorrido de demostración. Los estados se aplican al alcance de cada fila.

| Capacidad o criterio | Estado | Comprobación y alcance |
| --- | --- | --- |
| A. Recorrido público y lectura de 6–12 años | Terminado y verificado | Tres etapas, biblioteca, preguntas, pistas y ejemplo de Río. Pruebas de navegador en móvil y escritorio. |
| A. Familia, escuela, aulas, perfiles y cambios de responsable | Terminado y verificado | La familia puede utilizar hasta tres plazas según la concesión. Un colegio puede crear grupos, invitar y retirar docentes, reasignar perfiles y ver resultados. El historial se conserva al cambiar al responsable. |
| A. Asignación, reanudación e informes | Terminado y verificado | Se retoma la actividad con un intento pendiente. El informe distingue comprensión al primer intento, con pista y para conversar. Incluye metas semanales y observación adulta. |
| B/C. Separación institucional y revocación | Terminado y verificado | Comprobaciones del servicio por sesión, espacio, rol, grupo y perfil. Pruebas con identidades sintéticas separadas y credenciales vencidas. |
| C. Derechos y minimización | Terminado y verificado | Declaración ficticia por perfil, revisión de registros anteriores, exportación individual, corrección, archivo y eliminación. Recuperar o rectificar el correo invalida sesiones adultas. |
| B/E. Recuperación en el mismo servidor | Terminado y verificado | Copia consistente cifrada, restauración en destino aislado, revisión de integridad y revocación de accesos restaurados; monitor y temporizadores instalados en la beta. |
| D. Licencias gratuitas y simulación de compra | Terminado y verificado | Plazas, vigencia, suspensión y revocación. El laboratorio contable solo opera con datos de prueba, separado de ingresos y cuentas. |
| E. Manuales y operación | Terminado y verificado | Los pasos reproducidos por las pruebas de navegador y del operador se enlazan abajo. Los documentos públicos incluyen el buzón de soporte. Las credenciales y los expedientes de soporte quedan en privado. |
| OCR, libros completos, multisede y evaluación automática de voz | Pendiente de desarrollo | Figuran como opciones en la cartera de producto. La beta admite fragmentos de TXT, escritura directa y texto seleccionable de una página PDF. |
| Recuperación tras pérdida del servidor y custodia separada | Pendiente de una decisión o autorización externa | El titular debe designar destino independiente, custodio y plazos. El ensayo local comprueba corrupción o error operativo, no destrucción del equipo. |
| Altas reales de menores y cobros | Pendiente de una decisión o autorización externa | Designar responsable, habilitación legal, comercio, alojamiento admisible y responsables de operación. |

**Implementado, pero requiere corrección.** Cero hallazgos abiertos en los recorridos obligatorios del piloto ficticio al cerrar las verificaciones. Los hallazgos iniciales resueltos se detallan a continuación.

## 3. Correcciones realizadas

- Se añadió la gestión de grupos existentes y su reasignación. La retirada de un docente, el traspaso de titularidad y la baja de una cuenta invalidan accesos dependientes manteniendo actividades e informes en el espacio autorizado.
- Se protegió el reintento de altas de grupos y lectores para evitar duplicar plazas. Códigos de entrada e invitaciones respetan el límite de la licencia y la revocación retira las credenciales anteriores.
- Las altas de perfiles exigen declarar el uso ficticio. Los perfiles anteriores requieren revisión. Se incorporaron rectificación de alias y correo, descarga de cuenta y expediente individual, y borrado comprobado del progreso asociado.
- Se completaron los procesos de copia, simulacro y monitoreo, el laboratorio de facturación y la lectura de la versión desplegada desde la misma web.
- Se corrigió el pie de página al añadir el acceso a las condiciones. A 320 píxeles los enlaces ahora se reparten en varias líneas. Se comprobó que inicio, privacidad, condiciones y recorrido caben dentro del ancho visible a 320, 390 y 1440 píxeles.

## 4. Pruebas y resultados

Los trece recorridos se ejecutan con identidades y actividades de prueba. La integración de navegador inicia su propia base temporal y su propia configuración de claves. La prueba de disponibilidad desde Internet usa el alias público. El estado asociado al commit de la entrega puede comprobarse en [GitHub Actions](https://github.com/Alvaro-mendoza-12/Lee-Contigo-IA/actions/workflows/checks.yml?query=branch%3Apreproducci%C3%B3n).

| Casos del encargo | Qué se comprueba | Evidencia reproducible |
| --- | --- | --- |
| 1, 2 | Una familia crea tres perfiles. Las tres etapas responden y dejan un resultado en su propio historial. | [Familia de tres](../tests/integration/familia-tres.spec.ts) |
| 3–8 | Crear colegio, invitar docente, organizar su grupo, asignar, acceder como lector, consultar resultado y retirar/reasignar el acceso. | [Colegio y permisos](../tests/integration/panel.spec.ts), [aislamiento y traspasos](../tests/learning-classroom.test.ts) |
| 9, 10 | El vencimiento cierra acceso, archivar libera plaza y los accesos anteriores se invalidan. Las concesiones simultáneas con una misma referencia se registran una sola vez. | [Licencias](../tests/commercial-workspaces.test.ts), [concurrencia](../tests/operaciones-beta.test.ts) |
| 11, 12 | Recuperar contraseña, rechazar la sesión anterior, cerrar la nueva sesión y distinguir caída del servicio. | [Navegador adulto](../tests/integration/adult-access.spec.ts), [servicio de identidad](../tests/identity-service.test.ts), [conexión](../tests/adult-auth.test.ts) |
| 13 | Exportar metas y observaciones, rectificar el alias, archivar y eliminar el expediente desde el panel; otro titular carece de acceso. | [Aula y privacidad](../tests/integration/aula.spec.ts), [aislamiento](../tests/learning-classroom.test.ts) |

La verificación continua ejecuta instalación desde el archivo de bloqueo, ESLint, TypeScript, pruebas Node, compilación Next y ambas suites Playwright en Chromium. Se comprueban además las extracciones de PDF en el navegador, la retirada del texto, los reintentos de respuestas y el bloqueo monetario.

| Verificación local del candidato | Resultado |
| --- | --- |
| Node con SQLite, OpenSSL y Python disponibles | 185 aprobadas |
| Chromium, escritorio y móvil | 267 aprobadas y una comprobación repetida omitida en móvil por diseño |
| Integración de cuentas, aula y descargas con base aislada | 6 aprobadas |
| WebKit, lectura, diseño adaptable y creación | 38 aprobadas y una simulación de gesto exclusiva de Chromium omitida |
| ESLint, TypeScript y compilación de producción | Aprobados |
| Auditoría del registro npm sobre dependencias de ejecución | 0 vulnerabilidades informadas al verificar el archivo de bloqueo |

## 5. Auditoría de seguridad y privacidad

Se revisaron las rutas de acceso, la cadena Vercel → OIDC → nodo Tailscale exclusivo → servicio en loopback y las consultas del aula. Las cookies de sesión HTTPS son HttpOnly; el servidor valida caducidad, membresías y alcance de cada operación. Las credenciales de alta, estudiante y sesión se conservan como huellas. Los errores y eventos del servicio evitan reproducir contraseñas, lecturas o respuestas. El repositorio contiene un ejemplo de entorno. Se revisaron los archivos versionados y las dependencias de ejecución con `npm audit --omit=dev`.

El PDF original se procesa en el dispositivo; se revisa el texto antes de adjuntarlo. El profesor solo puede acceder a los lectores de sus grupos. El titular descarga el expediente autorizado, con cabecera de descarga y caché privada deshabilitada. Una declaración falsa o un texto libre con información personal requiere intervención humana. La verificación automatizada no sustituye la revisión jurídica ni la evaluación pedagógica.

## 6. Infraestructura

Vercel sirve la web pública. El servidor físico del operador aloja el servicio de identidad, la base SQLite con WAL y el nodo Tailscale exclusivos de LeeContigo. Se verificaron cifrado de copias, destino aislado, integridad, claves foráneas, revocación de accesos restaurados y seis procesos concurrentes con la misma concesión. El temporizador de copia se ejecuta cada 12 horas, el monitor cada cinco minutos y el ensayo se programa mensualmente. El servidor de cuentas continúa siendo un punto único de fallo. [Manual de operación y recuperación](interno/operacion-beta.md)

## 7. Estado de los módulos empresariales

Familia y colegio disponen de espacios, administración por rol, plazas y seguimiento. El titular solicita una concesión gratuita con duración y capacidad. El vencimiento conserva el informe para los adultos autorizados. El laboratorio local, en memoria y sin conexión a pasarelas, prueba cotización, pedido, renovación, cancelación, devolución parcial o total y constancia de prueba. El panel de planes muestra hipótesis de precio. La pasarela, los comprobantes fiscales y el cobro real requieren contratación y habilitación posterior. [Licencias del piloto](operacion-licencias.md) · [Laboratorio comercial](sandbox-comercial.md) · [Pruebas del ciclo monetario](../tests/billing-sandbox.test.ts)

## 8. Documentación y destinatarios

| Público | Guías y acciones |
| --- | --- |
| Familias y docentes | [Familias](manual-familias.md), [docentes](manual-docente.md), [recorrido público](https://lee-contigo-ia-tau.vercel.app/recorrido), [privacidad](https://lee-contigo-ia-tau.vercel.app/privacidad), [condiciones](https://lee-contigo-ia-tau.vercel.app/condiciones). |
| Dirección escolar | [Administración institucional](manual-administracion-institucional.md) e [incorporación de colegios](incorporacion-colegios.md). |
| Operador y soporte | [Superadministración, despliegue, incidencias y recuperación](interno/operacion-beta.md), [licencias](operacion-licencias.md) y [derechos y conservación](interno/derechos-y-conservacion.md). Se publican los procedimientos sin datos operativos privados. |
| Titular del negocio | [Producto](producto-empresarial.md), [mercado y finanzas](negocio-empresarial.md), [validación comercial](validacion-comercial.md). |

Solo en almacenamiento privado autorizado deben quedar las solicitudes efectivas, las constancias de representación, los manifiestos de restauración con información operativa, los archivos de métricas con datos reales, las credenciales y las copias.

## 9. Limitaciones conocidas

Alta adulta y recuperación asistidas por el operador en el despliegue actual. Rol docente acotado a un espacio y sus grupos. OCR, hospedaje de libros y gestión multisede están fuera de la beta. Los datos del navegador en un equipo compartido requieren limpieza local. Los límites de carga probados describen una beta controlada, sin estimar capacidad para un distrito escolar. La supervisión local comparte el fallo físico del servidor.

## 10. Decisiones del titular

Designar responsable de tratamiento, canal y procedimiento formal de autorizaciones. Aprobar retención y borrado en copias, custodia independiente, responsable de incidentes y objetivos de disponibilidad. Determinar vendedor, pasarela, obligaciones fiscales y alojamiento autorizado para uso comercial antes de activar ventas.

## 11. Pendientes para el lanzamiento comercial

Ya se pueden contrastar los flujos con adultos voluntarios y datos ficticios. El aprendizaje con menores reales requiere autorización previa. Realizar con las autorizaciones apropiadas un piloto que mida aprendizaje, tiempo de preparación, uso repetido y disposición a pagar. Validar los supuestos del modelo con adquisición, soporte, costes de infraestructura, cobros y renovaciones conciliados. Mantener las ventas en cero mientras no existan transacciones auténticas. [Protocolo y criterios económicos](validacion-comercial.md)

## 12. Revisión y versión desplegada

La versión `1.0.0-beta.1` expone el identificador Git completo en el campo `commit` de [la versión desplegada](https://lee-contigo-ia-tau.vercel.app/api/version). Para verificar una entrega, comparar ese valor con `git ls-remote origin refs/heads/preproducción` y el `head_sha` de la ejecución de GitHub Actions. [Abrir la beta](https://lee-contigo-ia-tau.vercel.app/recorrido) · [Rama preproducción](https://github.com/Alvaro-mendoza-12/Lee-Contigo-IA/tree/preproducci%C3%B3n)
