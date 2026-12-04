import type { Stage, WorkshopVariant } from "./learning";

export function workshopLesson(stage: Stage, variant: WorkshopVariant) {
  return (variant === "nuevo" ? workshopTransfer : literacyWorkshop)[stage];
}

export type WorkshopQuestion = {
  skill: string;
  prompt: string;
  choices: readonly string[];
  correct: number;
  hint: string;
  explanation: string;
};

type WorkshopLesson = {
  title: string;
  passage: readonly string[];
  questions: readonly WorkshopQuestion[];
  writing: {
    prompt: string;
    starter: string;
    checklist: readonly string[];
    example: string;
  };
  observation: string;
};

export const literacyWorkshop: Record<Stage, WorkshopLesson> = {
  inicial: {
    title: "Las semillas de Ana",
    passage: [
      "Ana lleva seis semillas al patio. Pone una semilla en cada vaso.",
      "Solo tiene cuatro vasos. Leo trae otros dos. Juntos plantan todas las semillas.",
    ],
    questions: [
      {
        skill: "Encontrar una pista",
        prompt: "¿Qué hizo Leo para ayudar?",
        choices: ["Trajo agua.", "Trajo dos vasos.", "Llevó seis semillas."],
        correct: 1,
        hint: "Busca «Leo» en el segundo párrafo. Lee las palabras que vienen después.",
        explanation:
          "La frase «Leo trae otros dos» nombra los vasos de la frase anterior.",
      },
      {
        skill: "Escuchar los sonidos",
        prompt: "¿Qué palabra empieza con el mismo sonido que «semilla»?",
        choices: ["Sol", "Luna", "Mesa"],
        correct: 0,
        hint: "Di «sss-emilla» despacio. Haz lo mismo con cada opción y escucha el principio.",
        explanation:
          "Semilla y sol empiezan con el sonido /s/, que se escribe con la letra s en estas dos palabras.",
      },
      {
        skill: "Resolver con el texto",
        prompt: "Antes de que llegue Leo, ¿cuántos vasos le faltan a Ana?",
        choices: ["Cuatro vasos.", "Seis vasos.", "Dos vasos."],
        correct: 2,
        hint: "Dibuja seis semillas. Marca las que ya tienen vaso. Cuenta las que quedan.",
        explanation:
          "Cuatro semillas ya tienen vaso. Quedan dos semillas que necesitan uno.",
      },
    ],
    writing: {
      prompt:
        "Escribe una oración para contar qué hizo Leo y otra para decir qué pasó después.",
      starter: "Leo trajo… Después…",
      checklist: [
        "Dije qué hizo Leo.",
        "Conté qué pasó después.",
        "Empecé con mayúscula y cerré con punto.",
      ],
      example: "Leo trajo dos vasos. Después plantaron todas las semillas.",
    },
    observation:
      "Pide que señale «otros dos» y explique qué son. Observa si puede contar lo que pasó antes de escribirlo.",
  },
  fluidez: {
    title: "Agua para el huerto",
    passage: [
      "El huerto de la escuela recibe poca agua al mediodía. Un tubo pierde agua antes de llegar a las plantas.",
      "El grupo tiene ocho litros. Primero guarda dos para los brotes nuevos. Después reparte lo que queda por igual entre dos jardineras.",
    ],
    questions: [
      {
        skill: "Explicar una causa",
        prompt: "¿Qué pista explica por qué llega poca agua a las plantas?",
        choices: [
          "El tubo pierde agua.",
          "Hay dos jardineras.",
          "El grupo guarda dos litros.",
        ],
        correct: 0,
        hint: "Relee el párrafo que cuenta el problema. El segundo describe lo que el grupo hace después.",
        explanation:
          "La pérdida ocurre en el tubo, antes de que el agua llegue a las plantas.",
      },
      {
        skill: "Distinguir palabras",
        prompt: "Completa la frase. «El ___ llevaba agua hasta el huerto.»",
        choices: ["tuvo", "tubo"],
        correct: 1,
        hint: "La frase necesita el nombre de un objeto. Busca cómo se escribe en el primer párrafo.",
        explanation:
          "Tubo es el objeto por donde pasa el agua. Tuvo viene del verbo tener, como en «El grupo tuvo una idea».",
      },
      {
        skill: "Ordenar los pasos",
        prompt: "¿Cuántos litros recibe cada jardinera?",
        choices: ["Cuatro litros.", "Seis litros.", "Tres litros."],
        correct: 2,
        hint: "Dibuja los ocho litros. Separa los que van a los brotes y reparte solo el resto.",
        explanation:
          "Al guardar dos litros quedan seis. Repartir seis por igual entre dos jardineras da tres litros a cada una.",
      },
    ],
    writing: {
      prompt:
        "Explícale a otro grupo qué problema encontraron y cómo repartieron el agua. Usa «tubo» y un conector, como «porque» o «después».",
      starter: "Llegaba poca agua porque… Después, el grupo…",
      checklist: [
        "Expliqué por qué llegaba poca agua.",
        "Conté qué hicieron primero y qué pasó después.",
        "Releí cómo escribí «tubo».",
      ],
      example:
        "Llegaba poca agua porque el tubo perdía agua. Primero guardaron dos litros para los brotes. Después dieron tres litros a cada jardinera.",
    },
    observation:
      "Pide que diferencie la causa del problema de la solución. En el reparto, observa si puede explicar por qué aparta dos litros primero.",
  },
  interpretacion: {
    title: "¿Qué banco da más sombra?",
    passage: [
      "El grupo debe elegir un banco para leer al mediodía. El lunes midió la sombra del banco del patio a las doce: 90 centímetros.",
      "El martes midió el banco del jardín a las cuatro de la tarde: 120 centímetros. Julia propuso medir los dos bancos a las doce del mismo día antes de elegir.",
    ],
    questions: [
      {
        skill: "Contrastar la evidencia",
        prompt: "¿Por qué conviene repetir la comparación?",
        choices: [
          "Porque los dos bancos tienen el mismo nombre.",
          "Porque midieron a horas y en días distintos.",
          "Porque medir en centímetros impide comparar.",
        ],
        correct: 1,
        hint: "Subraya cuándo hicieron cada medición. Piensa qué pasa con la sombra cuando cambia la hora.",
        explanation:
          "Las mediciones se hicieron en momentos distintos. Para decidir sobre el mediodía, conviene observar los dos bancos a esa hora y en condiciones similares.",
      },
      {
        skill: "Escribir una razón",
        prompt:
          "Completa la explicación. «Julia quiere repetir la prueba ___ la sombra cambia con la hora.»",
        choices: ["por qué", "porqué", "porque"],
        correct: 2,
        hint: "Lee la frase como respuesta a «¿Por qué quiere repetirla?». El espacio introduce una causa.",
        explanation:
          "Se escribe «porque» cuando introduce una causa. Usamos «por qué» para preguntar y «el porqué» como sustantivo.",
      },
      {
        skill: "Decidir con datos",
        prompt:
          "Si al mediodía miden 110 cm en el patio y 80 cm en el jardín, ¿qué banco tiene más sombra en esa medición?",
        choices: [
          "El del patio, por 30 cm.",
          "El del jardín, por 30 cm.",
          "Tienen la misma sombra.",
        ],
        correct: 0,
        hint: "Usa los dos números de esta nueva medición. ¿Cuál es mayor? ¿Cuánto le falta al menor para alcanzarlo?",
        explanation:
          "En la nueva medición, 110 es mayor que 80 y la diferencia es de 30 cm.",
      },
    ],
    writing: {
      prompt:
        "Al mediodía, el patio dio 110 cm de sombra y el jardín, 80 cm. Recomienda un banco. Escribe tu decisión, una prueba y cuándo la volverías a comprobar.",
      starter: "Recomiendo… porque la medición… Volvería a comprobarlo si…",
      checklist: [
        "Dije qué banco recomiendo.",
        "Usé los datos de la nueva medición para justificarlo.",
        "Expliqué cuándo convendría volver a medir.",
      ],
      example:
        "Recomiendo el banco del patio para leer al mediodía. Tuvo 110 cm de sombra frente a 80 cm en el jardín. Volvería a medir si la lectura cambia de hora.",
    },
    observation:
      "Observa si distingue las mediciones iniciales de los datos comparables y reconoce en qué condiciones cambiaría su decisión.",
  },
};

export const workshopTransfer: Record<Stage, WorkshopLesson> = {
  inicial: {
    title: "Las macetas de Mara",
    passage: [
      "Mara trae ocho semillas. Quiere poner una en cada maceta.",
      "Hay cinco macetas en la mesa. Omar acerca otras tres. Al final ponen tierra en todas.",
    ],
    questions: [
      {
        skill: "Encontrar una pista",
        prompt: "¿Qué acercó Omar?",
        choices: ["Tres semillas.", "Tres mesas.", "Tres macetas."],
        correct: 2,
        hint: "Lee las dos primeras frases del segundo párrafo. ¿De qué están hablando?",
        explanation:
          "«Otras tres» se refiere a las macetas que están en la mesa.",
      },
      {
        skill: "Escuchar los sonidos",
        prompt: "¿Qué palabra empieza con el mismo sonido que «maceta»?",
        choices: ["Nido", "Mapa", "Pala"],
        correct: 1,
        hint: "Di cada palabra lentamente y escucha el sonido con que empiezas.",
        explanation:
          "Maceta y mapa empiezan con el sonido /m/, que se escribe con m.",
      },
      {
        skill: "Resolver con el texto",
        prompt: "Antes de que llegue Omar, ¿cuántas macetas faltan?",
        choices: ["Tres macetas.", "Cinco macetas.", "Ocho macetas."],
        correct: 0,
        hint: "Dibuja una marca por cada semilla. Tacha las que ya tienen su maceta y cuenta las demás.",
        explanation:
          "De las ocho semillas, cinco ya tienen maceta. Quedan tres sin maceta.",
      },
    ],
    writing: {
      prompt: "Escribe qué hizo Omar y qué pasó después.",
      starter: "Omar acercó… Después…",
      checklist: [
        "Dije qué acercó Omar.",
        "Conté qué hicieron al final.",
        "Usé mayúscula al empezar y punto al terminar.",
      ],
      example: "Omar acercó tres macetas. Al final pusieron tierra en todas.",
    },
    observation:
      "Comprueba si explica a qué se refiere «otras tres» y si ordena la acción de Omar y lo que hicieron después.",
  },
  fluidez: {
    title: "Los carteles de la feria",
    passage: [
      "Llovió en la feria y los carteles de papel se mojaron. Lara tuvo una idea para protegerlos con fundas.",
      "Tenían diez fundas. Guardaron dos para los carteles de la entrada y repartieron el resto por igual entre dos mesas.",
    ],
    questions: [
      {
        skill: "Explicar una causa",
        prompt: "¿Por qué hizo falta proteger los carteles?",
        choices: [
          "Porque solo tenían dos mesas.",
          "Porque la lluvia los mojó.",
          "Porque la entrada ya tenía fundas.",
        ],
        correct: 1,
        hint: "Busca en el primer párrafo qué pasó antes de que Lara propusiera usar fundas.",
        explanation:
          "El primer párrafo relaciona la lluvia con los carteles mojados.",
      },
      {
        skill: "Distinguir palabras",
        prompt:
          "Completa la frase. «Lara ___ una idea para proteger los carteles».",
        choices: ["tuvo", "tubo"],
        correct: 0,
        hint: "Prueba leer la frase en presente. ¿Qué palabra ocuparía el espacio si ocurriera ahora?",
        explanation:
          "Tuvo pertenece al verbo tener. En presente, diríamos «Lara tiene una idea». Un tubo es un objeto.",
      },
      {
        skill: "Ordenar los pasos",
        prompt: "¿Cuántas fundas recibe cada mesa?",
        choices: ["Cinco fundas.", "Ocho fundas.", "Cuatro fundas."],
        correct: 2,
        hint: "Aparta primero las fundas de la entrada. Reparte entre las mesas solo las que queden.",
        explanation:
          "Al guardar dos fundas quedan ocho. Las dos mesas reciben cuatro cada una.",
      },
    ],
    writing: {
      prompt:
        "Explica por qué usaron fundas y cómo las repartieron. Usa «tuvo una idea» y un conector, como «porque» o «después».",
      starter: "Lara tuvo una idea porque… Después…",
      checklist: [
        "Expliqué qué pasó con los carteles.",
        "Describí el orden del reparto.",
        "Revisé cómo escribí «tuvo».",
      ],
      example:
        "Lara tuvo una idea porque la lluvia mojó los carteles. Primero guardaron dos fundas para la entrada. Después dieron cuatro a cada mesa.",
    },
    observation:
      "Pide que justifique la causa con el primer párrafo y que explique por qué apartó dos fundas antes del reparto.",
  },
  interpretacion: {
    title: "Dos caminos hacia la escuela",
    passage: [
      "El grupo quiere saber qué camino le toma menos tiempo a paso tranquilo. Ivo tardó 12 minutos por el parque cuando el piso estaba seco.",
      "Elena tardó 17 minutos por la plaza después de llover. Luz propuso que la misma persona probara ambos caminos, a paso tranquilo y en condiciones parecidas.",
    ],
    questions: [
      {
        skill: "Contrastar la evidencia",
        prompt: "¿Por qué conviene probar los dos caminos otra vez?",
        choices: [
          "Porque caminaron personas distintas y en condiciones diferentes.",
          "Porque tardaron exactamente lo mismo.",
          "Porque los minutos sirven solo para medir un camino.",
        ],
        correct: 0,
        hint: "Compara quién caminó y cómo estaba el piso en cada prueba.",
        explanation:
          "La persona y el estado del piso pueden afectar el tiempo. Mantener parecidas esas condiciones hace más útil la comparación.",
      },
      {
        skill: "Escribir una razón",
        prompt:
          "Completa la explicación. «Luz quiere repetir la prueba ___ las condiciones fueron distintas».",
        choices: ["porqué", "porque", "por qué"],
        correct: 1,
        hint: "En esta oración, lo que sigue al espacio explica una causa.",
        explanation:
          "Porque introduce la causa. Por qué se usa para preguntar y el porqué es un sustantivo.",
      },
      {
        skill: "Decidir con datos",
        prompt:
          "En la prueba nueva, la misma persona tarda 13 minutos por el parque y 9 por la plaza. ¿Qué camino toma menos tiempo en esa prueba?",
        choices: [
          "El del parque, por cuatro minutos.",
          "Ambos tardan lo mismo.",
          "El de la plaza, por cuatro minutos.",
        ],
        correct: 2,
        hint: "Localiza los tiempos de la prueba nueva. Resta el menor del mayor para hallar la diferencia.",
        explanation:
          "Nueve minutos son menos que trece. En esta prueba, el camino de la plaza tarda cuatro minutos menos.",
      },
    ],
    writing: {
      prompt:
        "En la prueba nueva, el parque tomó 13 minutos y la plaza, 9. Recomienda un camino, apóyate en esos tiempos y di cuándo lo comprobarías otra vez.",
      starter: "Recomiendo… porque… Volvería a comprobarlo si…",
      checklist: [
        "Dije qué camino recomiendo.",
        "Usé los tiempos de la prueba nueva para justificarlo.",
        "Expliqué en qué condiciones volvería a medir.",
      ],
      example:
        "Recomiendo la plaza porque en la nueva prueba tomó 9 minutos y el parque, 13. Volvería a medir si cambia el estado del piso.",
    },
    observation:
      "Comprueba si usa la segunda medición para justificar la recomendación y si reconoce qué condición podría cambiar el resultado.",
  },
};
