# El recorrido del lector en la beta

La biblioteca pública conserva cuentos, narración y práctica que una familia puede usar al instante. Antes del aula, terminar un cuento dejaba una marca en el navegador compartido. Ese dato servía para retomarlo, pero un docente carecía de una forma fiable de saber a quién pertenecía, asignar su propio fragmento o revisar un intento en otro equipo.

El aula añade un recorrido privado para lecturas asignadas por un adulto. La actividad de la biblioteca sigue vinculada al navegador. Solo las actividades que un estudiante abre con su código forman parte de su informe.

El piloto admite perfiles, materiales y resultados de ejemplo. Para practicar por rol, consulta la [guía de familias](manual-familias.md), la [guía docente](manual-docente.md), la [guía de administración escolar](manual-administracion-institucional.md) o la [incorporación de un colegio](incorporacion-colegios.md).

## Qué preparar para cada etapa

La [ruta individual y su colección de 18 lecturas](ruta-individual-beta.md) permiten elegir una actividad de apoyo, práctica o desafío según respuestas recientes de la misma habilidad. El adulto revisa la propuesta antes de asignarla al lector o a su grupo.

| Etapa elegida por el adulto | Actividad original disponible | Qué observar durante la conversación |
| --- | --- | --- |
| Primeras palabras, referencia de 6 a 7 años | «Lola mira la luna». Separar *lu-na* con palmadas y reconocer otra palabra que empieza igual | Si distingue el sonido inicial y puede señalar la palabra al releerla |
| Leer con fluidez, referencia de 8 a 9 años | «Un sendero entre las hojas». Deducir el significado de *sendero* por una frase cercana | Si relee una frase y explica con sus palabras el significado |
| Interpretar textos, referencia de 10 a 12 años | «Dos macetas y una pregunta». Comparar dos explicaciones y elegir qué prueba aportaría evidencia | Si distingue la observación de la conclusión y puede justificar su respuesta |

Cada perfil utiliza un alias y una etapa ajustable. El adulto elige con qué empezar y puede cambiar la etapa después de escuchar al niño. Los ejemplos se apoyan en recomendaciones sobre conciencia de sonidos, lectura de texto conectado, vocabulario, fluidez y preguntas sobre el texto. Adaptar orientaciones internacionales al español y al currículo local requiere revisión docente y pruebas con lectores del contexto. [IES, lectura inicial](https://ies.ed.gov/ncee/wwc/PracticeGuide/21) · [IES, intervenciones de lectura en grados 4 a 9](https://ies.ed.gov/ncee/wwc/PracticeGuide/29)

## Del material al informe

1. Un adulto abre **Mi panel** y elige una familia o colegio con piloto vigente. En **Aula de lectura** (`/aula`) puede crear perfiles hasta el cupo concedido. En el colegio crea un grupo, indica el curso y asigna al lector a ese grupo.
2. El adulto prepara una actividad para un lector, un grupo o su biblioteca privada. Puede adaptar un ejemplo de LeeContigo, pegar texto, adjuntar un fragmento en `.txt` UTF-8 de hasta 32 KB o extraer una página de un PDF autorizado con texto seleccionable de hasta 16 MB. El navegador abre el PDF en el dispositivo y deja revisar y editar la selección antes de añadirla. El servidor recibe el fragmento elegido, con un máximo de 12 000 caracteres. El adulto escribe la pregunta, tres opciones distintas, la clave y una pista. Confirma que cuenta con los derechos correspondientes. Los fragmentos se muestran como texto y quedan fuera de los servicios de IA.
3. Desde el progreso individual, el adulto crea un código y lo entrega al estudiante en privado. En `/aprender`, el estudiante abre sus actividades con ese código. El código sirve una vez durante 15 minutos. Una nueva emisión revoca el código y la sesión infantil anteriores. La sesión de estudiante dura 30 minutos. En un equipo compartido, entrar como estudiante cierra la sesión adulta, y volver a iniciar sesión como adulto retira la cookie infantil de ese navegador.
4. El estudiante lee, elige una opción y recibe respuesta. Tras un primer intento incorrecto aparece la pista que escribió el adulto. Puede volver al texto y responder una segunda vez. El servidor cuenta cada intento una vez aunque se repita el envío. El informe conserva el número de intentos, el resultado de la pregunta y la fecha de finalización. La aplicación no graba la voz ni guarda qué opción incorrecta marcó.
5. El adulto consulta qué lecturas están pendientes, cuáles se resolvieron y cuáles conviene conversar. Puede probar otro fragmento de la misma etapa antes de aumentar la dificultad. La elección de una respuesta aporta información sobre esa actividad. Para valorar comprensión independiente hace falta observar cómo el estudiante explica un texto nuevo.

El perfil y el plan semanal sugieren una práctica a partir de la semana más reciente con actividades terminadas entre las últimas cuatro. Con una sola actividad proponen recoger otra muestra. Con dos o más, distinguen entre un predominio de respuestas al primer intento, un predominio de pistas o preguntas por conversar y resultados mixtos. El adulto conserva la decisión sobre la etapa. En el plan semanal ve por separado su última observación sobre una habilidad y la práctica correspondiente.

## Biblioteca privada y retirada

En **Preparar una actividad**, elige **Solo guardar en mi biblioteca** para preparar una lectura antes de crear perfiles. En **Biblioteca de materiales** puedes buscar por título con o sin tildes, filtrar por etapa y revisar el texto, la pregunta, la clave y la pista. Para usarlo otro día, abre el material, elige un lector o grupo a tu cargo y confirma el permiso para compartirlo con esos destinatarios. El espacio admite hasta 500 materiales activos.

Una asignación vincula el material con cada lector. Asignarlo primero a una persona y después a su grupo mantiene el progreso de esa persona. Guardar de nuevo una actividad idéntica desde la misma cuenta y espacio utiliza el material existente. Los responsables invitados gestionan su propia colección dentro del espacio. El titular puede revisar, asignar y retirar cualquier material del espacio. Los materiales heredados sin autor registrado y los de un miembro retirado quedan bajo gestión del titular. Sus asignaciones y resultados se conservan.

Si aparece un error de contenido o se retira el permiso para usar el texto, el autor o el titular abre **Retirar material de circulación** y confirma. La retirada sirve también con el piloto vencido. En el servidor dejan de estar disponibles el texto, la pregunta, las opciones y la pista. Las asignaciones pendientes se eliminan y las terminadas conservan etapa, resultado, fecha e intentos bajo el título **Lectura retirada**. El lector ya no puede abrir la actividad ni enviar otra respuesta. Una pestaña infantil abierta comprueba los cambios al volver al primer plano y cada quince segundos mientras está visible. La comprobación requiere conexión.

## Alcance de los permisos

| Persona | Alcance |
| --- | --- |
| Titular de familia o institución | Perfiles del espacio, asignación de responsables, resumen individual y gestión de plazas |
| Docente invitado | Grupos de los que es responsable, sus perfiles, actividades y resultados |
| Cuidador invitado | Perfiles familiares que creó o que el titular puso bajo su responsabilidad |
| Estudiante | Sus lecturas asignadas, sus pistas y sus propios intentos |

El titular puede mover un perfil a otro grupo o cuidador del mismo espacio. El traspaso revoca los códigos y sesiones infantiles anteriores y conserva las actividades. Archivar libera la plaza y cierra el acceso. Reactivar requiere una plaza disponible. El titular puede suprimir definitivamente un perfil archivado con confirmación explícita. Se eliminan las asignaciones y los resultados de ese lector. El material activo permanece en la biblioteca del adulto para futuras asignaciones. La retirada del material tiene su propio control.

El titular también puede cambiar el docente de un grupo completo. El anterior deja de ver sus lectores. El nuevo responsable puede entregar códigos y continuar las actividades. Al abrir de nuevo el aula del lector, una actividad pendiente con un primer intento tiene prioridad sobre las que todavía no empezó. El panel adulto actualiza avances y permisos al regresar a la pestaña. Con el panel ya abierto, el botón **Actualizar avance y permisos** consulta el estado actual.

## Criterio de avance del piloto

La primera prueba con docentes debe observar si pueden preparar una actividad con material propio, reutilizarla en otro grupo, recuperar el informe del lector correcto y elegir la siguiente actividad. Desde el perfil, **Plan y avance semanal** permite seguir una meta con el adulto. Una página escaneada sin texto seleccionable se puede transcribir. La duración real de estudio y el rendimiento oral requieren un protocolo de medición validado.
