import type { Stage } from "./learning";
import type { PilotForm, PilotSkill } from "./pilot-reading";
import { observationLabels, type Support } from "./weekly-plan.ts";

type CalibrationMark = Support | "sin_observar";

export const calibrationMarks = {
  ...observationLabels,
  sin_observar: "Sin observar",
} satisfies Record<CalibrationMark, string>;

type CalibrationCase = {
  id: string;
  stage: Stage;
  form: PilotForm;
  skill: PilotSkill;
  transcript: readonly string[];
  reference: CalibrationMark;
  reasoning: string;
};

export const calibrationCases: readonly CalibrationCase[] = [
  {
    id: "comprension-letra-grande",
    stage: "inicial",
    form: "a",
    skill: "comprehension",
    transcript: [
      "La docente entrega la misma ficha en letra grande y lee la consigna en voz alta.",
      "El lector señala el segundo párrafo y dice «Teo trajo una caja y adentro había tres sobres».",
    ],
    reference: "independiente",
    reasoning:
      "El lector explicó la ayuda de Teo y localizó la evidencia. La letra grande y la lectura de la consigna facilitaron el acceso sin orientar dónde buscar.",
  },
  {
    id: "vocabulario-justificacion",
    stage: "fluidez",
    form: "a",
    skill: "vocabulary",
    transcript: [
      "La lectora dice «Se puede ver por la funda», sin señalar una pista.",
      "La docente le pide leer la oración siguiente. La lectora señala «se alcanzaban a ver las portadas» y explica por qué esa frase le sirve.",
    ],
    reference: "juntos",
    reasoning:
      "Ya conocía el sentido. Completó el criterio cuando la docente le indicó dónde buscar la evidencia.",
  },
  {
    id: "escritura-orden",
    stage: "fluidez",
    form: "b",
    skill: "writing",
    transcript: [
      "El lector escribe «Usaron fundas porque entraba llovizna. Después protegieron los dibujos».",
      "La docente le pide que cuente qué hicieron primero y después con las fundas. El lector relee sus oraciones y las deja iguales.",
    ],
    reference: "en_proceso",
    reasoning:
      "Explicó por qué protegieron los dibujos. Falta describir la reserva de fundas y su reparto, incluso después de la pista.",
  },
  {
    id: "ortografia-uso",
    stage: "fluidez",
    form: "b",
    skill: "spelling",
    transcript: [
      "La lectora escribe «El agua pasó por un tubo».",
      "Explica «Tubo es por donde corre el agua. No dice que alguien tuvo que hacer algo».",
    ],
    reference: "independiente",
    reasoning:
      "Eligió la grafía adecuada y justificó su elección con la función que cumple la palabra en la frase.",
  },
  {
    id: "problema-comprobacion",
    stage: "interpretacion",
    form: "a",
    skill: "problem",
    transcript: [
      "El lector contesta «Seis kilómetros por hora», pero deja vacía la comprobación.",
      "La docente le indica que sume la diferencia al menor de los dos valores. El lector anota «10 + 6 = 16» y coteja el 16 con el texto.",
    ],
    reference: "juntos",
    reasoning:
      "Obtuvo el resultado y su unidad al inicio. La pista le permitió completar la comprobación.",
  },
  {
    id: "comprension-pista",
    stage: "interpretacion",
    form: "b",
    skill: "comprehension",
    transcript: [
      "La lectora responde «Porque iban a grabar» y se detiene.",
      "La docente le pide comparar cuándo se tomaron las primeras medidas. La lectora señala el lunes al mediodía y el martes al final de la tarde. Explica que por eso hicieron una nueva prueba a la misma hora.",
    ],
    reference: "juntos",
    reasoning:
      "Tras la indicación, usó los dos datos de tiempo para justificar por qué convenía repetir la medición.",
  },
  {
    id: "vocabulario-contexto",
    stage: "inicial",
    form: "b",
    skill: "vocabulary",
    transcript: [
      "El lector dice «Ligera quiere decir rápida».",
      "La docente le pide releer lo que hizo Milo con la bolsa. El lector señala que la levantó con una mano y vuelve a decir «Porque lo hizo rápido».",
    ],
    reference: "en_proceso",
    reasoning:
      "Encontró la acción del texto. Todavía interpreta la rapidez como el sentido de la palabra y la pista apunta al peso.",
  },
  {
    id: "escritura-interrumpida",
    stage: "inicial",
    form: "a",
    skill: "writing",
    transcript: [
      "La lectora termina de leer el cuento.",
      "Suena el timbre antes de que la docente le dé la consigna de escritura. La actividad queda para el día siguiente.",
    ],
    reference: "sin_observar",
    reasoning:
      "La lectora aún no tuvo ocasión de escribir la oración. La siguiente sesión permitirá observar este criterio.",
  },
  {
    id: "ortografia-revision",
    stage: "interpretacion",
    form: "a",
    skill: "spelling",
    transcript: [
      "El lector escribe «¿Porque midieron otra vez?» y responde «Por qué antes midieron a horas distintas».",
      "La docente le pide distinguir qué expresión pregunta por la razón y cuál la explica. El lector corrige su texto a «¿Por qué midieron otra vez? Porque antes midieron a horas distintas».",
    ],
    reference: "juntos",
    reasoning:
      "La revisión con la pista permitió que diferenciara ambas expresiones en su propia pregunta y respuesta.",
  },
  {
    id: "problema-representacion",
    stage: "inicial",
    form: "a",
    skill: "problem",
    transcript: [
      "La lectora dibuja siete marcas y rodea cuatro. Dice «Faltan tres sobres».",
      "Vuelve a contar las cuatro marcas rodeadas y las tres que quedaron afuera. Dice «Juntas llegan a siete».",
    ],
    reference: "independiente",
    reasoning:
      "Representó la situación y comprobó con su dibujo que los sobres disponibles y los faltantes cubrían todas las tarjetas.",
  },
];
