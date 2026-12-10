# Entrada y experiencia lectora de LeeContigo

## Portada y acceso

«¿Qué leer después?» abre con la maceta de *La semilla viajera*. La portada y la presentación comparten cinco ilustraciones que cambian cada dos segundos cuando la siguiente está lista. Tocar la ilustración permite pausar y reanudar el pase. Con teclado, el foco muestra esa misma acción y se activa con Intro o Espacio. La página respeta el movimiento reducido y suspende la rotación en pestañas ocultas. «Comenzar» abre el acceso, y debajo están las opciones para familias y colegios y los doce momentos de la demostración.

Las lecturas completas, la práctica y las herramientas consultan la sesión en el servidor. Una persona adulta puede crear su cuenta familiar o institucional y obtiene un espacio propio. Incorporar adultos a un espacio existente requiere una invitación y confirmar el buzón. Los estudiantes usan un código temporal y no necesitan correo. Los expedientes del piloto siguen siendo ficticios.

## Decisiones de diseño e investigación

- Elegir un título con su portada facilita la entrada a la lectura. Adoptamos colecciones que muestran una estantería a la vez. El camino de actividades asignadas muestra qué puede hacer ahora el estudiante y qué terminó. El progreso de ese camino sale del registro del aula. [Biblioteca de Reading Eggs](https://support.readingeggs.com/support/solutions/articles/245836-how-to-access-the-library-on-reading-eggs) · [Seguimiento de Reading Eggs](https://support.readingeggs.com/support/solutions/articles/266680-how-can-i-track-my-child-s-progress-)
- La ficha de acompañamiento reúne al lector autorizado, el objetivo de la semana y las prácticas recomendadas. El adulto puede asignar una lectura, preparar una conversación y abrir el historial. [Herramientas familiares de Khan Academy](https://support.khanacademy.org/hc/en-us/articles/360039664491-What-can-I-do-from-the-Khan-Academy-Parent-Dashboard)
- Los límites de creación se ven desde el entorno adulto con uso y fecha de reinicio. Se aplica una cuota de asignaciones separada y una capacidad de materiales propios. El contenido asignado y el historial permanecen disponibles al alcanzar una cuota. [Uso y renovación de cuotas de ChatGPT](https://help.openai.com/en/articles/20001625-understanding-chatgpt-and-codex-usage-limits)

## Cuotas y precios

La oferta empieza con un lector en Gratuito. Individual amplía la capacidad de creación y guardado de un lector. Familia incluye hasta tres perfiles y seguimiento individual. Las nuevas pruebas institucionales admiten 30 lectores ficticios durante seis semanas. Después se aplican las cuotas de Colegio gratuito y se conserva el trabajo. Colegio prevé precios por plaza para toda la institución, con un mínimo de 25 y cálculo de ampliaciones por los meses restantes. El botón de pago está en demostración. [Modelo comercial escolar](modelo-colegios.md)

Los límites salen del catálogo `servidor-cuentas/plan-limits.json`. La cuota semanal está anclada al lunes a las 00:00 de Lima. Una asignación nueva por perfil consume una unidad. Repetir una asignación existente no la duplica ni gasta otra unidad. La capacidad cuenta materiales propios activos. Consultar el catálogo o volver a leer una actividad existente no consume asignaciones. Una solicitud de borrador que inicia trabajo con el proveedor consume una unidad, porque el proveedor puede procesarla aunque la respuesta termine con un error. La cuota de IA pertenece a la cuenta adulta y toma la capacidad máxima entre sus planes vigentes. El servicio además aplica un presupuesto configurable de solicitudes con el parámetro `LEECONTIGO_MAX_STORIES_PER_WEEK` (180 de forma predeterminada).

La modalidad gratuita sirve para ensayar una actividad por día lectivo. El plan Individual amplía esa frecuencia y la conservación de materiales, sin repartir capacidad entre varios perfiles. Las cifras limitan el coste mientras se mide cuánto tiempo ahorra la preparación, cuántas actividades se reutilizan y qué valoran quienes renuevan. Esta fase todavía no mide disposición a pagar ni mejora atribuible a LeeContigo. [Comparativo y modelo](valor-y-demostracion.md)

## Verificación

La revisión visual de la portada, planes, colegios, alta, entrada infantil, privacidad, ayuda y presentación se realizó a 320, 390, 768 y 1440 píxeles. Las 32 visitas se comprobaron con axe y sin desbordamiento horizontal. El carrusel se verificó también con reproducción y controles manuales. El registro directo, la confirmación del buzón, el aislamiento entre lectores y el recorrido de las actividades se ensayan con una base SQLite sintética. El servidor se probó al alcanzar la capacidad de perfiles, materiales y asignaciones. También se ensayaron el cambio de semana, el vencimiento de la prueba escolar, la migración de la base v5 y la restauración cifrada.

Los libros y marcadores anteriores a la separación de perfiles siguen en el navegador original. Al pasar a bibliotecas privadas por cuenta, esos datos anteriores no se atribuyen automáticamente a ningún perfil. [Experiencia infantil](experiencia-infantil-beta.md) · [Registro y verificación del buzón](registro-directo.md) · [Cuotas y acompañamiento](acompanar-y-limites.md)
