import type { Stage } from "./learning";

export const pilotSkills = {
  comprehension: "Comprensión",
  vocabulary: "Vocabulario",
  writing: "Escritura",
  spelling: "Ortografía",
  problem: "Resolución de problemas",
} as const;

export type PilotSkill = keyof typeof pilotSkills;
export type PilotForm = "a" | "b";

type Task = { prompt: string; evidence: string; cue: string };
type Probe = {
  title: string;
  genre: string;
  passage: readonly string[];
  tasks: Record<PilotSkill, Task>;
};

export const pilotReading: Record<Stage, Record<PilotForm, Probe>> = {
  inicial: {
    a: {
      title: "Tarjetas para la mesa",
      genre: "Relato",
      passage: [
        "Lina lleva siete tarjetas a la mesa de lectura. Quiere poner cada tarjeta en un sobre. Solo tiene cuatro sobres.",
        "Teo acerca una caja liviana. Pesa tan poco que la levanta con una mano. Dentro hay tres sobres. Lina los usa y guarda todas las tarjetas.",
      ],
      tasks: {
        comprehension: {
          prompt: "¿Cómo ayudó Teo? Señala dónde lo leíste.",
          evidence:
            "Dice que acercó la caja con tres sobres y señala una frase del segundo párrafo.",
          cue: "Vuelve a la parte donde aparece Teo.",
        },
        vocabulary: {
          prompt: "¿Qué quiere decir «liviana»? Dime qué palabras te ayudaron.",
          evidence:
            "Explica que pesa poco y relaciona el significado con levantarla con una mano.",
          cue: "Lee lo que hace Teo con la caja.",
        },
        writing: {
          prompt:
            "Escribe una oración que cuente qué hizo Lina al final. Después léela.",
          evidence:
            "La oración expresa la idea de guardar las tarjetas y se entiende al releerla.",
          cue: "Di primero la idea en voz alta y luego escríbela.",
        },
        spelling: {
          prompt: "Revisa cómo empieza y cómo termina tu oración.",
          evidence:
            "Identifica o corrige la mayúscula inicial y el punto final.",
          cue: "Mira la primera letra y el signo del final.",
        },
        problem: {
          prompt:
            "Antes de que llegue Teo, ¿cuántos sobres faltan? Dibuja o explica cómo lo compruebas.",
          evidence:
            "Explica que faltan tres y comprueba que cuatro y tres alcanzan para siete.",
          cue: "Haz una marca por cada tarjeta y señala las que ya tienen sobre.",
        },
      },
    },
    b: {
      title: "Lápices para el mural",
      genre: "Relato",
      passage: [
        "Noa lleva ocho dibujos al taller. Quiere poner cada dibujo en una carpeta. Solo tiene cuatro carpetas.",
        "Milo acerca una bolsa ligera. Pesa tan poco que la levanta con una mano. Dentro hay cuatro carpetas. Noa las usa y guarda todos los dibujos.",
      ],
      tasks: {
        comprehension: {
          prompt: "¿Cómo ayudó Milo? Señala dónde lo leíste.",
          evidence:
            "Dice que acercó la bolsa con cuatro carpetas y señala una frase del segundo párrafo.",
          cue: "Vuelve a la parte donde aparece Milo.",
        },
        vocabulary: {
          prompt: "¿Qué quiere decir «ligera»? Dime qué palabras te ayudaron.",
          evidence:
            "Explica que pesa poco y relaciona el significado con levantarla con una mano.",
          cue: "Lee lo que hace Milo con la bolsa.",
        },
        writing: {
          prompt:
            "Escribe una oración que cuente qué hizo Noa al final. Después léela.",
          evidence:
            "La oración expresa la idea de guardar los dibujos y se entiende al releerla.",
          cue: "Di primero la idea en voz alta y luego escríbela.",
        },
        spelling: {
          prompt: "Revisa cómo empieza y cómo termina tu oración.",
          evidence:
            "Identifica o corrige la mayúscula inicial y el punto final.",
          cue: "Mira la primera letra y el signo del final.",
        },
        problem: {
          prompt:
            "Antes de que llegue Milo, ¿cuántas carpetas faltan? Dibuja o explica cómo lo compruebas.",
          evidence:
            "Explica que faltan cuatro y comprueba que cuatro y cuatro alcanzan para ocho.",
          cue: "Haz una marca por cada dibujo y señala los que ya tienen carpeta.",
        },
      },
    },
  },
  fluidez: {
    a: {
      title: "Fundas para el intercambio",
      genre: "Crónica",
      passage: [
        "Durante el intercambio de libros entraba polvo por la ventana. Rosa tuvo que apartar los libros de la repisa. Para protegerlos usó fundas transparentes. Se alcanzaban a ver las portadas a través de ellas.",
        "El grupo tenía diez fundas. Guardó dos para los libros de la entrada y repartió por igual las demás entre dos mesas.",
      ],
      tasks: {
        comprehension: {
          prompt:
            "¿Por qué apartó Rosa los libros? Señala la pista que sostiene tu respuesta.",
          evidence:
            "Explica que entraba polvo y usa la primera oración como evidencia.",
          cue: "Busca qué pasó antes de que Rosa moviera los libros.",
        },
        vocabulary: {
          prompt: "¿Qué quiere decir «transparentes» aquí? Señala una pista.",
          evidence:
            "Explica que se puede ver a través de las fundas y señala que se veían las portadas.",
          cue: "Lee la oración que viene después de «transparentes».",
        },
        writing: {
          prompt:
            "Explica en dos oraciones por qué protegieron los libros y cómo repartieron las fundas. Usa «porque» o «después».",
          evidence:
            "Conecta el polvo con la protección y cuenta en orden la reserva y el reparto.",
          cue: "Di qué problema resolvieron. Luego cuenta qué hicieron primero y después.",
        },
        spelling: {
          prompt:
            "Escribe la frase «Rosa ___ que apartar los libros» usando «tubo» o «tuvo». Explica tu elección.",
          evidence:
            "Escribe «tuvo» y explica que viene de tener; aquí se habla de lo que Rosa hizo.",
          cue: "Lee la frase cambiando «Rosa» por «Yo» o en tiempo presente.",
        },
        problem: {
          prompt:
            "¿Cuántas fundas recibió cada mesa? Usa los datos y comprueba el reparto.",
          evidence:
            "Separa dos, reparte ocho en partes iguales, obtiene cuatro y comprueba el total.",
          cue: "Dibuja las dos mesas y aparta lo de la entrada antes de repartir.",
        },
      },
    },
    b: {
      title: "Fundas para la exposición",
      genre: "Crónica",
      passage: [
        "Durante la exposición de dibujos entraba llovizna por la puerta. Leo apartó los dibujos del muro. Para protegerlos usó fundas resistentes. Podía doblarlas varias veces sin que se rompieran.",
        "Un tubo llevaba el agua de la puerta al desagüe. El grupo tenía doce fundas. Guardó dos para los dibujos del pasillo y repartió por igual las demás entre dos mesas.",
      ],
      tasks: {
        comprehension: {
          prompt:
            "¿Por qué apartó Leo los dibujos? Señala la pista que sostiene tu respuesta.",
          evidence:
            "Explica que entraba llovizna y usa la primera oración como evidencia.",
          cue: "Busca qué pasó antes de que Leo moviera los dibujos.",
        },
        vocabulary: {
          prompt: "¿Qué quiere decir «resistentes» aquí? Señala una pista.",
          evidence:
            "Explica que aguantan sin romperse y señala que Leo podía doblarlas varias veces.",
          cue: "Lee la oración que viene después de «resistentes».",
        },
        writing: {
          prompt:
            "Explica en dos oraciones por qué protegieron los dibujos y cómo repartieron las fundas. Usa «porque» o «después».",
          evidence:
            "Conecta la llovizna con la protección y cuenta en orden la reserva y el reparto.",
          cue: "Di qué problema resolvieron. Luego cuenta qué hicieron primero y después.",
        },
        spelling: {
          prompt:
            "Escribe la frase «El agua pasó por un ___» usando «tubo» o «tuvo». Explica tu elección.",
          evidence:
            "Escribe «tubo» y explica que aquí se nombra el objeto por el que pasa el agua.",
          cue: "Piensa si en ese espacio va el nombre de algo o una acción.",
        },
        problem: {
          prompt:
            "¿Cuántas fundas recibió cada mesa? Usa los datos y comprueba el reparto.",
          evidence:
            "Separa dos, reparte diez en partes iguales, obtiene cinco y comprueba el total.",
          cue: "Dibuja las dos mesas y aparta lo del pasillo antes de repartir.",
        },
      },
    },
  },
  interpretacion: {
    a: {
      title: "El viento y las maquetas",
      genre: "Informe breve",
      passage: [
        "La clase busca una mesa para mostrar maquetas de papel. El lunes midió un viento de 18 kilómetros por hora en el patio al mediodía. El martes midió 12 en la terraza al final de la tarde.",
        "Celia pidió una comparación en condiciones parecidas. La clase repitió la medición en los dos sitios a la misma hora y con el mismo aparato. En esa prueba, el patio registró 16 kilómetros por hora y la terraza, 10.",
      ],
      tasks: {
        comprehension: {
          prompt:
            "¿Por qué repitió la clase la medición? Menciona dos datos que sostengan tu respuesta.",
          evidence:
            "Explica que las primeras mediciones se hicieron en días y horas distintos y cita ambos datos.",
          cue: "Compara cuándo se tomó cada una de las primeras medidas.",
        },
        vocabulary: {
          prompt:
            "¿Qué significa «registró» en este texto? Explica qué dato cercano apoya tu respuesta.",
          evidence:
            "Entiende que la medición dio un valor y usa el número y la unidad como pista.",
          cue: "Mira qué aparece inmediatamente después de «registró».",
        },
        writing: {
          prompt:
            "Recomienda una mesa en dos o tres oraciones. Usa los resultados de la segunda prueba y di cuándo volverías a medir.",
          evidence:
            "Recomienda la terraza con ambos resultados comparables y menciona una condición para revisar la decisión.",
          cue: "Primero decide con los dos valores de la segunda prueba. Después piensa qué podría cambiar.",
        },
        spelling: {
          prompt:
            "Escribe una pregunta que empiece con «por qué» y una respuesta que use «porque». Habla de la medición.",
          evidence:
            "Distingue «por qué» al preguntar y «porque» al explicar una causa.",
          cue: "Revisa cuál de las dos expresiones pide la razón y cuál la explica.",
        },
        problem: {
          prompt:
            "¿En cuánto se diferencian los dos sitios en la segunda prueba? Comprueba tu resultado e indica la unidad.",
          evidence:
            "Halla 6 kilómetros por hora. Comprueba que 10 más 6 equivale a 16.",
          cue: "Identifica los dos datos de la misma prueba y suma la diferencia al menor.",
        },
      },
    },
    b: {
      title: "El ruido y los audiocuentos",
      genre: "Informe breve",
      passage: [
        "La clase busca una sala para grabar audiocuentos. El lunes midió 58 decibelios en la biblioteca al mediodía. El martes midió 52 en el taller al final de la tarde.",
        "Nerea pidió una comparación en condiciones parecidas. La clase repitió la medición en las dos salas a la misma hora y con el mismo aparato. En esa prueba, el aparato marcó 57 decibelios en la biblioteca y 50 en el taller.",
      ],
      tasks: {
        comprehension: {
          prompt:
            "¿Por qué repitió la clase la medición? Menciona dos datos que sostengan tu respuesta.",
          evidence:
            "Explica que las primeras mediciones se hicieron en días y horas distintos y cita ambos datos.",
          cue: "Compara cuándo se tomó cada una de las primeras medidas.",
        },
        vocabulary: {
          prompt:
            "¿Qué significa «marcó» en este texto? Explica qué dato cercano apoya tu respuesta.",
          evidence:
            "Entiende que el aparato indicó un valor y usa el número y la unidad como pista.",
          cue: "Mira qué aparece inmediatamente después de «marcó».",
        },
        writing: {
          prompt:
            "Recomienda una sala en dos o tres oraciones. Usa los resultados de la segunda prueba y di cuándo volverías a medir.",
          evidence:
            "Recomienda el taller con ambos resultados comparables y menciona una condición para revisar la decisión.",
          cue: "Primero decide con los dos valores de la segunda prueba. Después piensa qué podría cambiar.",
        },
        spelling: {
          prompt:
            "Escribe una pregunta que empiece con «por qué» y una respuesta que use «porque». Habla de la medición.",
          evidence:
            "Distingue «por qué» al preguntar y «porque» al explicar una causa.",
          cue: "Revisa cuál de las dos expresiones pide la razón y cuál la explica.",
        },
        problem: {
          prompt:
            "¿En cuánto se diferencian las dos salas en la segunda prueba? Comprueba tu resultado e indica la unidad.",
          evidence: "Halla 7 decibelios. Comprueba que 50 más 7 equivale a 57.",
          cue: "Identifica los dos datos de la misma prueba y suma la diferencia al menor.",
        },
      },
    },
  },
};
