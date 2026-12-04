# Beta empresarial 1.1 de LeeContigo

La beta pública permite ensayar una sesión de lectura completa y revisar qué haría después la familia, el docente o la dirección del colegio. Los espacios privados del piloto admiten perfiles ficticios y materiales autorizados. El pago es una muestra deshabilitada. [Abrir la presentación en Vercel](https://lee-contigo-ia-tau.vercel.app/presentacion) · [Ver la versión publicada](https://lee-contigo-ia-tau.vercel.app/api/version)

## Preparar una demostración

Abre la presentación y selecciona «Explorar la demostración». Los doce momentos incluyen decisiones y enlaces a funciones reales. Una persona sin credenciales puede abrir el cuento y la ruta de muestra. Para mostrar registros privados, prepara antes un espacio autorizado con datos ficticios. La presentación se puede imprimir desde el navegador. [Probar la ruta adaptativa](https://lee-contigo-ia-tau.vercel.app/muestra/ruta) · [Comparar los planes](https://lee-contigo-ia-tau.vercel.app/planes)

| Persona | Tarea demostrable | Evidencia que se puede enseñar |
| --- | --- | --- |
| Estudiante | Abrir una actividad con el código de su adulto, leer, pedir ayuda y responder | La sesión conserva un intento pendiente, muestra la pista y registra el desenlace |
| Familia | Seleccionar un lector, consultar su ruta y elegir qué practicar | Preguntas resueltas con o sin pista, recomendaciones explicadas y minutos observados anotados por el adulto |
| Docente | Buscar por alias, grupo o tareas pendientes, preparar una lectura y reutilizar un fragmento autorizado | Asignaciones, respuestas por lector y exportación CSV del grupo permitido |
| Dirección escolar | Invitar a un docente, revisar plazas y comparar participación de grupos | Contadores del propio colegio, lectores activos por grupo y tareas terminadas frente a asignadas |
| Operación de LeeContigo | Consultar el estado agregado del piloto desde una cuenta designada | Capacidad, ocupación y reporte restringido. La designación se gestiona en el servicio de cuentas |

## Decisiones de producto y auditoría

| Área revisada | Decisión y referencia de verificación |
| --- | --- |
| Entrada e identidad | La biblioteca conserva el acceso como visitante. El código de estudiante se descubre en el inicio. El acceso privado resuelve rol, espacio y vigencia de licencia en el servidor. Las cuentas con varios destinos eligen cuál abrir. [Accesos por rol](accesos-por-rol.md) |
| Experiencia infantil | Conservar a Luma, las ilustraciones, las tres acciones principales y el lector accesible. Usar un código sin correo infantil. Las pruebas distinguen llegar al final de una lectura y resolver una pregunta con ayuda. |
| Familia y docente | La familia parte del nombre del lector y una próxima lectura. El docente parte de su carga de trabajo y filtra el directorio. El grupo muestra recuentos con denominador. Se evita ordenar niños por puntuación. [Manual familiar](manual-familias.md) · [Manual docente](manual-docente.md) |
| Dirección | La licencia y la utilización se consultan en el mismo espacio que el equipo y el informe por grupos. Una caída del servicio de aulas presenta un aviso, sin sustituir cifras ausentes por ceros. [Manual institucional](manual-administracion-institucional.md) |
| Pedagogía | Tres etapas orientativas entre 6 y 12 años. La ruta considera resultados repetidos por habilidad, interés y foco indicado por un adulto. Los minutos se registran como observación. Para demostrar aprendizaje harían falta tareas equivalentes con textos nuevos y una corrección comparable. [Reglas, catálogo y referencias educativas](ruta-individual-beta.md) |
| Biblioteca y preparación | Contenido original para trabajar sonidos, palabras, vocabulario e interpretación. Los adjuntos autorizados se revisan antes de asignar. Los fragmentos en texto y PDF seleccionable cubren la beta. El escaneo de cuadernos y el licenciamiento de libros completos requieren trabajo específico. [Alcance educativo de la beta](aprendizaje-beta.md) |
| Arquitectura y seguridad | Interfaz Next.js en Vercel, identidad propia de LeeContigo, puente autenticado al servicio dedicado y comprobación de permisos junto a los datos. Sesión de estudiante y de adulto separadas, restablecimiento y revocación comprobables. [Puente de Vercel](puente-vercel.md) · [Protección de datos](privacidad-empresarial.md) |
| Mercado | La comparación empieza en Perú, con precios en soles, paquete familiar y plazas escolares. Coste de captación, soporte, consumo de IA y renovación determinan el margen. Las tarifas propuestas son hipótesis. El estudio de países distingue cifras de población de clientes alcanzables. [Modelo y países](negocio-empresarial.md) · [Comparación comercial y costes](valor-y-demostracion.md) · [Protocolo de validación con cinco perfiles](investigacion-cinco-perfiles.md) |
| Ayuda y estados | El centro de ayuda guía al adulto en accesos, recuperación, materiales y licencias. Los filtros sin coincidencias se pueden limpiar. El directorio del colegio y los informes distinguen ausencia de datos y fallos del servicio. [Centro de ayuda](https://lee-contigo-ia-tau.vercel.app/ayuda) |

## Criterios de diseño y calidad

El lector conserva los destinos principales y las portadas. La familia tiene una lista corta de próximas lecturas en fondo cálido. La mesa docente utiliza una superficie azul oscura y accesos a grupos, materiales y asignación. La dirección usa un contador de plazas con etiqueta y una tabla con encabezados de fila y columna. El texto junto a cada estado conserva su significado sin depender del color. Las listas de datos respetan el ancho disponible y los controles principales ofrecen 44 píxeles de altura.

El filtro por grupo recoge una práctica habitual de los gestores de aula. El informe distingue actividad y desempeño en una habilidad. Las capturas, recorridos con teclado y comprobaciones automáticas complementan la evaluación posterior con personas. [Referencia de organización por temas de Google Classroom](https://support.google.com/edu/classroom/answer/9093681?hl=es) · [Verificación de los paneles](../tests/integration/tableros.spec.ts) · [Pruebas del piloto](../tests/integration)

La revisión inicial recorrió 19 rutas públicas y entradas privadas sin credenciales, a 390, 768 y 1440 píxeles. En las 57 visitas se comprobaron encabezados, errores de ejecución y desbordamiento horizontal. En la vista móvil se ejecutaron reglas automáticas de accesibilidad WCAG A y AA. Se identificaron tres problemas de producto que escapaban a esos controles: costaba descubrir dónde introducir el código infantil, faltaba una vista institucional de participación y las familias y docentes llegaban prácticamente al mismo inicio de trabajo.

En la candidata 1.1 se revisaron 24 rutas a los mismos tres anchos. Las 72 visitas terminaron sin desbordamiento ni errores de JavaScript y sin hallazgos en el análisis automático móvil. Se inspeccionaron visualmente la portada infantil, la presentación, los planes y la ruta de muestra. Las pruebas de integración usan cuentas y una base SQLite temporales para comprobar qué puede ver cada rol, la revocación y la lectura tras una asignación. El commit de cada publicación permite localizar su ejecución de CI. [Integración de los cinco perfiles](../tests/integration/roles.spec.ts) · [Ruta del adulto y del lector](../tests/integration/ruta.spec.ts) · [Historial de verificaciones](https://github.com/Alvaro-mendoza-12/Lee-Contigo-IA/actions)

## Condiciones para ampliar la beta

1. Ensayar con familias, niños con autorización de su responsable, docentes, directores y administradores. Registrar comprensión de las pantallas y observaciones de la tarea. Cualquier prueba con niños requiere un protocolo aprobado y consentimiento previo.
2. Comparar tiempos de preparación de una misma actividad con el procedimiento habitual. Medir la reutilización de actividades, plazas ocupadas, retención por cohorte y mejora en textos nuevos como resultados distintos.
3. Autorizar venta cuando existan responsable comercial, pasarela aprobada, condiciones de contratación, operación de soporte y resultados de capacidad y margen. En esta entrega los botones de pago permanecen deshabilitados.
4. Antes de utilizar expedientes reales de menores, documentar las responsabilidades y autorizaciones por país. Validar copia recuperable fuera del host, respuesta a incidentes y objetivos de servicio. La capacidad concurrente de una red de colegios debe comprobarse con una prueba de carga representativa.

La entrega técnica de una beta permite decidir si merece un piloto. La rentabilidad observada, la renovación y el efecto educativo necesitan evidencia de campo. [Informe de la entrega anterior](cierre-beta-1.0.md)
