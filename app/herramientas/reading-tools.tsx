"use client";

import Link from "next/link";
import { useState } from "react";
import { MessageCircle, Play, Timer } from "lucide-react";
import { readingDurations, type ReadingDuration } from "@/lib/reading-duration";
import styles from "./tools.module.css";

const moments = [
  { label: "Antes", question: "¿Qué crees que pasará al mirar la portada?" },
  {
    label: "Durante",
    question: "¿Qué detalle te ayuda a entender lo que pasó?",
  },
  {
    label: "Después",
    question: "¿Cómo contarías la historia con tus palabras?",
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

function ConversationPrompts() {
  const [selected, setSelected] = useState(moments[0]);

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
          <p>Elige un momento y responde en voz alta.</p>
        </div>
      </div>
      <div className={styles.choices} role="group" aria-label="Momento de la lectura">
        {moments.map((moment) => (
          <button
            type="button"
            key={moment.label}
            aria-pressed={selected === moment}
            onClick={() => setSelected(moment)}
          >
            {moment.label}
          </button>
        ))}
      </div>
      <p className={styles.question} aria-live="polite">
        {selected.question}
      </p>
    </section>
  );
}

export function ReadingTools() {
  return (
    <div className={styles.tools}>
      <ReadingTimerSetup />
      <ConversationPrompts />
    </div>
  );
}
