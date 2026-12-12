import type { Stage, WorkshopVariant } from "./learning";
import type { ProblemModel } from "./workshop-problems";

export const workshopCriteria = {
  reading: "Comprensión",
  writing: "Escritura",
  spelling: "Ortografía",
  problem: "Resolución de problemas",
} as const;
export type WorkshopCriterion = keyof typeof workshopCriteria;
export const workshopCriterionKeys = Object.keys(
  workshopCriteria,
) as WorkshopCriterion[];

export function workshopLesson(stage: Stage, variant: WorkshopVariant) {
  return (variant === "nuevo" ? workshopTransfer : literacyWorkshop)[stage];
}

export function workshopGuideUrl(
  stage: Stage,
  variant: WorkshopVariant,
  contexto: { espacio: string; perfil: string },
) {
  return (
    "/taller-lectura?" +
    new URLSearchParams({ etapa: stage, texto: variant, ...contexto }) +
    "#guia-taller"
  );
}

export type WorkshopQuestion = {
  skill: string;
  prompt: string;
  choices: readonly string[];
  correct: number;
  hint: string;
  explanation: string;
  representation?: string;
  reflection?: string;
  problemModel?: ProblemModel;
};

export type WorkshopLesson = {
  title: string;
  passage: readonly string[];
  questions: readonly WorkshopQuestion[];
  writing: {
    prompt: string;
    plan: string;
    starter: string;
    checklist: readonly string[];
    example: string;
  };
  criteria: Record<WorkshopCriterion, string>;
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
        reflection: "Di otra palabra que empiece como «sol».",
      },
      {
        skill: "Resolver con el texto",
        prompt: "Antes de que llegue Leo, ¿cuántos vasos le faltan a Ana?",
        choices: ["Cuatro vasos.", "Seis vasos.", "Dos vasos."],
        correct: 2,
        hint: "Dibuja seis semillas. Marca las que ya tienen vaso. Cuenta las que quedan.",
        explanation:
          "Cuatro semillas ya tienen vaso. Quedan dos semillas que necesitan uno.",
        representation:
          "Haz una marca por cada semilla. Rodea las que ya tienen vaso.",
        problemModel: {
          kind: "match",
          total: 6,
          available: 4,
          container: "vaso",
        },
        reflection:
          "Cuenta los vasos que ya tenía Ana y los que hacen falta. ¿Juntos alcanzan para las seis semillas?",
      },
    ],
    writing: {
      prompt:
        "Escribe una oración para contar qué hizo Leo y otra para decir qué pasó después.",
      plan: "Cuenta en voz baja qué trajo Leo y qué hicieron juntos al final.",
      starter: "Leo trajo… Después…",
      checklist: [
        "Dije qué hizo Leo.",
        "Conté qué pasó después.",
        "Empecé con mayúscula y cerré con punto.",
      ],
      example: "Leo trajo dos vasos. Después plantaron todas las semillas.",
    },
    criteria: {
      reading:
        "Pídele que señale «otros dos» y explique qué son y por qué ayudaron a Ana.",
      writing:
        "Cuenta en orden qué hizo Leo y qué pasó después. Pídele que relea y revise la mayúscula y el punto.",
      spelling:
        "Pronuncia «sopa». Pídele que diga el sonido inicial y escriba la letra que comparte con «semilla».",
      problem:
        "Pídele que represente seis semillas, rodee las cuatro que ya tienen vaso y explique cómo comprobó las dos restantes.",
    },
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
        reflection:
          "Di una frase con «tubo» para hablar de un objeto. Luego usa «tuvo» para contar algo que le pasó a alguien.",
      },
      {
        skill: "Ordenar los pasos",
        prompt: "¿Cuántos litros recibe cada jardinera?",
        choices: ["Cuatro litros.", "Seis litros.", "Tres litros."],
        correct: 2,
        hint: "Dibuja los ocho litros. Separa los que van a los brotes y reparte solo el resto.",
        explanation:
          "Al guardar dos litros quedan seis. Repartir seis por igual entre dos jardineras da tres litros a cada una.",
        representation:
          "Marca los ocho litros. Señala cuáles van a los brotes y dibuja un cuadro para cada jardinera.",
        problemModel: {
          kind: "share",
          total: 8,
          reserved: 2,
          unit: "litros",
          destinations: [
            "Brotes nuevos",
            "Primera jardinera",
            "Segunda jardinera",
          ],
        },
        reflection:
          "Junta lo de las dos jardineras y lo que se guardó. ¿Vuelves a tener los ocho litros?",
      },
    ],
    writing: {
      prompt:
        "Explícale a otro grupo qué problema encontraron y cómo repartieron el agua. Usa «tubo» y un conector, como «porque» o «después».",
      plan: "Ubica primero la causa. Luego di los pasos del reparto en el orden en que sucedieron.",
      starter: "Llegaba poca agua porque… Después, el grupo…",
      checklist: [
        "Expliqué por qué llegaba poca agua.",
        "Conté qué hicieron primero y qué pasó después.",
        "Releí cómo escribí «tubo».",
      ],
      example:
        "Llegaba poca agua porque el tubo perdía agua. Primero guardaron dos litros para los brotes. Después dieron tres litros a cada jardinera.",
    },
    criteria: {
      reading:
        "Pídele que diferencie la causa del problema de la solución y señale en qué párrafo encontró cada una.",
      writing:
        "Explica la causa y ordena los pasos del reparto. Pídele que relea el conector que usó y compruebe que une las ideas.",
      spelling:
        "Pídele que use «tubo» para un objeto y «tuvo» en otra frase. Observa si puede explicar la diferencia y escribir ambas palabras.",
      problem:
        "Pídele que represente el agua reservada y dos porciones iguales. Observa si recupera el total al juntarlas.",
    },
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
        reflection:
          "Pregunta por una causa con «por qué». Luego responde con «porque».",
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
        representation:
          "Haz dos columnas con los datos de la nueva medición. Escribe qué banco corresponde a cada número.",
        problemModel: {
          kind: "compare",
          unit: "cm",
          instruction:
            "Elige las medidas de los dos bancos tomadas a las doce del mismo día.",
          measurements: [
            {
              place: "Banco del patio",
              earlier: { context: "El lunes al mediodía", value: 90 },
              current: { context: "En la nueva prueba", value: 110 },
            },
            {
              place: "Banco del jardín",
              earlier: { context: "El martes a las cuatro", value: 120 },
              current: { context: "En la nueva prueba", value: 80 },
            },
          ],
        },
        reflection:
          "Suma la diferencia a la medida más pequeña. ¿Llegas a la más grande? Di en qué unidad mediste.",
      },
    ],
    writing: {
      prompt:
        "Al mediodía, el patio dio 110 cm de sombra y el jardín, 80 cm. Recomienda un banco. Escribe tu decisión, una prueba y cuándo la volverías a comprobar.",
      plan: "Elige el banco, señala los dos datos que apoyan tu decisión y piensa cuándo habría que medir de nuevo.",
      starter: "Recomiendo… porque la medición… Volvería a comprobarlo si…",
      checklist: [
        "Dije qué banco recomiendo.",
        "Usé los datos de la nueva medición para justificarlo.",
        "Expliqué cuándo convendría volver a medir.",
      ],
      example:
        "Recomiendo el banco del patio para leer al mediodía. Tuvo 110 cm de sombra frente a 80 cm en el jardín. Volvería a medir si la lectura cambia de hora.",
    },
    criteria: {
      reading:
        "Pídele que señale cuándo se tomó cada medida y explique por qué Julia propone repetir la comparación.",
      writing:
        "Justifica la recomendación con las dos medidas comparables. Pídele que relea su razón y revise si explicó cuándo repetir la medición.",
      spelling:
        "Pídele que escriba una pregunta sobre la sombra con «por qué» y su respuesta con «porque». Pídele que explique por qué las escribió así.",
      problem:
        "Pídele que indique qué medidas eligió, compare los datos y compruebe la diferencia en centímetros sumándola al valor menor.",
    },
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
        reflection: "Di otra palabra que empiece como «mapa».",
      },
      {
        skill: "Resolver con el texto",
        prompt: "Antes de que llegue Omar, ¿cuántas macetas faltan?",
        choices: ["Tres macetas.", "Cinco macetas.", "Ocho macetas."],
        correct: 0,
        hint: "Dibuja una marca por cada semilla. Tacha las que ya tienen su maceta y cuenta las demás.",
        explanation:
          "De las ocho semillas, cinco ya tienen maceta. Quedan tres sin maceta.",
        representation:
          "Haz una marca por cada semilla. Rodea las que ya tienen maceta.",
        problemModel: {
          kind: "match",
          total: 8,
          available: 5,
          container: "maceta",
        },
        reflection:
          "Junta las cinco macetas y las que faltaban. ¿Alcanza para las ocho semillas?",
      },
    ],
    writing: {
      prompt: "Escribe qué hizo Omar y qué pasó después.",
      plan: "Cuenta en voz baja qué acercó Omar y qué hicieron al final.",
      starter: "Omar acercó… Después…",
      checklist: [
        "Dije qué acercó Omar.",
        "Conté qué hicieron al final.",
        "Usé mayúscula al empezar y punto al terminar.",
      ],
      example: "Omar acercó tres macetas. Al final pusieron tierra en todas.",
    },
    criteria: {
      reading:
        "Pídele que señale a qué se refiere «otras tres» y explique cómo lo supo al releer el párrafo.",
      writing:
        "Cuenta qué acercó Omar y qué hicieron al final. Pídele que relea y revise la mayúscula y el punto.",
      spelling:
        "Pronuncia «mano». Pídele que diga el sonido inicial y escriba la letra que comparte con «maceta».",
      problem:
        "Pídele que represente las ocho semillas y las macetas disponibles. Escucha cómo comprueba las que faltaban.",
    },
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
        reflection:
          "Lee tu frase con «tuvo» en presente. ¿Qué palabra cambia? Piensa en una frase distinta donde sí usarías «tubo».",
      },
      {
        skill: "Ordenar los pasos",
        prompt: "¿Cuántas fundas recibe cada mesa?",
        choices: ["Cinco fundas.", "Ocho fundas.", "Cuatro fundas."],
        correct: 2,
        hint: "Aparta primero las fundas de la entrada. Reparte entre las mesas solo las que queden.",
        explanation:
          "Al guardar dos fundas quedan ocho. Las dos mesas reciben cuatro cada una.",
        representation:
          "Marca las diez fundas. Señala las que van a la entrada y dibuja un cuadro para cada mesa.",
        problemModel: {
          kind: "share",
          total: 10,
          reserved: 2,
          unit: "fundas",
          destinations: [
            "Carteles de la entrada",
            "Primera mesa",
            "Segunda mesa",
          ],
        },
        reflection:
          "Junta lo de las dos mesas con las fundas de la entrada. ¿Tienes otra vez las diez fundas?",
      },
    ],
    writing: {
      prompt:
        "Explica por qué usaron fundas y cómo las repartieron. Usa «tuvo una idea» y un conector, como «porque» o «después».",
      plan: "Cuenta en voz baja qué ocurrió con los carteles y qué hicieron primero al repartir las fundas.",
      starter: "Lara tuvo una idea porque… Después…",
      checklist: [
        "Expliqué qué pasó con los carteles.",
        "Describí el orden del reparto.",
        "Revisé cómo escribí «tuvo».",
      ],
      example:
        "Lara tuvo una idea porque la lluvia mojó los carteles. Primero guardaron dos fundas para la entrada. Después dieron cuatro a cada mesa.",
    },
    criteria: {
      reading:
        "Pídele que diferencie el problema de la propuesta de Lara y señale la frase que explica por qué se mojaron los carteles.",
      writing:
        "Explica por qué usaron fundas y cómo las repartieron. Pídele que relea el conector que une los pasos o explica la causa.",
      spelling:
        "Pídele que cambie «Lara tuvo una idea» al presente y que escriba otra frase con «tubo» para un objeto. Escucha cómo los distingue.",
      problem:
        "Pídele que represente las fundas reservadas y dos grupos iguales. Observa si recupera el total al juntarlos.",
    },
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
        reflection:
          "Haz una pregunta nueva con «por qué» sobre uno de los caminos. Contéstala usando «porque».",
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
        representation:
          "Haz dos columnas con los tiempos de la nueva prueba. Pon el nombre del camino sobre cada número.",
        problemModel: {
          kind: "compare",
          unit: "minutos",
          instruction:
            "Elige los tiempos de la prueba hecha por la misma persona en condiciones parecidas.",
          measurements: [
            {
              place: "Camino del parque",
              earlier: { context: "Caminó Ivo en seco", value: 12 },
              current: { context: "En la nueva prueba", value: 13 },
            },
            {
              place: "Camino de la plaza",
              earlier: { context: "Caminó Elena tras la lluvia", value: 17 },
              current: { context: "En la nueva prueba", value: 9 },
            },
          ],
        },
        reflection:
          "Suma la diferencia al tiempo más corto. ¿Llegas al más largo? Di en qué unidad mediste.",
      },
    ],
    writing: {
      prompt:
        "En la prueba nueva, el parque tomó 13 minutos y la plaza, 9. Recomienda un camino, apóyate en esos tiempos y di cuándo lo comprobarías otra vez.",
      plan: "Elige un camino y di los tiempos que ayudan a decidir. Piensa qué cambio te haría repetir la prueba.",
      starter: "Recomiendo… porque… Volvería a comprobarlo si…",
      checklist: [
        "Dije qué camino recomiendo.",
        "Usé los tiempos de la prueba nueva para justificarlo.",
        "Expliqué en qué condiciones volvería a medir.",
      ],
      example:
        "Recomiendo la plaza porque en la nueva prueba tomó 9 minutos y el parque, 13. Volvería a medir si cambia el estado del piso.",
    },
    criteria: {
      reading:
        "Pídele que señale qué cambió entre las primeras pruebas y explique por qué Luz propone igualar las condiciones.",
      writing:
        "Recomienda un camino con los tiempos de la nueva prueba. Pídele que relea su razón y revise cuándo propone volver a comprobarla.",
      spelling:
        "Pídele que escriba una pregunta sobre la ruta con «por qué» y una respuesta con «porque». Escucha cómo distingue los usos.",
      problem:
        "Pídele que compare los dos tiempos de la nueva prueba y compruebe la diferencia en minutos sumándola al tiempo menor.",
    },
  },
};
