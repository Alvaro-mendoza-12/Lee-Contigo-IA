export function initializeReadingAnswers(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS reading_task_answers (
    task_id TEXT NOT NULL REFERENCES learning_tasks(id) ON DELETE CASCADE,
    revision INTEGER NOT NULL CHECK(revision IN (0,1)),
    choice INTEGER NOT NULL CHECK(choice IN (0,1,2)),
    PRIMARY KEY(task_id,revision)
  ) STRICT`);
}

export const answerJoins = `
  LEFT JOIN reading_task_answers first_answer ON first_answer.task_id=t.id AND first_answer.revision=0
  LEFT JOIN reading_task_answers retry_answer ON retry_answer.task_id=t.id AND retry_answer.revision=1`;

export const answerFields =
  "m.question,m.choices,m.correct,first_answer.choice AS firstChoice,retry_answer.choice AS retryChoice";

export function readingAnswerRecord({
  question,
  choices,
  correct,
  firstChoice,
  retryChoice,
  key,
}) {
  if (firstChoice == null && retryChoice == null) return null;
  const options = JSON.parse(choices);
  const feedback =
    firstChoice != null && firstChoice !== correct
      ? readingFeedback(key)
      : null;
  return {
    question,
    first: options[firstChoice] ?? null,
    retry: options[retryChoice] ?? null,
    expected: options[correct],
    coach: feedback?.prompts[firstChoice] ?? null,
    focus: feedback?.focus?.[firstChoice] ?? null,
  };
}

// Prompts address the choice and point back to the text. They do not infer why it was chosen.
const editorialFeedback = new Map([
  [
    "taller-lana",
    {
      explanation:
        "Primero suena «la» y después «na». Al decirlas seguidas se forma «lana».",
      prompts: [
        "Escucha la primera vocal de «la». ¿Oyes una a o una u?",
        null,
        "Di despacio la primera sílaba. ¿Es «la» o «li»?",
      ],
    },
  ],
  [
    "mapa-mateo",
    {
      explanation:
        "«Ma» va primero y «pa» va después. Al juntarlas se forma «mapa».",
      prompts: [
        null,
        "Escucha la primera sílaba. ¿Dijiste «ma» o «ta»?",
        "Compara cómo suenan «pa» y «ta» al final de la palabra.",
      ],
    },
  ],
  [
    "pan-vecinos",
    {
      explanation:
        "La última frase dice que Teo repartió el pan cuando ya se había enfriado.",
      prompts: [
        null,
        "¿Amasó el pan antes del horno o después? Busca el paso que viene al salir del horno.",
        "Relee qué pasó con el pan justo antes de repartirlo.",
      ],
    },
  ],
  [
    "dibujo-en-la-sala",
    {
      explanation:
        "«Cuando la pintura se secó, colgó su dibujo». Primero se secó la pintura y luego Eva lo colgó.",
      prompts: [
        "Encuentra cuándo dibujó el sol. ¿Fue antes o después de pintar el fondo?",
        null,
        "Colgar es el último paso. Busca qué ocurrió justo antes.",
      ],
    },
  ],
  [
    "semillas-prueba",
    {
      explanation:
        "Cambió la luz y también el agua. Si ambas bandejas reciben la misma cantidad de agua, se puede comparar mejor el efecto de la luz.",
      prompts: [
        "Busca cuánta agua recibió cada bandeja. ¿Esa cantidad fue igual?",
        null,
        "Relee las dos condiciones de la prueba. Además de la luz, ¿qué cambió?",
      ],
    },
  ],
  [
    "prueba-de-las-rampas",
    {
      explanation:
        "En una rampa Luz empujó el carrito y en la otra lo soltó. Si lo suelta igual en ambas, puede comparar lo que cambia por la superficie.",
      prompts: [
        "La superficie es lo que Luz quiere comparar. Revisa qué más hizo de manera diferente.",
        "El carrito fue el mismo. Busca qué hizo Luz justo antes de que rodara.",
        null,
      ],
    },
  ],
  [
    "feria-oficios",
    {
      explanation:
        "La tejedora pide una mesa para enseñar su oficio. La organizadora reserva un paso ancho para quienes visitan la feria.",
      prompts: [
        "Relee para qué quiere la mesa la tejedora y para qué quiere el pasillo la organizadora.",
        "Busca las palabras de cada autora. ¿Qué propone cada una para la feria?",
        null,
      ],
    },
  ],
  [
    "cartas-del-ensayo",
    {
      explanation:
        "Nadia quiere que se oiga su voz en la grabación. Bruno pide espacio para que el grupo pueda moverse al bailar.",
      prompts: [
        null,
        "¿Quién escribió sobre grabar el cuento? ¿Quién habló del grupo de danza?",
        "Vuelve a leer la respuesta de Bruno. ¿Qué necesita su grupo?",
      ],
    },
  ],
  [
    "tinta-grabado",
    {
      explanation:
        "Al levantar la hoja quedan sus líneas marcadas en el papel. Esa huella es la impresión.",
      prompts: [
        null,
        "¿La frase cuenta lo que sintió Ada o lo que quedó en el papel?",
        "Fíjate dónde quedaron las líneas después de levantar la hoja.",
      ],
      focus: [null, null, "elemento_cercano"],
    },
  ],
  [
    "papel-con-tiza",
    {
      explanation:
        "El borde y las letras que sobresalen forman el relieve. Al pasar la tiza aparecen sus formas.",
      prompts: [
        "Busca lo que apareció en el papel. ¿El texto dice cuánto vale la moneda?",
        null,
        "La tiza ayuda a ver las formas. ¿Cuáles se veían en el papel?",
      ],
      focus: [null, null, "elemento_cercano"],
    },
  ],
  [
    "caja-recuerdos",
    {
      explanation:
        "La lista de precios y el programa son recuerdos del barrio. Las fechas permiten ordenar esas historias.",
      prompts: [
        "Busca para qué guardaron la lista y el programa en la misma caja.",
        "El concierto es uno de los recuerdos. ¿Qué otra historia guarda la caja?",
        null,
      ],
      focus: [null, "detalle_aislado", null],
    },
  ],
  [
    "album-sonidos-barrio",
    {
      explanation:
        "La campana y el serrucho forman parte de un álbum que guarda cómo sonaba el barrio.",
      prompts: [
        null,
        "La campana es un ejemplo. ¿Qué otro sonido guardaron y para qué?",
        "El serrucho es solo uno de los sonidos. ¿Qué cuenta el álbum entero?",
      ],
      focus: [null, "detalle_aislado", "detalle_aislado"],
    },
  ],
  [
    "agua-para-perro",
    {
      explanation:
        "El texto dice que el hermano trajo una pelota. Camila fue quien llenó la taza con agua.",
      prompts: [
        "¿Quién llenó la taza? Busca ahora la oración que habla del hermano.",
        "Compara lo que hizo Camila con lo que trajo su hermano.",
        null,
      ],
    },
  ],
  [
    "huellas-sin-sendero",
    {
      explanation:
        "Las huellas aparecen junto a la orilla y faltan al otro lado del puente. Juntas sugieren que la persona se desvió.",
      prompts: [
        "Si hubiera cruzado, ¿dónde esperarías encontrar más huellas? Compara los dos lados.",
        null,
        "Busca qué pistas quedaron en el suelo y sigue ese recorrido.",
      ],
    },
  ],
  [
    "surco-huerto",
    {
      explanation:
        "Mara coloca las semillas dentro de una hendidura en la tierra. El surco es la abertura donde las pone.",
      prompts: [
        "La semilla va dentro del surco. ¿Qué palabras describen el lugar donde la ponen?",
        null,
        "Busca si el texto describe una herramienta o una forma en la tierra.",
      ],
      focus: ["elemento_cercano", null, null],
    },
  ],
  [
    "acera-sombra",
    {
      explanation:
        "El texto compara dos caminos y explica por qué Nora eligió el que tenía sombra.",
      prompts: [
        "Busca qué diferencia había entre los caminos y cuál eligió Nora.",
        null,
        "Relee el final. ¿Qué le permitió caminar con más frescura?",
      ],
    },
  ],
]);

export const readingFeedback = (key) => editorialFeedback.get(key);
