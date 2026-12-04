# Revisión de preproducción de LeeContigo

4 de diciembre de 2026

## Pruebas desde la web pública

Se usaron dos cuentas adultas de prueba con alias controlados por el titular del proyecto y un colegio ficticio. El navegador solicitó los tres mensajes a través del servidor público de LeeContigo. Los tres llegaron a Recibidos del buzón autorizado desde el remitente de GoDaddy.

| Flujo | Resultado observado |
| --- | --- |
| Verificación de correo | Se creó la cuenta escolar de prueba, se solicitó el mensaje y se canjeó el código recibido. La cuenta confirmó que el correo estaba verificado. |
| Recuperación de contraseña | El código recibido rechazó la dirección de la otra cuenta. Con el correo correcto se cambió la contraseña, se revocó la sesión anterior y se comprobó el rechazo de la contraseña antigua y el acceso con la nueva. |
| Invitación escolar | El titular envió la invitación desde su panel. La invitada creó su cuenta con el primer código y usó el segundo para entrar al aula del colegio. El panel la mostró como docente y reservó al titular el equipo y la gestión comercial. |
| Sincronización del aula | La docente guardó un grupo, creó un lector ficticio y le asignó una lectura. El lector completó la actividad con su código y el titular vio el resultado al abrir el informe del mismo espacio. |

Se corrigió el texto sobre la vigencia del código de espacio, que puede caducar antes de 72 horas si termina el acceso del colegio. El panel muestra **Enviar invitación por correo** cuando el servidor ofrece entrega automática y **Preparar invitación** cuando prepara un código para entrega manual.

La primera publicación se detuvo antes de migrar la base porque el contenedor de cuentas usaba el identificador de la imagen aprobada como referencia. El control de despliegue ahora compara el identificador inmutable de ambos contenedores con el de la imagen aprobada.

## Cambios y pruebas reproducibles

| Área | Cambio y comprobación |
| --- | --- |
| Registro y privacidad | Hay dos casillas independientes en alta directa e invitada. El servidor valida ambas versiones y guarda la fecha con la cuenta en una sola transacción. El titular puede consultar el registro en su descarga de datos. Se probaron solicitudes sin aceptación, versiones inválidas, documentos enlazados, altas duplicadas y rollback si falla la escritura. Las cuentas anteriores conservan el acceso sin una aceptación retroactiva. [Registro directo](registro-directo.md) |
| Perfil, navegación y permisos | **Mi perfil** permite consultar el correo adulto, ajustes, plan, cupos y herramientas reales de cada espacio, y cerrar la sesión. Las pruebas de navegador verifican titular, docente y lector en un mismo dispositivo, cambio de espacio, soporte por teclado y pantalla de 320 px. El perfil infantil se limita al alias, la etapa y el avance. |
| Lectura, aula y seguimiento | Las suites de navegador cubren biblioteca privada, creación, aula, asignación de material, avance, licencias vencidas, revocación, códigos de lector y separación por espacio y rol. Se utilizan datos ficticios. |
| Pagos | El botón de pago se mantiene deshabilitado en la muestra. El laboratorio separa estados de pedido, pago y suscripción, y ensaya rechazo, reintento, confirmación, renovación, devolución y efectos sobre las plazas. [Laboratorio y transición a un proveedor](sandbox-comercial.md) |

## Pendientes de lanzamiento comercial

1. Confirmar el responsable del tratamiento, aprobar las versiones legales para la operación real y documentar el procedimiento de autorización y verificación del representante antes de tratar datos de menores. Para Perú, revisar la inscripción del banco de datos y los requisitos aplicables de la ANPD. La aceptación de la cuenta adulta documentada aquí cumple una función diferente del consentimiento del representante del menor. [Reglamento de la Ley 29733](https://www.gob.pe/institucion/anpd/normas-legales/6554453-n-016-2024-jus) · [Registro de bancos de datos](https://www.gob.pe/institucion/anpd/pages/8060-inscribir-banco-de-datos-en-el-registro-nacional-de-proteccion-de-datos-personales)
2. Elegir alojamiento autorizado para operación comercial, definir objetivos de disponibilidad y aprobar el destino y custodio independiente del respaldo cifrado. Ejecutar el simulacro de restauración en un almacenamiento separado antes de abrir el servicio a clientes. [Términos de Vercel](https://vercel.com/legal/terms) · [Custodia externa](interno/custodia-externa.md)
3. Confirmar vendedor y pasarela, probar las notificaciones firmadas, los reintentos y la conciliación con el entorno de pruebas del proveedor. Definir emisión de comprobantes, devoluciones y contracargos antes de permitir cobros. [Laboratorio comercial](sandbox-comercial.md) · [Validación comercial](validacion-comercial.md)
4. Antes de ampliar el piloto, supervisar rebotes y entregas por proveedor, alertar sobre fallos SMTP y revisar los límites de envío. Medir el tiempo de alta, uso repetido, avance lector y carga de soporte con una cohorte autorizada. [Operación de correo](interno/correo-transaccional.md) · [Criterios de validación](validacion-comercial.md)
