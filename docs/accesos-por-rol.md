# Accesos por rol

**Comenzar** abre la biblioteca. Si falta una sesión válida, el formulario de cuenta conserva ese destino durante el inicio de sesión y la recuperación de contraseña. La biblioteca solo se entrega después de comprobar la sesión. Desde allí, las personas adultas pueden abrir **Mi espacio**.

Para **Mi espacio** y el alta de cuentas, el servidor consulta la cuenta, sus membresías y la vigencia de los espacios. El selector de `/acceso` presenta únicamente los destinos autorizados. Una cuenta con un solo destino entra directamente. El selector vuelve a comprobar la membresía cuando recibe un identificador de espacio.

| Quién entra | Destino | Alcance |
| --- | --- | --- |
| Estudiante | `/aprender` | Código de un solo uso emitido por el adulto. Abre las actividades del perfil ficticio autorizado. |
| Familiar titular o acompañante | `/aula` | Lecturas familiares. La persona invitada solo ve sus perfiles autorizados. |
| Docente | `/aula` | Grupos, materiales y seguimiento habilitados para ese docente. |
| Titular de colegio | `/panel` | Equipo, institución, licencias y plazas de su propio espacio. |
| Operador designado | `/operacion` | Indicadores agregados de espacios, licencias, ocupación y pagos históricos conciliados. Descarga del informe en JSON. |

La falta de membresías lleva a la creación o aceptación de invitaciones en `/panel`. Una licencia vencida o una suspensión dirige al panel de estado. Aceptar una invitación requiere el código vigente y la cuenta adulta destinataria. Las operaciones de aula y administración comprueban los permisos junto a SQLite en cada solicitud. La identidad de Vercel permite acceder al servicio, y la sesión de la persona determina sus permisos dentro del producto. [OWASP, autorización](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html) · [Next.js, autenticación](https://nextjs.org/docs/app/guides/authentication)

## Perfil y sesiones

En `/cuenta`, cada adulto consulta su dirección, el número de sesiones activas y el vencimiento de esta sesión. Puede cerrar las demás sesiones conservando la actual, descargar sus datos o cerrar el acceso en este navegador. Cada sesión caduca a los 30 minutos del inicio. El cambio entre cuenta de estudiante y persona adulta revoca el acceso anterior en el servicio y sustituye la cookie. La recuperación de contraseña y rectificación del correo cierran todas las sesiones. Cuando la cuenta tenía designación de operador, esas dos operaciones también la retiran.

## Designar o retirar a un operador

El esquema v5 comienza con una lista vacía de operadores. La acción solo está disponible mediante la CLI privada del host. El titular debe autorizar a una persona adulta existente y el operador debe comprobar su dirección por un canal verificado. `operator` identifica al responsable del cambio mediante una referencia interna de hasta 48 caracteres, con mayúsculas ASCII, números, guion, punto o subrayado. El siguiente ejemplo usa una dirección reservada.

```sh
printf '%s\n' '{"email":"persona@example.invalid","operator":"RESPONSABLE-QA"}' |
  docker exec -i leecontigo-cuentas-beta node /app/admin.mjs grant-operator --confirm
```

Para retirar el acceso, sustituye `grant-operator` por `revoke-operator`. Un cambio de designación revoca todas las sesiones de esa cuenta. El operador debe identificarse de nuevo. La base conserva la fecha, el cambio, el identificador de cuenta y la referencia operativa en el historial privado. La página y su descarga solo devuelven contadores por tipo de espacio, plazas y totales contables por moneda. La CLI sigue siendo el punto de control de concesiones y revocaciones de licencias.

## Recuperación y verificación

El simulacro aislado `revoke-restored --confirm` elimina las designaciones restauradas. Antes de reabrir un host recuperado, verifica con el titular la lista vigente y repone las designaciones autorizadas mediante la CLI. Una actualización ordinaria desde v4 conserva los datos y comienza con cero operadores. El operador puede verificar cada perfil con los casos sintéticos de `tests/acceso-roles.test.ts` y `tests/integration/roles.spec.ts`. El caso de integración comprueba que los lectores carecen de sesión adulta, que los informes agregados exigen una designación y que retirarla tiene efecto inmediato.
