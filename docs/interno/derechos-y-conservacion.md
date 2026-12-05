# Gestión interna de derechos, consentimiento y conservación

**Uso del equipo operador.** Las instrucciones son publicables como código abierto. Los expedientes, autorizaciones, direcciones personales, registros de solicitudes, secretos y copias deben permanecer fuera de GitHub y de Vercel. El aviso destinado a las familias está en [/privacidad](https://lee-contigo-ia-tau.vercel.app/privacidad) y las reglas del piloto están en [/condiciones](https://lee-contigo-ia-tau.vercel.app/condiciones).

## Qué se puede abrir

El aula de la beta pública solo admite ensayos ficticios. El acceso del lector usa un código temporal, con perfiles de aula separados de las cuentas adultas. El servicio guarda la referencia interna del adulto y la fecha de su declaración sintética al crear un perfil. Los perfiles anteriores pendientes de revisión siguen bloqueados para estudiantes. El titular revisa alias, materiales e historial antes de validar un caso antiguo. Si encuentra información real, restringe el acceso, archiva el perfil, tramita la supresión y registra el incidente.

## Aprobación para un piloto familiar en Perú

El reglamento peruano exige un consentimiento libre, previo, expreso, inequívoco e informado. En un servicio digital dirigido a menores de 14 años, corresponde a quien ejerce la patria potestad o tutela. La persona responsable del tratamiento debe hacer esfuerzos razonables para verificar la identidad de quien autoriza conforme a la tecnología disponible, demostrar el consentimiento y facilitar una retirada accesible, sencilla y gratuita. [Reglamento peruano, arts. 2 a 10 y 22 a 25](https://www.gob.pe/institucion/anpd/normas-legales/6554453-16-2024-jus)

El piloto familiar exige la aprobación expresa del titular del proyecto y de su responsable de privacidad. Antes de activarlo, identifica a la persona o entidad responsable, su domicilio y canal de derechos. Publica el aviso con los destinatarios, la identificación del banco, las transferencias, los plazos de conservación, las finalidades y sus consecuencias. Revisa inscripción del banco, tratamiento por proveedores y transferencias aplicables. Fija también la verificación privada de identidad y representación, el procedimiento de incidentes y los plazos de supresión. Identifica y protege esos registros incluso si la familia deja de usar el servicio. [Aviso para la familia](https://lee-contigo-ia-tau.vercel.app/privacidad/lectores) · [Inscripción oficial del banco de datos](https://www.gob.pe/institucion/anpd/pages/8060-inscribir-banco-de-datos-en-el-registro-nacional-de-proteccion-de-datos-personales)

### Verificación y alta

1. Una persona designada verifica identidad y facultad de la madre, el padre o tutor por un canal adulto acordado. Un correo confirmado acredita control del buzón. Conserva por separado una constancia con referencia opaca UUID, espacio, facultad comprobada, método, persona verificadora, fecha, aviso y finalidades informadas, y registra la resolución y la retirada en el mismo expediente. Guarda solo la evidencia necesaria y limita el acceso al personal autorizado. Mantén documentos de identidad, títulos de tutela, datos del niño y códigos de acceso fuera de GitHub, correo ordinario y tickets.
2. Confirma que la cuenta adulta autorizada es titular del espacio familiar o personal y que acreditó su buzón. La autorización del proyecto se activa en el servidor de cuentas con `LEECONTIGO_REAL_READERS_ENABLED=1` únicamente tras documentar las condiciones del piloto. La beta pública se mantiene con la opción apagada. Para emitir un código, usa el comando privado con la cuenta operadora designada y verificada. Introduce el JSON por entrada estándar, por medio del procedimiento privado del servidor. Usa el UUID de la constancia en `evidenceRef`.

   ```sh
   node servidor-cuentas/admin.mjs issue-parent-consent --confirm
   ```

   | Campo JSON | Contenido |
   | --- | --- |
   | `workspaceId` | Identificador interno del espacio familiar o personal aprobado. |
   | `parentEmail` | Correo verificado de su titular adulto autorizado. |
   | `operatorEmail` | Correo verificado de la cuenta operadora designada. |
   | `evidenceRef` | UUID opaco que vincula la constancia privada. |

3. Entrega el código de un solo uso a ese adulto mediante el canal verificado. Caduca en un máximo de siete días, sujeto a la licencia vigente, y corresponde a la versión del aviso revisada al emitirlo. Suspender el espacio o revocar la designación del operador invalida los códigos pendientes respectivos. En el aula, el titular lee el aviso parental `consentimiento-lector-1`, declara su facultad, decide si acepta y registra solo el alias y el nivel. El servicio vincula fecha y versión al perfil. La cuenta adulta y el aula de ensayo siguen disponibles si decide mantener un perfil ficticio. Una rectificación de correo cancela los códigos parentales pendientes y las sesiones infantiles del adulto. El acceso vuelve a estar disponible cuando el mismo titular acredita su nuevo buzón, si el permiso sigue vigente.
4. Ensaya con datos inventados el alta, la separación por espacios, el rechazo de códigos vencidos o de otra cuenta, el acceso temporal del lector, la retirada y la supresión. Comprueba que la restauración de una copia con la revocación operativa mantiene los perfiles reales sin acceso. Conserva un acta técnica con datos de ensayo y el SHA aprobado.

### Aprobación y consentimiento escolar en Perú

[Borrador del acuerdo de piloto](acuerdo-piloto-escolar.md) · [Procedimiento y constancia de verificación](verificacion-tutores-escolares.md)

El registro escolar real permanece apagado en la beta pública. Para solicitar un piloto, el titular del producto proporciona la identidad y el domicilio de la entidad responsable, su canal de derechos y la persona operadora. Identifica el primer colegio, el espacio en LeeContigo y la cuenta adulta verificada que ejerce la dirección. Documenta por escrito el reparto de funciones y el encargo cuando corresponda, los proveedores y transferencias, la inscripción del banco de datos que aplique, los plazos de conservación y eliminación, los grupos, la finalidad pedagógica y el protocolo privado de verificación, incidencias y retirada. Antes de activar, entrega el aviso completo del colegio a sus familias y documenta la aprobación de ambos responsables. [Orientación del MINJUSDH para centros educativos](https://www.gob.pe/institucion/minjus/noticias/961170-instituciones-educativas-tienen-la-obligacion-de-informar-adecuadamente-sobre-el-tratamiento-de-datos-personales-de-los-estudiantes) · [Aviso escolar](https://lee-contigo-ia-tau.vercel.app/privacidad/colegios)

1. Tras verificar la representación de la dirección, el operador habilita `LEECONTIGO_SCHOOL_READERS_ENABLED=1` solo en el servicio privado de cuentas y aprueba de forma individual el espacio escolar. Mantén la opción en `0` hasta disponer de la aprobación. `agreementRef` es el UUID opaco del acuerdo custodiado fuera de la plataforma.
2. Para cada lector se comprueba la identidad y facultad del padre, madre o tutor, el colegio, el grupo y la versión de aviso informada. Se registra una referencia privada independiente (`evidenceRef`) y se emite un código ligado al correo adulto verificado y al grupo. La misma cuenta adulta que gestiona o enseña en ese colegio no canjea el código. Si un miembro del personal también ejerce la tutela, define con el responsable cómo separar ambas cuentas y verificar la representación.
3. El operador entrega el código por el canal privado acordado. Dura hasta siete días y puede vencer antes por la vigencia de la licencia. El tutor abre **Cuenta → Permisos de lectura en colegios**, comprueba el colegio y el grupo, lee el aviso y acepta expresamente. Se crea el perfil en esa aula con alias y etapa. Dirección revisa el estado. El docente asignado y verificado trabaja con el progreso de su grupo. Los códigos, referencias y buzones del tutor permanecen privados.
4. El tutor puede retirar el permiso desde la misma cuenta y descargar su expediente. La retirada archiva el perfil e invalida la sesión y el código de estudiante. Dirección tramita supresión y cambios con el responsable. Si hay que cerrar el piloto completo, suspende la aprobación. Una reapertura con nuevo acuerdo exige permisos nuevos. El simulacro de restauración comprueba que los colegios y perfiles restaurados quedan cerrados.

Los comandos requieren una cuenta operadora designada y verificada. Entrega el JSON por entrada estándar en el servidor privado. Conserva los documentos y datos de menores en el canal privado aprobado.

| Comando de `node servidor-cuentas/admin.mjs` | Campos JSON |
| --- | --- |
| `approve-school-consent --confirm` | `workspaceId`, `directorEmail`, `operatorEmail`, `agreementRef` |
| `issue-school-consent --confirm` | `workspaceId`, `groupId`, `parentEmail`, `operatorEmail`, `evidenceRef` |
| `suspend-school-consent --confirm` | `workspaceId`, `operatorEmail` |

## Solicitud y ejecución

1. **Soporte** recibe en administracion@novvinapp.com el canal de respuesta adulto, tipo de petición y espacio. Asigna una referencia opaca y registra fechas de recepción y resolución. Si el correo contiene material infantil, restringe su acceso y deriva el incidente. Evitar copias en conversaciones, capturas o analítica.
2. **Responsable designado por el operador** verifica la persona y, en un colegio, el vínculo y alcance autorizado mediante el contacto adulto previamente establecido. Una dirección escrita en un mensaje no acredita representación. Ante un conflicto de tutela o una obligación de conservación, suspender entrega y derivar al responsable. Acordar una vía privada para la respuesta y controlar el plazo correspondiente a la jurisdicción.
3. **Acceso y portabilidad.** La persona adulta entra en Cuenta y descarga sus datos. El titular del espacio selecciona un lector en el aula y abre la sección de privacidad de su ficha para descargar el JSON individual con todos los períodos. En un piloto familiar, el adulto que autorizó el perfil real puede descargar la versión del aviso y las fechas del consentimiento. El CSV es un informe de lectura. Verificar el alias y revisar títulos que puedan contener datos de terceros antes de entregar un archivo por un canal privado. Los docentes y acompañantes consultan los perfiles de ensayo asignados a su alcance.
4. **Rectificación.** El titular corrige el alias en la misma ficha. Si hay que corregir el correo adulto, soporte comprueba ambos buzones o aplica su procedimiento documentado de recuperación y escalado. El operador usa `node servidor-cuentas/admin.mjs correct-email --confirm` con `{"previous":"anterior@example.test","next":"nuevo@example.test"}` por entrada estándar en el entorno privado. La operación conserva las membresías y revoca sesiones, invitaciones pendientes y códigos vinculados a esas direcciones. Invalida también los códigos de consentimiento pendientes y el acceso infantil de los perfiles reales asociados. Tras confirmar el buzón corregido, revisa el acceso y reemite solo las invitaciones procedentes.
5. **Oposición o retirada.** En un piloto familiar aprobado, el titular usa la opción de retirar el consentimiento desde el aula. La retirada archiva el perfil real e invalida los códigos y las sesiones del lector. El adulto puede descargar o eliminar el historial archivado. Si la solicitud llega a soporte, verifica la representación, facilita la retirada y registra cuándo se ejecutó. Según el alcance, el responsable aplica el procedimiento de supresión y conservación. En perfiles de ensayo, archivar cierra el acceso y mantiene el historial para decidir qué corresponde conservar.
6. **Supresión.** El titular archiva y después confirma «Eliminar perfil y progreso». Comprobar que el perfil ya no aparece, que el enlace de exportación deja de responder con datos y que el acceso de estudiante caducó. Un espacio con perfiles reales requiere resolver su exportación y supresión antes de transferir titularidad. En una baja adulta, el operador ejecuta `node servidor-cuentas/admin.mjs erase --confirm` con el correo verificado por entrada estándar. El servidor elimina los perfiles reales de ese titular, sus datos del aula y sus constancias en la base activa. El equipo conserva un registro externo mínimo de bajas y su fecha para reaplicarlas si restaura una copia anterior. Confirmar la resolución por el canal acordado, sin adjuntar el expediente al registro de soporte.

## Conservación operativa

| Información | Plazo o evento | Control |
| --- | --- | --- |
| Sesión adulta y de estudiante | Hasta 30 minutos desde la emisión. La escolar puede terminar antes al vencer o revocarse la licencia. | El servicio comprueba la vigencia en cada operación protegida. |
| Invitación de alta / recuperación / entrada de estudiante | Hasta 72 horas / 15 minutos / 15 minutos respectivamente. Un solo uso. | Solo huellas en la base. Limpieza periódica de registros vencidos. |
| Cuenta adulta | Hasta la baja verificada. | En cierre de piloto revisar participantes y permisos. Una baja de titular sin traspaso suspende su espacio. |
| Perfil de ensayo, actividad y observación | Revisar al cierre acordado del piloto. Archivar si debe conservarse, eliminar al concluir su finalidad. | Eliminar por perfil borra tareas, opciones de respuesta, objetivos y observaciones asociados. Retirar un material borra las opciones elegidas y mantiene el resultado agregado de las tareas terminadas. Los materiales reutilizables se gestionan en Biblioteca privada. |
| Archivos fuente | PDF se procesa en el navegador. El TXT se extrae en la acción del servidor. | Se conserva el fragmento que el adulto guarda, sin alojar los archivos originales. Al retirar un material se preserva el resultado terminado con un título genérico. |
| Copia cifrada | Custodia restringida, con rotación explícita del operador. | Antes de reabrir una copia, ejecuta `revoke-restored --confirm` con el alta de lectores reales apagada, reaplica bajas y rectificaciones posteriores y comprueba el estado de cada constancia aplicable. Los consentimientos restaurados se revocan para impedir que una copia reabra el acceso. El titular debe aprobar el plazo de copias, destino independiente y custodio antes de admitir expedientes reales. |
| Logs y solicitudes de soporte | Los proveedores gestionan sus propios plazos. El titular fija la conservación de incidencias y constancias por finalidad. | Registrar evento, referencia opaca y resultado. Evitar credenciales, informes, texto libre infantil y documentos en logs o tickets. |

Registrar quién ejecutó cada acción y la verificación posterior. La persona que atiende soporte no adquiere por ese hecho acceso general a los datos de todos los centros.
