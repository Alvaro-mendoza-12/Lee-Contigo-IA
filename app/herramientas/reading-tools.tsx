"use client";

import { useEffect, useState } from "react";
import { MessageCircle, Pause, Play, RotateCcw, Timer } from "lucide-react";
import styles from "./tools.module.css";

const durations = [3, 5, 10];
const timerMessages = {
  idle: "",
  reading: "Tiempo de lectura en marcha.",
  paused: "Lectura en pausa.",
  finished: "¡Terminaste tu tiempo de lectura!",
};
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

function secondsLeft(deadline: number) {
  return Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
}

function ReadingTimer() {
  const [duration, setDuration] = useState(5);
  const [remaining, setRemaining] = useState(5 * 60);
  const [deadline, setDeadline] = useState<number | null>(null);
  const [phase, setPhase] = useState<keyof typeof timerMessages>("idle");
  const running = deadline !== null;

  useEffect(() => {
    if (deadline === null) return;
    const tick = window.setInterval(() => {
      const seconds = secondsLeft(deadline);
      setRemaining(seconds);
      if (seconds === 0) {
        setDeadline(null);
        setPhase("finished");
      }
    }, 250);
    return () => window.clearInterval(tick);
  }, [deadline]);

  function reset(minutes: number) {
    setDeadline(null);
    setDuration(minutes);
    setRemaining(minutes * 60);
    setPhase("idle");
  }

  function toggle() {
    if (deadline !== null) {
      const seconds = secondsLeft(deadline);
      setRemaining(seconds);
      setDeadline(null);
      setPhase(seconds ? "paused" : "finished");
      return;
    }
    const seconds = remaining || duration * 60;
    setRemaining(seconds);
    setDeadline(Date.now() + seconds * 1000);
    setPhase("reading");
  }

  const minutes = Math.floor(remaining / 60);
  const seconds = remaining % 60;
  const label = running
    ? "Pausar"
    : phase === "paused"
      ? "Continuar"
      : "Empezar";

  return (
    <section className={styles.card} aria-labelledby="tools-timer">
      <div className={styles.cardHeading}>
        <span className={styles.icon}>
          <Timer aria-hidden="true" />
        </span>
        <div>
          <h2 id="tools-timer">Tiempo para leer</h2>
          <p>Abre tu libro o cuaderno y elige cuánto quieres leer.</p>
        </div>
      </div>
      <div
        className={styles.choices}
        role="group"
        aria-label="Duración de la lectura"
      >
        {durations.map((minutes) => (
          <button
            type="button"
            key={minutes}
            aria-pressed={duration === minutes}
            disabled={running}
            onClick={() => reset(minutes)}
          >
            {minutes} min
          </button>
        ))}
      </div>
      <div
        className={styles.clock}
        role="timer"
        aria-label={`${minutes} min ${seconds} s restantes`}
      >
        <span aria-hidden="true">
          {minutes}:{String(seconds).padStart(2, "0")}
        </span>
      </div>
      <div className={styles.actions}>
        <button type="button" className={styles.primary} onClick={toggle}>
          {running ? (
            <Pause size={18} aria-hidden="true" />
          ) : (
            <Play size={18} aria-hidden="true" />
          )}
          {label}
        </button>
        <button type="button" onClick={() => reset(duration)}>
          <RotateCcw size={18} aria-hidden="true" /> Reiniciar
        </button>
      </div>
      <p className={styles.status} role="status">
        {timerMessages[phase]}
      </p>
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
      <div
        className={styles.choices}
        role="group"
        aria-label="Momento de la lectura"
      >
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
      <ReadingTimer />
      <ConversationPrompts />
    </div>
  );
}
