import type { Stage } from "./learning";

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
        "Explícale a otro grupo qué problema encontraron y cómo repartieron el agua. Usa «porque» o «después».",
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
