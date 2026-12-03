"use client";

import { useState } from "react";
import { BookOpen, Leaf, Moon, Sun, UsersRound } from "lucide-react";
import { samples, stages, type Stage } from "@/lib/learning";
import { weeklySkills } from "@/lib/weekly-plan";
import styles from "./muestra.module.css";

const readers = {
  inicial: {
    name: "Luna",
    ages: "6–7 años",
    icon: Moon,
    skill: weeklySkills.sonidos,
    evidence:
      "«Luna» y «lupa» empiezan con «lu». Escucha ese trocito al decirlas despacio.",
    observe:
      "Escucha si puede pronunciar el comienzo de «luna» y encontrarlo en otra palabra.",
    review:
      "Di «luna», «lupa» y «mesa» despacio. Alarga el comienzo de cada palabra y deja que empareje las dos que empiezan igual.",
  },
  fluidez: {
    name: "Río",
    ages: "8–10 años",
    icon: Leaf,
    skill: weeklySkills.vocabulario,
    evidence:
      "La frase «Apenas se veía el camino» da una pista. El sendero era el camino que seguía Inés.",
    observe:
      "Escucha qué frase utiliza para explicar con sus palabras lo que significa «sendero».",
    review:
      "Relean las dos primeras oraciones. Cambien «sendero» por «camino» y comprueben si Inés todavía puede recorrerlo.",
  },
  interpretacion: {
    name: "Sol",
    ages: "11–12 años",
    icon: Sun,
    skill: weeklySkills.evidencia,
    evidence:
      "Las dos macetas tenían semillas distintas. Repetir con semillas iguales permite comparar mejor el efecto de la luz.",
    observe:
      "Pídele que señale dos diferencias entre las macetas y explique cuál propone mantener igual.",
    review:
      "Dibujen las dos macetas. Anoten junto a cada una su luz y su semilla. Elijan qué igualar antes de repetir la prueba.",
  },
} as const;
const stageOrder: Stage[] = ["inicial", "fluidez", "interpretacion"];

function SampleActivity({ level }: { level: Stage }) {
  const reader = readers[level];
  const sample = samples[level];
  const [choice, setChoice] = useState<number | null>(null);
  const [attempts, setAttempts] = useState<number[]>([]);
  const [askedHint, setAskedHint] = useState(false);
  const last = attempts.at(-1);
  const correct = last === sample.correct;
  const finished = correct || attempts.length === 2;
  const helped =
    askedHint || attempts.length > 1 || (attempts.length === 1 && !correct);
  const observation = correct
    ? helped
      ? "Resolvió la pregunta con pista."
      : "Resolvió la pregunta al primer intento."
    : finished
      ? "Tras dos intentos, conviene releer juntos."
      : attempts.length
        ? "Probó una respuesta y recibió una pista."
        : askedHint
          ? "Pidió una pista antes de responder."
          : "Todavía no ha respondido.";
  const practice =
    finished && !correct
      ? reader.review
      : correct && !helped
        ? reader.skill.independent
        : reader.skill.together;
  function reset() {
    setChoice(null);
    setAttempts([]);
    setAskedHint(false);
  }
  return (
    <div className={styles.spread}>
      <section className={styles.reading} aria-labelledby="lectura-muestra">
        <div className={styles.role}>
          <BookOpen size={20} aria-hidden="true" /> Lectura de {reader.name}
        </div>
        <h2 id="lectura-muestra">{sample.title}</h2>
        <p className={styles.passage}>{sample.passage}</p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (choice === null || finished) return;
            setAttempts([...attempts, choice]);
            setChoice(null);
          }}
        >
          <fieldset disabled={finished} className={styles.answers}>
            <legend>{sample.question}</legend>
            {sample.choices.map((item, i) => (
              <label key={item}>
                <input
                  type="radio"
                  name="respuesta"
                  checked={finished ? last === i : choice === i}
                  onChange={() => setChoice(i)}
                />
                {item}
              </label>
            ))}
          </fieldset>
          {!finished && (
            <div className={styles.controls}>
              <button
                className="button"
                type="submit"
                disabled={choice === null}
              >
                Comprobar respuesta
              </button>
              {!helped && (
                <button
                  className={styles.hintButton}
                  type="button"
                  onClick={() => setAskedHint(true)}
                >
                  Dame una pista
                </button>
              )}
            </div>
          )}
        </form>
        <div aria-live="polite" aria-atomic="true">
          {(finished || helped) && (
            <div className={styles.feedback}>
              <h3>
                {correct
                  ? "¡Lo descubriste!"
                  : finished
                    ? "Vamos a leerlo juntos"
                    : "Una pista para ti"}
              </h3>
              <p>
                {finished
                  ? sample.correct === last
                    ? reader.evidence
                    : "La respuesta es «" +
                      sample.choices[sample.correct] +
                      "». " +
                      reader.evidence
                  : sample.hint}
              </p>
              {!finished && attempts.length === 1 && (
                <p>Relee la pista y elige de nuevo.</p>
              )}
            </div>
          )}
        </div>
        {finished && (
          <button type="button" className={styles.hintButton} onClick={reset}>
            Volver a probar esta lectura
          </button>
        )}
      </section>
      <aside className={styles.guide} aria-labelledby="guia-muestra">
        <UsersRound size={26} aria-hidden="true" />
        <h2 id="guia-muestra">Para quien acompaña</h2>
        <h3>Qué observar</h3>
        <p>{reader.observe}</p>
        <div aria-live="polite" aria-atomic="true" className={styles.result}>
          <h3>En esta lectura</h3>
          <p>{observation}</p>
          <h3>
            {attempts.length || askedHint
              ? "Siguiente práctica"
              : "Para empezar"}
          </h3>
          <p>
            {attempts.length || askedHint ? practice : reader.skill.question}
          </p>
        </div>
      </aside>
    </div>
  );
}

export function ReadingSample() {
  const [level, setLevel] = useState<Stage>("inicial");
  return (
    <>
      <fieldset className={styles.readers}>
        <legend>Elige un lector de muestra</legend>
        <div>
          {stageOrder.map((key) => {
            const reader = readers[key],
              Icon = reader.icon;
            return (
              <label key={key}>
                <input
                  type="radio"
                  name="lector"
                  checked={level === key}
                  onChange={() => setLevel(key)}
                />
                <Icon aria-hidden="true" size={23} />
                <span>
                  <strong>
                    {reader.name} · {reader.ages}
                  </strong>
                  <small>{stages[key].name}</small>
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>
      <SampleActivity key={level} level={level} />
    </>
  );
}
