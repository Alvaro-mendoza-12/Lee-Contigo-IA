import type { Stage } from "./learning";

type SpellingSentence = {
  before: string;
  after: string;
  answer: string;
  hint: string;
  explain: string;
};

export type SpellingContrast = {
  title: string;
  stage: Stage;
  words: readonly [string, string];
  context: string;
  sentences: readonly [SpellingSentence, SpellingSentence];
  remember: string;
  write: string;
};

export const spellingContrasts = {
  playa: {
    title: "En la playa",
    stage: "inicial",
    words: ["hola", "ola"],
    context:
      "Vera acaba de llegar a la playa y ve a su amigo Luis junto al mar. Levanta la mano para saludarlo.",
    sentences: [
      {
        before: "Al ver a Luis, Vera le dijo «",
        after: "».",
        answer: "hola",
        hint: "Busca en la frase qué hizo Vera al encontrarse con Luis.",
        explain: "Vera saluda. «Hola» se escribe con h cuando es un saludo.",
      },
      {
        before: "Una ",
        after: " mojó la arena.",
        answer: "ola",
        hint: "Piensa en lo que se mueve en el mar y llega a la orilla.",
        explain: "Es agua del mar que se mueve. En este caso «ola» va sin h.",
      },
    ],
    remember: "«Hola» sirve para saludar. Una «ola» es agua que se mueve.",
    write:
      "Escribe un saludo en la playa y otra frase sobre lo que hizo una ola.",
  },
  bandera: {
    title: "La bandera",
    stage: "inicial",
    words: ["hasta", "asta"],
    context:
      "Hoy izaron la bandera en la escuela. Al llegar, nos acercamos a ver el palo que la sostiene.",
    sentences: [
      {
        before: "La bandera estaba atada a un ",
        after: " de metal.",
        answer: "asta",
        hint: "Busca la palabra para el palo que sostiene la bandera.",
        explain: "El palo que sostiene la bandera se llama «asta». Va sin h.",
      },
      {
        before: "Caminamos ",
        after: " la puerta de la escuela.",
        answer: "hasta",
        hint: "Aquí importa dónde termina el camino.",
        explain: "«Hasta» lleva h e indica el lugar al que llegamos.",
      },
    ],
    remember:
      "El «asta» sostiene la bandera. «Hasta» puede indicar dónde termina un recorrido.",
    write: "Cuenta hasta dónde caminaste hoy.",
  },
  agua: {
    title: "Agua para las plantas",
    stage: "fluidez",
    words: ["tuvo", "tubo"],
    context:
      "Mara está regando las plantas. Abre la llave y mira cómo llega el agua a las macetas.",
    sentences: [
      {
        before: "El agua pasó por un ",
        after: " hacia las macetas.",
        answer: "tubo",
        hint: "¿Falta el nombre de un objeto o una forma del verbo tener?",
        explain:
          "Por ese objeto pasa el agua. El nombre «tubo» se escribe con b.",
      },
      {
        before: "Mara ",
        after: " que cerrar la llave después de regar.",
        answer: "tuvo",
        hint: "Cambia la frase al presente. «Mara tiene que cerrar la llave».",
        explain:
          "«Tuvo» viene de «tener» y se escribe con v, como en «tuvo que cerrar».",
      },
    ],
    remember:
      "«Tuvo que cerrar» viene de «tener». En presente se dice «tiene que cerrar». Un «tubo» es un objeto.",
    write: "Piensa algo que alguien tuvo que hacer hoy y escríbelo.",
  },
  patio: {
    title: "Decisiones en el patio",
    stage: "fluidez",
    words: ["botar", "votar"],
    context:
      "En el recreo hay que elegir un juego. Antes de jugar, el grupo deja limpio el patio.",
    sentences: [
      {
        before: "El grupo se reunió para ",
        after: " por el juego del recreo.",
        answer: "votar",
        hint: "La frase habla de elegir entre varios juegos.",
        explain: "El grupo elige con un voto. «Votar» y «voto» llevan v.",
      },
      {
        before: "Al terminar la merienda fui a ",
        after: " el envoltorio en el tacho.",
        answer: "botar",
        hint: "Piensa qué haces con un envoltorio que ya no usas.",
        explain: "«Botar» se escribe con b y aquí significa tirar algo.",
      },
    ],
    remember:
      "«Votar» es elegir con un voto. «Botar» puede significar tirar algo que ya no usas.",
    write: "Escribe qué elegirías si pudieras votar por un juego en el recreo.",
  },
  feria: {
    title: "Preparar la feria",
    stage: "interpretacion",
    words: ["hecho", "echo"],
    context:
      "En clase preparamos una feria de semillas. Un equipo llena los cuencos y otro prepara el cartel.",
    sentences: [
      {
        before: "Yo ",
        after: " las semillas en el cuenco.",
        answer: "echo",
        hint: "Prueba cambiar la acción por «pongo» en la misma frase.",
        explain:
          "Puedes decir «yo pongo las semillas». Aquí «echo» viene de «echar» y va sin h.",
      },
      {
        before: "El cartel de la feria ya está ",
        after: ". Podemos colgarlo.",
        answer: "hecho",
        hint: "El cartel ya se terminó. Piensa en la forma que viene de «hacer».",
        explain:
          "«Hecho» viene de «hacer». Con h, indica que el cartel está listo.",
      },
    ],
    remember: "«Echo» viene de «echar». «Hecho» viene de «hacer».",
    write:
      "Escribe una frase sobre algo que ya está hecho y otra sobre algo que echas en un recipiente.",
  },
  refugio: {
    title: "Buscar refugio",
    stage: "interpretacion",
    words: ["a ver", "haber"],
    context:
      "Empieza a llover en el patio. El grupo busca un lugar cubierto donde pueda entrar todo el mundo.",
    sentences: [
      {
        before: "Debe ",
        after: " espacio para todos bajo el techo.",
        answer: "haber",
        hint: "¿Se habla de mirar o de que exista espacio?",
        explain:
          "La idea es que exista espacio. Se escribe «haber», en una palabra.",
      },
      {
        before: "Vamos ",
        after: " si hay espacio bajo el techo.",
        answer: "a ver",
        hint: "La frase indica que iremos a mirar y comprobar.",
        explain:
          "«Vamos a ver» indica que vamos a mirar. «A ver» se escribe separado.",
      },
    ],
    remember:
      "«Haber» puede indicar que algo existe. «A ver» puede indicar que vamos a mirar o comprobar.",
    write:
      "Escribe qué irías a ver en tu escuela y qué crees que puede haber allí.",
  },
} as const satisfies Record<string, SpellingContrast>;

export type SpellingContrastKey = keyof typeof spellingContrasts;

export function isSpellingContrastKey(
  value: unknown,
): value is SpellingContrastKey {
  return typeof value === "string" && Object.hasOwn(spellingContrasts, value);
}

export function normalizeSpelling(value: string) {
  return value.normalize("NFC").trim().toLowerCase().replace(/\s+/g, " ");
}
