"use client";

import Link from "next/link";
import { ArrowDown, ArrowRight, ArrowUp, CheckCircle2 } from "lucide-react";
import { useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  readSequenceProgress,
  sequenceStoryCount,
  subscribeToSequenceProgress,
  writeSequenceProgress,
} from "@/lib/sequence-progress";
import shared from "../palabras/words.module.css";
import styles from "./sequence.module.css";

const stories = [
  {
    title: "El huerto de Ana",
    passage:
      "Ana puso una semilla en una maceta. Luego echó un poco de agua en la tierra. Días después, asomó una hoja verde.",
    events: [
      "Ana puso la semilla en la maceta.",
      "Ana echó agua en la tierra.",
      "Asomó una hoja verde.",
    ],
    mixed: [2, 0, 1],
    clue: "Relee las dos primeras frases. ¿Qué puso Ana en la maceta antes de echar el agua?",
    explanation: "Ana sembró, regó y esperó hasta que apareció la hoja.",
  },
  {
    title: "El dibujo de Sol",
    passage:
      "Sol eligió una hoja grande. Dibujó un gato en el centro y luego le pintó una cola naranja. Cuando la pintura se secó, colgó el dibujo en su cuarto.",
    events: [
      "Sol eligió una hoja.",
      "Sol dibujó un gato.",
      "Sol pintó la cola.",
      "Sol colgó el dibujo.",
    ],
    mixed: [1, 3, 0, 2],
    clue: "Busca la frase que empieza con «Cuando la pintura se secó». ¿Qué hizo Sol después de pintar?",
    explanation:
      "Sol preparó la hoja, dibujó y pintó antes de colgar el dibujo.",
  },
  {
    title: "La visita del gorrión",
    passage:
      "Al abrir la ventana, Teo oyó a un gorrión entre las ramas. Dejó un plato con agua en el balcón y se apartó para observar. El gorrión bajó a beber. Después, se sacudió las plumas y volvió a su árbol.",
    events: [
      "Teo oyó al gorrión entre las ramas.",
      "Teo dejó un plato con agua.",
      "El gorrión bajó a beber.",
      "El gorrión volvió a su árbol.",
    ],
    mixed: [2, 1, 3, 0],
    clue: "El gorrión estaba en el árbol cuando Teo lo oyó. ¿Qué hizo Teo para que el gorrión pudiera beber?",
    explanation:
      "Teo oyó al ave y acercó el agua. El gorrión bebió y volvió al árbol.",
  },
];

type Attempt = {
  storyIndex: number;
  order: number[];
  result?: "finished" | "retry";
};

export function SequencePractice({ scope }: { scope: string }) {
  const completedCount = useSyncExternalStore(
    subscribeToSequenceProgress,
    () => readSequenceProgress(scope),
    () => 0,
  );
  const [attempt, setAttempt] = useState<Attempt>();
  const [saveFailed, setSaveFailed] = useState(false);
  const alreadyFinished = completedCount === sequenceStoryCount;
  const storyIndex =
    attempt?.storyIndex ?? Math.min(completedCount, stories.length - 1);
  const story = stories[storyIndex];
  const order =
    attempt?.order ??
    (alreadyFinished ? story.events.map((_, index) => index) : story.mixed);
  const result = attempt
    ? attempt.result
    : alreadyFinished
      ? "finished"
      : undefined;
  const [announcement, setAnnouncement] = useState("");
  const finished = result === "finished";
  const finalStory = storyIndex === stories.length - 1;
  const heading = useRef<HTMLHeadingElement>(null);
  const nextFocus = useRef(false);
  const feedback = useRef<HTMLDivElement>(null);
  const focusFeedback = useRef(false);
  const list = useRef<HTMLOListElement>(null);
  const moved = useRef<{ event: number; direction: "up" | "down" } | null>(
    null,
  );

  useLayoutEffect(() => {
    if (!moved.current) return;
    const { event, direction } = moved.current;
    const choice = list.current?.querySelector<HTMLElement>(
      `[data-event="${event}"]`,
    );
    const control =
      choice?.querySelector<HTMLButtonElement>(
        `button[data-direction="${direction}"]:enabled`,
      ) ?? choice?.querySelector<HTMLButtonElement>("button:enabled");
    control?.focus();
    moved.current = null;
  }, [order]);

  useLayoutEffect(() => {
    if (nextFocus.current) {
      heading.current?.focus();
      nextFocus.current = false;
    }
  }, [attempt]);

  useLayoutEffect(() => {
    if (focusFeedback.current && result) feedback.current?.focus();
    focusFeedback.current = false;
  }, [result]);

  function move(index: number, offset: -1 | 1) {
    const to = index + offset;
    if (finished || to < 0 || to >= order.length) return;
    const event = order[index];
    const next = [...order];
    next[index] = next[to];
    next[to] = event;
    moved.current = { event, direction: offset < 0 ? "up" : "down" };
    setAttempt({ storyIndex, order: next });
    setAnnouncement(
      `«${story.events[event]}» ahora está en el lugar ${to + 1} de ${order.length}.`,
    );
  }

  function check() {
    const answer = order.every((event, index) => event === index)
      ? "finished"
      : "retry";
    if (answer === result) {
      feedback.current?.focus();
      return;
    }
    focusFeedback.current = true;
    setAttempt({ storyIndex, order, result: answer });
    if (answer === "finished") {
      setSaveFailed(
        !writeSequenceProgress(Math.max(storyIndex + 1, completedCount), scope),
      );
    }
  }

  function openStory(next: number) {
    nextFocus.current = true;
    setAttempt({ storyIndex: next, order: stories[next].mixed });
    setAnnouncement("");
  }

  return (
    <div className={shared.layout}>
      <section className={shared.card} aria-labelledby="story-sequence-title">
        <p className={shared.step}>
          Historia {storyIndex + 1} de {sequenceStoryCount}
        </p>
        <h2 id="story-sequence-title" ref={heading} tabIndex={-1}>
          {story.title}
        </h2>
        <p className={shared.passage}>{story.passage}</p>
        <details key={storyIndex}>
          <summary>Ver una pista</summary>
          <p className={shared.clue}>{story.clue}</p>
        </details>
      </section>

      <section className={shared.card} aria-labelledby="story-order-title">
        <h2 id="story-order-title">¿En qué orden pasó?</h2>
        <p>
          Usa Subir y Bajar para ordenar las frases. Luego comprueba tu orden.
        </p>
        <ol
          role="list"
          ref={list}
          className={styles.events}
          aria-label="Hechos de la historia"
        >
          {order.map((event, index) => (
            <li key={event} data-event={event}>
              <span className={styles.position} aria-hidden="true">
                {index + 1}
              </span>
              <p className={styles.event}>{story.events[event]}</p>
              {!finished && (
                <div className={styles.controls}>
                  <button
                    type="button"
                    data-direction="up"
                    aria-label={`Subir «${story.events[event]}»`}
                    disabled={index === 0}
                    onClick={() => move(index, -1)}
                  >
                    <ArrowUp size={17} aria-hidden="true" /> Subir
                  </button>
                  <button
                    type="button"
                    data-direction="down"
                    aria-label={`Bajar «${story.events[event]}»`}
                    disabled={index === order.length - 1}
                    onClick={() => move(index, 1)}
                  >
                    <ArrowDown size={17} aria-hidden="true" /> Bajar
                  </button>
                </div>
              )}
            </li>
          ))}
        </ol>
        <p className="sr-only" aria-live="polite">
          {announcement}
        </p>
        <div
          className={shared.feedback}
          role="status"
          ref={feedback}
          tabIndex={-1}
        >
          {finished && (
            <>
              <strong>
                <CheckCircle2 size={20} aria-hidden="true" /> ¡Así pasó!
              </strong>
              <p>{story.explanation}</p>
              {finalStory && (
                <p>
                  <strong>
                    Práctica terminada. Ordenaste las tres historias.
                  </strong>
                </p>
              )}
              {saveFailed && (
                <p>
                  Tu navegador no pudo guardar este avance. Puedes seguir
                  practicando aquí.
                </p>
              )}
            </>
          )}
          {result === "retry" && (
            <>
              <strong>Relee y vuelve a probar.</strong>
              <p>{story.clue}</p>
            </>
          )}
        </div>
        {!finished ? (
          <button type="button" className="button" onClick={check}>
            Comprobar el orden
          </button>
        ) : (
          <div className={shared.finishActions}>
            {!finalStory && (
              <button
                type="button"
                className="button"
                onClick={() => openStory(storyIndex + 1)}
              >
                Siguiente historia <ArrowRight size={18} aria-hidden="true" />
              </button>
            )}
            <Link
              className={finalStory ? "button" : "button button-outline"}
              href="/herramientas"
            >
              Volver a herramientas
            </Link>
            {finalStory && (
              <button
                type="button"
                className="button button-outline"
                onClick={() => openStory(0)}
              >
                Practicar de nuevo
              </button>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
