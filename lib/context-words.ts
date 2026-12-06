import { pathwayCatalog } from "../servidor-cuentas/pathway-catalog.mjs";
import type { Stage } from "./learning";

type WordQuestion = {
  prompt: string;
  choices: readonly string[];
  correct: number;
  hint: string;
  explanation: string;
};

export type ContextWordLesson = {
  word: string;
  stage: Stage;
  clue: string;
  meaning: WordQuestion;
  transfer: WordQuestion & { scene: string };
};

export const contextWords = {
  "sol-salto": {
    word: "saluda",
    stage: "inicial",
    clue: "Sara alza su sombrero y lo saluda una vez.",
    meaning: {
      prompt: "¿Qué hace Sara cuando saluda?",
      choices: [
        "Dice hola con un gesto.",
        "Se pone a dormir.",
        "Busca otro sombrero.",
      ],
      correct: 0,
      hint: "Fíjate en lo que hace con el sombrero al ver al sapo.",
      explanation: "Levantar el sombrero puede ser una manera de decir hola.",
    },
    transfer: {
      scene: "Al llegar, Ivo levanta la mano y sonríe a Luz.",
      prompt: "¿Qué hizo Ivo?",
      choices: ["Escondió la mano.", "Saludó a Luz.", "Le pidió un lápiz."],
      correct: 1,
      hint: "Piensa para qué usa la mano al llegar.",
      explanation:
        "Ivo saluda con la mano. Se puede saludar con un gesto o con palabras.",
    },
  },
  "surco-huerto": {
    word: "surco",
    stage: "fluidez",
    clue: "Es una hendidura larga y estrecha en la tierra.",
    meaning: {
      prompt: "¿Qué detalle te ayuda a imaginar el surco?",
      choices: [
        "Está cubierto de piedras.",
        "La abertura es larga y estrecha.",
        "Las semillas son redondas.",
      ],
      correct: 1,
      hint: "Relee la oración que describe la forma de la abertura.",
      explanation:
        "La segunda oración dice cómo es el surco. Las semillas cuentan para qué lo usa Mara.",
    },
    transfer: {
      scene: "Después de la lluvia, el agua dejó un surco junto al camino.",
      prompt: "¿Qué verías allí?",
      choices: [
        "Un montón de hojas.",
        "Un charco redondo.",
        "Una línea hundida en la tierra.",
      ],
      correct: 2,
      hint: "Busca la opción que conserva la forma del surco del huerto.",
      explanation:
        "Un surco es una abertura larga y estrecha. También puede formarse con el agua.",
    },
  },
  "tinta-grabado": {
    word: "impresión",
    stage: "fluidez",
    clue: "Al levantarla, quedó una impresión con todas las líneas de la hoja.",
    meaning: {
      prompt: "¿Qué detalle permite saber qué clase de impresión quedó?",
      choices: [
        "Se ven las líneas de la hoja.",
        "Ada está en un taller.",
        "Ada tiene una mesa.",
      ],
      correct: 0,
      hint: "Busca lo que quedó sobre el papel.",
      explanation:
        "Las líneas que quedan en el papel muestran que aquí «impresión» es una marca.",
    },
    transfer: {
      scene: "«Me dio la impresión de que la sala estaba vacía».",
      prompt: "¿Qué quiere decir «impresión» aquí?",
      choices: [
        "Una marca de tinta.",
        "Una idea que me hice al mirar.",
        "Una hoja sobre la mesa.",
      ],
      correct: 1,
      hint: "Prueba leer «Me pareció que la sala estaba vacía». ¿Conserva el sentido?",
      explanation:
        "Aquí «impresión» quiere decir lo que le pareció a la persona. La frase ayuda a elegir el significado.",
    },
  },
  "papel-con-tiza": {
    word: "relieve",
    stage: "fluidez",
    clue: "Apareció el relieve de la moneda: se veían el borde y las letras que sobresalían.",
    meaning: {
      prompt: "¿Qué palabras explican cómo era el relieve?",
      choices: [
        "«en la feria»",
        "«con una tiza»",
        "«las letras que sobresalían»",
      ],
      correct: 2,
      hint: "Relee lo que viene después de «moneda» en la última oración.",
      explanation:
        "Las letras que sobresalían son partes del relieve. Puedes sentirlas pasando un dedo sobre la moneda.",
    },
    transfer: {
      scene: "En el dibujo de plastilina, la nariz quedó en relieve.",
      prompt: "¿Qué sentirías al pasar un dedo por el dibujo?",
      choices: [
        "El dedo subiría al pasar por la nariz.",
        "La nariz se sentiría plana.",
        "Solo se notaría el color.",
      ],
      correct: 0,
      hint: "Imagina que tu dedo pasa por una letra que sobresale de una moneda.",
      explanation:
        "La nariz está en relieve porque sobresale de la superficie. La pista habla de su forma.",
    },
  },
  "sensor-puerta": {
    word: "sensor",
    stage: "fluidez",
    clue: "La caja detectaba el movimiento.",
    meaning: {
      prompt: "¿Qué acción da una pista sobre lo que reconoce el sensor?",
      choices: [
        "Paz habla con la portera.",
        "La portera mueve la mano ante la caja.",
        "La puerta tiene un nombre.",
      ],
      correct: 1,
      hint: "Busca lo que pasó justo antes de que se encendiera la luz.",
      explanation:
        "La mano se mueve delante de la caja y la luz se enciende. Aquí el sensor detecta ese movimiento.",
    },
    transfer: {
      scene: "En un invernadero, un sensor avisa cuando sube mucho la temperatura.",
      prompt: "¿Qué reconoce el sensor en ese caso?",
      choices: [
        "El color de las macetas.",
        "Los nombres de las plantas.",
        "Que el aire se calienta.",
      ],
      correct: 2,
      hint: "Busca en qué momento se activa el aviso.",
      explanation:
        "Este sensor reconoce un cambio de temperatura. Algunos sensores detectan movimiento y otros detectan cambios distintos.",
    },
  },
  "el-cartel-doblado": {
    word: "estribillo",
    stage: "interpretacion",
    clue: "Desde el pasillo de la izquierda llegaban voces que repetían el estribillo.",
    meaning: {
      prompt: "¿Qué dos pistas ayudan a entender «estribillo»?",
      choices: [
        "Las voces repetían una parte y había instrumentos.",
        "El cartel estaba doblado y la puerta quedaba al fondo.",
        "El grupo buscaba la sala y caminó por el pasillo.",
      ],
      correct: 0,
      hint: "Relaciona lo que hacen las voces con lo que hay en ese pasillo.",
      explanation:
        "«Repetían» da una pista y los instrumentos orientan hacia una canción. Su estribillo es la parte que vuelve a cantarse.",
    },
    transfer: {
      scene: "En una canción, cada estrofa cuenta algo nuevo y después vuelve «Aquí estamos otra vez».",
      prompt: "¿Qué parte funciona como estribillo?",
      choices: [
        "La primera estrofa entera.",
        "La frase que vuelve después de cada estrofa.",
        "El título escrito en la hoja.",
      ],
      correct: 1,
      hint: "Fíjate en qué palabras se cantan otra vez.",
      explanation:
        "El estribillo vuelve con las mismas palabras. Las estrofas pueden cambiar cada vez.",
    },
  },
} as const satisfies Record<string, ContextWordLesson>;

export type ContextWordKey = keyof typeof contextWords;

export function isContextWordKey(value: unknown): value is ContextWordKey {
  return typeof value === "string" && Object.hasOwn(contextWords, value);
}

export function contextWordPassage(key: ContextWordKey) {
  return pathwayCatalog.find((activity) => activity.key === key);
}
