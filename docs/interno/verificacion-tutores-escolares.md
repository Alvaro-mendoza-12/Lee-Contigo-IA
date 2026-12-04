# Verificación de tutores para el piloto escolar

**Procedimiento preparado · versión 1.** El alta real de la beta pública permanece apagada. Este procedimiento se ensaya con datos ficticios. Se aplica a un colegio real después de aprobar el anexo del piloto y designar a sus verificadores. [Acuerdo de piloto escolar](acuerdo-piloto-escolar.md)

## 1. Recibir y derivar el caso

El buzón **administracion@novvinapp.com** recibe consultas y solicitudes de derechos. Pide solo el nombre del centro, el motivo y un medio de contacto adulto. Responde con la referencia de caso y la vía privada ya acordada con el colegio. Usa el buzón para coordinar. Reserva los expedientes, identificaciones, códigos y datos del menor para la custodia y el canal privado autorizados. Si llega un adjunto por error, restringe su acceso, evita reenviarlo y aplica el procedimiento de incidentes del responsable.

## 2. Comprobar identidad y representación

| Quién | Qué comprueba | Cómo queda constancia |
| --- | --- | --- |
| Dirección del colegio | Que la cuenta que administrará el centro es la del representante autorizado y que el grupo pertenece al piloto aprobado. | Referencia del acuerdo firmado, persona que lo comprobó y fecha. |
| Verificador autorizado por el colegio | Identidad del adulto y autorización vigente para ese menor. Revisa ambas con el expediente institucional por una vía privada, presencial o remota según el método aprobado. Si falta evidencia de representación o hay documentos contradictorios, deriva al responsable de privacidad. | Método utilizado, resultado separado para identidad y representación, fecha y referencia al expediente custodiado por el responsable. Registra la categoría comprobada, como patria potestad o tutela. Evita copiar números de documento o imágenes si la verificación puede quedar acreditada con menos datos. |
| Operador designado de LeeContigo | Que hay acuerdo vigente, que el colegio revisó ambos requisitos y que el correo adulto del expediente coincide con una cuenta verificada. Comprueba también el espacio, el grupo, el alcance y la versión del aviso que recibió la familia. | Registra el resultado y genera un UUID opaco `evidenceRef` para enlazar la constancia custodiada. El registro de evidencia se comparte solo con roles autorizados. |

El correo verificado acredita el control del buzón. La identidad y la facultad se resuelven con las comprobaciones anteriores. La cuenta de la persona que otorga el permiso debe quedar fuera de los roles de dirección y docencia de ese centro. Si alguien del colegio también ejerce tutela, coordina una cuenta adulta separada y verifica la doble función antes de continuar.

**Decisión del expediente.** Si ambas comprobaciones son satisfactorias, pasa a emisión. Si falta información, informa al adulto por el canal privado y deja el expediente pendiente. Si hay oposición, dudas sobre la facultad o indicios de suplantación, suspende la gestión y remite al responsable. La emisión queda bloqueada mientras el resultado sea pendiente o rechazado.

## 3. Emitir y registrar la aceptación

1. El operador habilitado comprueba el anexo, la versión del aviso y la licencia activa. Con la autorización expresa del piloto, aprueba solo ese centro y emite `issue-school-consent` con el grupo, el correo adulto verificado, el usuario operador y el UUID de la evidencia. Introduce los datos por entrada estándar en el servidor privado. [Comandos y campos del servidor](derechos-y-conservacion.md#aprobación-y-consentimiento-escolar-en-perú)
2. Entrega el código por el canal privado verificado acordado con esa persona. Es de un solo uso y dura hasta siete días, limitado por la vigencia del espacio. Registra fecha, canal y resultado de entrega. El secreto del código queda fuera de expedientes y tickets.
3. La persona adulta entra en **Cuenta → Permisos de lectura en colegios**, comprueba el centro y grupo, lee el aviso y acepta por separado. Usa un alias y una etapa lectora. La plataforma guarda versión, fecha y estado. Si decide declinar, el caso se cierra sin alta. Si el código caduca o cambia el alcance, vuelve a comprobar el caso antes de entregar otro.

## 4. Retirada, supresión y restauración

- El tutor retira el permiso desde la misma pantalla. Si llega una solicitud al buzón o al centro, se confirma su identidad por el canal acordado y se registra el resultado. La retirada archiva el perfil y revoca el código y la sesión activa del estudiante. El tutor conserva su acceso privado al expediente para ejercer derechos.
- Dirección y el responsable tramitan el acceso, la rectificación o la supresión solicitada y aplican los plazos del anexo. Registra referencia, actor, fecha, alcance y decisión. Una disputa de representación se deriva al responsable para detener la emisión y definir el acceso mientras se aclara.
- Para cerrar el piloto, suspende la aprobación escolar, verifica el bloqueo de los accesos y aplica la devolución o supresión acordada. Tras restaurar una copia, comprueba la revocación de accesos, reaplica las bajas posteriores y conserva el registro escolar real apagado hasta una nueva autorización.

## Constancia mínima de cada revisión

| Campo | Contenido |
| --- | --- |
| Identificación del caso | `evidenceRef` (UUID opaco), referencia del acuerdo, colegio y grupo. |
| Revisión | Fecha, verificador autorizado, método aprobado y resultados de identidad y representación. |
| Alcance | Cuenta adulta confirmada, versión entregada del aviso y finalidad. |
| Emisión y seguimiento | Emisión, vencimiento y resultado de entrega, aceptación o cierre, incidencias y retirada si aplica. |
| Custodia | Ubicación privada, responsable de acceso y fecha prevista para revisión o eliminación. |

[Reglamento peruano de protección de datos personales, arts. 6, 9, 10, 22 y 25](https://www.gob.pe/institucion/anpd/normas-legales/6554453-n-016-2024-jus)
