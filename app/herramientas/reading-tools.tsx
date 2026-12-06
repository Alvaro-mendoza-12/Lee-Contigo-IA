"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, MessageCircle, Play, Timer } from "lucide-react";
import { readingDurations, type ReadingDuration } from "@/lib/reading-duration";
import { conversationMoments, type ConversationMoment } from "@/lib/reading";
import styles from "./tools.module.css";

const moments = [
  {
    label: "Antes",
    example: "La portada muestra una planta que empieza a crecer.",
    question: "¿Qué crees que pasará al mirar la portada?",
    starter: "Creo que pasará… porque veo…",
  },
  {
    label: "Durante",
    example: "Nico enterró una semilla. Pasaron varios días y aún no veía nada.",
    question: "¿Qué detalle te ayuda a entender lo que pasó?",
    starter: "La parte que me da una pista es…",
  },
  {
    label: "Después",
    example: "Nico encontró una semilla y decidió plantarla. Recuerda qué pasó al final.",
    question: "¿Cómo contarías la historia con tus palabras?",
    starter: "Al principio… Luego… Al final…",
  },
];

function ReadingTimerSetup() {
  const [duration, setDuration] = useState<ReadingDuration>(5);

  return (
    <section className={styles.card} aria-labelledby="tools-timer">
      <div className={styles.cardHeading}>
        <span className={styles.icon}>
          <Timer aria-hidden="true" />
        </span>
        <div>
          <h2 id="tools-timer">Tiempo para leer</h2>
          <p>Elige cuántos minutos quieres leer. Después escoge un cuento.</p>
        </div>
      </div>
      <div className={styles.choices} role="group" aria-label="Duración de la lectura">
        {readingDurations.map((minutes) => (
          <button
            type="button"
            key={minutes}
            aria-pressed={duration === minutes}
            onClick={() => setDuration(minutes)}
          >
            {minutes} min
          </button>
        ))}
      </div>
      <div className={styles.actions}>
        <Link className="button" href={`/biblioteca?tiempo=${duration}`}>
          <Play size={18} aria-hidden="true" /> Empezar
        </Link>
      </div>
    </section>
  );
}

function ConversationPrompts({
  initialMoment,
}: {
  initialMoment: ConversationMoment;
}) {
  const [step, setStep] = useState(conversationMoments.indexOf(initialMoment));
  const selected = moments[step];
  const next = moments[step + 1];
  const question = useRef<HTMLParagraphElement>(null);
  const moveFocus = useRef(false);

  useEffect(() => {
    if (moveFocus.current) {
      question.current?.focus();
      moveFocus.current = false;
    }
  }, [step]);

  return (
    <section
      className={`${styles.card} ${styles.conversation}`}
      aria-labelledby="tools-conversation"
    >
      <div className={styles.cardHeading}>
        <span className={styles.icon}>
          <MessageCircle aria-hidden="true" />
        </span>
        <div>
          <h2 id="tools-conversation">Hablemos del cuento</h2>
          <p>Lee el ejemplo o usa tu cuento. Responde en voz alta.</p>
        </div>
      </div>
      <div className={styles.choices} role="group" aria-label="Momento de la lectura">
        {moments.map((moment, index) => (
          <button
            type="button"
            key={moment.label}
            aria-pressed={selected === moment}
            onClick={() => setStep(index)}
          >
            {moment.label}
          </button>
        ))}
      </div>
      <div className={styles.conversationPrompt}>
        <p>
          <strong>En «La semilla viajera».</strong> {selected.example}
        </p>
        <p
          className={styles.question}
          aria-live="polite"
          ref={question}
          tabIndex={-1}
        >
          {selected.question}
        </p>
        <p>
          <strong>Puedes empezar así.</strong> {selected.starter}
        </p>
      </div>
      <div className={styles.actions}>
        {next ? (
          <button
            type="button"
            className="button"
            onClick={() => {
              moveFocus.current = true;
              setStep(step + 1);
            }}
          >
            Pasar a {next.label}
            <ArrowRight size={17} aria-hidden="true" />
          </button>
        ) : (
          <Link className="button" href="/biblioteca#cuentos">
            Elegir otro cuento <ArrowRight size={17} aria-hidden="true" />
          </Link>
        )}
        <Link
          className="button button-outline"
          href={`/leer/semilla-viajera?conversar=${conversationMoments[step]}`}
        >
          Leer el cuento del ejemplo
        </Link>
      </div>
    </section>
  );
}

export function ReadingTools({
  initialMoment = "antes",
}: {
  initialMoment?: ConversationMoment;
}) {
  return (
    <div className={styles.tools}>
      <ReadingTimerSetup />
      <ConversationPrompts key={initialMoment} initialMoment={initialMoment} />
    </div>
  );
}
