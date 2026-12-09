# Panel de administración

El área adulta (`/panel` y `/aula`) comparte un armazón con **menú lateral vertical** (`components/admin-shell.tsx`). En pantallas de menos de 900 px el menú se pliega en el botón **Menú del panel**.

| Grupo | Sección | Dónde | Quién la ve |
| --- | --- | --- | --- |
| Espacio | Inicio | `/panel` | Todas las personas del espacio |
| Espacio | Lectores y grupos | `/aula?vista=lectores` | Titular, docentes, acompañantes |
| Espacio | Actividades y materiales | `/aula?vista=actividades` | Titular, docentes, acompañantes |
| Espacio | Seguimiento | `/acompanar` | Titular, docentes, acompañantes |
| Administración | Equipo docente / Personas que acompañan | `/panel?seccion=equipo` | Titular |
| Administración | Plan y plazas / Plan y uso | `/panel?seccion=plan` | Todas |
| Administración | Actividad del espacio | `/panel?seccion=actividad` | Titular |
| Administración | Mis espacios | `/panel?seccion=espacios` | Todas |

`/aula` sin `vista` sigue mostrando todo, para que funcionen los enlaces, las redirecciones y los flujos que encadenan un material y un lector.

## Cuentas sin códigos de invitación

- **Equipo**: la persona titular crea la cuenta de cada docente (colegio) o acompañante (familia) con su correo y una **contraseña temporal** de al menos 10 caracteres. En su primer ingreso, `/cuenta/nueva-clave` le pide elegir su contraseña y aceptar privacidad y condiciones; hasta entonces el servicio rechaza cualquier otra operación. Si el correo ya tenía cuenta, solo se le da acceso al espacio. El panel marca «Aún no ha entrado».
- **Lectores**: al añadir un lector, el adulto puede crear un **usuario y una contraseña** (sin correo del niño). Usuario de 3 a 30 caracteres en minúsculas, números, punto, guion o guion bajo, único en toda la plataforma; contraseña de al menos 6. El niño entra en `/aprender` con ellos; el código temporal sigue disponible como alternativa. Las credenciales se pueden restablecer desde el perfil del lector y se borran al eliminar el perfil o retirar al adulto que las creó.
- Las invitaciones anteriores pendientes se pueden revocar; ya no se crean nuevas.

## Avisos de límite

Desde el 80 % de cualquier cuota (perfiles o plazas, asignaciones, materiales, borradores con IA, voz natural e ilustraciones) el Inicio y la sección Plan muestran **«Te queda poco de tu plan»**, y al 100 % **«Llegaste al límite de tu plan»**, con **Mejorar plan** (familias) o **Ampliar plazas** (colegios). Los lectores nunca ven estos avisos y las lecturas asignadas siguen disponibles.

## Heurísticas de usabilidad aplicadas

1. **Visibilidad del estado**: elemento activo del menú, plazas ocupadas, cuotas con medidor y avisos antes del límite.
2. **Lenguaje del usuario**: Lectores, Equipo docente, Plan y plazas; sin códigos técnicos.
3. **Control y libertad**: cada sección se abre sola y el menú permite volver a cualquier otra.
4. **Consistencia**: el mismo armazón en el panel y el aula.
5. **Prevención de errores**: confirmaciones para retirar accesos, contraseñas con longitud mínima y aviso si el correo ya tenía cuenta.
6. **Reconocer antes que recordar**: iconos con texto y secciones agrupadas.
7. **Flexibilidad**: vistas enfocadas desde el menú y la vista completa del aula para tareas encadenadas.
8. **Diseño minimalista**: una sección a la vez, en lugar de una página larga mezclada.
9. **Ayuda ante errores**: mensajes en español con la acción siguiente.
10. **Ayuda y documentación**: acceso a Ayuda en el propio menú.
