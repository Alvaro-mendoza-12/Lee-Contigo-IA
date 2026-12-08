# Lectura y creación en el espacio infantil

Una cuenta adulta o un código de lector dan acceso a la biblioteca. La página pública presenta el producto. La biblioteca, los libros completos y el taller se abren después de que el servidor compruebe la sesión.

## Biblioteca y colecciones

**Escoge una portada y empezamos** presenta una colección por vez. Amigos, Naturaleza y Aventuras tienen una ilustración propia. **Ya los leíste** recupera cuentos terminados. Las portadas indican título, dificultad, tema y minutos aproximados. Elegir una portada abierta lleva al texto. El marcador permite seguir en la palabra y el párrafo guardados. En móvil, los botones de la colección y el desplazamiento táctil permiten recorrer las portadas.

**Mi recorrido de biblioteca** reúne el historial de cuentos y los reconocimientos por actividades de ese perfil en el dispositivo. Los textos que llegan del aula aparecen en **Mi camino de lectura** y sus resultados individuales se conservan en el servidor.

## Qué encuentra cada persona al crear

- El lector elige ilustraciones para un inicio, un nudo y un desenlace. Puede revisar las tres páginas, cambiar una escena, guardar el libro y borrarlo desde el taller. Las escenas editoriales funcionan sin proveedor de IA ni texto libre. El dispositivo conserva un libro de tres escenas por perfil durante siete días desde que se guarda.
- La persona adulta puede combinar personaje, lugar y aventura en la mesa visual, pasar la combinación al campo de idea y editarla. Revisar la idea y acompañar la generación es obligatorio. Una edición posterior del texto o de la dificultad requiere repetir esa confirmación. El taller conserva la estantería de libros creados, los ajustes de lectura, la ilustración y las preguntas de comprensión. Si se alcanza la cuota, muestra uso, límite, fecha de renovación y acceso al panel adulto.

## Cómo avanza un lector del aula

En la entrada de estudiantes puedes escribir o pegar el código con espacios o guiones. El formulario muestra un ejemplo permanente de los cuatro grupos y conserva lo escrito si debes corregirlo.

El lector entra con su código y ve su alias, el avatar elegido y una lectura para continuar. Una actividad que ya tiene un intento se ofrece primero. El mapa muestra cuatro estaciones por página y permite escoger pendientes o terminadas. Cada estación abre la actividad real e indica si se resolvió al primer intento, con una pista o si queda para conversar. Cuando el adulto indica una meta semanal, el lector ve el número de actividades completadas esa semana. Para los textos de la colección editorial, las habilidades practicadas se cuentan a partir de lecturas terminadas. Terminar uno de estos textos abre su palabra explicada y una actividad de creación o conversación. La puntuación de la biblioteca no decide la etapa escolar ni determina una evaluación clínica.

Los marcadores y los libros locales se guardan con un identificador opaco distinto por cuenta o lector. El cambio de perfil en un dispositivo compartido abre otra estantería. Los datos del navegador anteriores a esta separación carecen de un titular verificable y se mantienen fuera de las nuevas estanterías. La voz y el tamaño de letra conservan sus ajustes de dispositivo.

## Referencias de diseño

Khan Academy Kids presenta un recorrido individual junto a una biblioteca de libre elección dentro de su aplicación. LeeContigo adapta esa distinción con una actividad recomendada en el mapa y acceso a otras portadas. Un adulto puede comprobar cada respuesta que alimenta el recorrido. [Khan Academy Kids](https://www.khanacademy.org/kids)

ScratchJr propone crear con personajes y escenarios que pueden elegirse visualmente. Su currículo de narración utiliza una secuencia de inicio, desarrollo y cierre. El taller de LeeContigo lleva esa estructura a tres páginas de lectura originales y permite revisar las elecciones antes de guardar el libro. [ScratchJr, crear personajes y escenarios](https://scratchjr.org/familydays) · [ScratchJr, currículo de narración](https://www.scratchjr.org/curricula/animatedgenres/story.pdf)

## Letras más separadas

En **Ajustes de lectura** (cuentos de la biblioteca y libros creados) y en la barra de letra de los libros del aula, «Letras más separadas» amplía la separación entre letras (0,12 em) y entre palabras, y el interlineado. Ayuda a muchos lectores que empiezan y a niños con dificultades de lectura: con mayor espaciado, niños con dislexia leyeron más rápido y con menos errores sin entrenamiento previo. La elección se guarda solo en el dispositivo, se aplica a todas las superficies de lectura y la altura de las páginas se ajusta sola, sin cortar el texto. [Zorzi et al., PNAS 2012](https://doi.org/10.1073/pnas.1205566109) · [Prueba](../tests/e2e/espaciado-lectura.spec.ts)

## Lectura repetida y fluidez

En **Herramientas › Lee otra vez, más fluido**, el lector escucha un fragmento de un cuento leído en voz alta, lo lee después y lo repite hasta tres veces. Mientras lee, una persona adulta toca las palabras que se leen mal o se saltan; al terminar, LeeContigo muestra las palabras correctas por minuto, la precisión, las palabras para repasar y cuánto avanzó respecto a la primera lectura.

- En español la decodificación se aprende pronto y la fluidez es el principal obstáculo entre los 6 y los 12 años. La lectura repetida con un modelo es una de las prácticas con más evidencia para mejorarla (Therrien, 2004); el audio ayuda cuando marca el ritmo, por eso se escucha antes de leer.
- No usa reconocimiento de voz: con niños hispanohablantes los sistemas comerciales aún fallan con frecuencia. No se graba la voz y el historial se guarda solo en el dispositivo, separado por cuenta o lector.
- Compara al lector consigo mismo. Las normas de velocidad por grado en español son escasas y difieren entre países, así que la herramienta no etiqueta al niño ni lo ordena frente a otros.

[Herramienta](../app/herramientas/fluidez/page.tsx) · [Cálculos](../lib/fluency.ts) · [Prueba](../tests/e2e/fluidez.spec.ts)
