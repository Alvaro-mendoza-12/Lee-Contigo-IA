"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Pause, Play, Timer } from "lucide-react";
import type { ReadingDuration } from "@/lib/reading-duration";
import styles from "./reading-session.module.css";

type Clock = {
  deadline?: number | null;
  remaining: number;
};

export function ReadingSession({
  duration,
  practiceHref,
  onPractice,
  onContinue,
}: {
  duration: ReadingDuration;
  practiceHref?: string;
  onPractice: () => void;
  onContinue: () => void;
}) {
  const [clock, setClock] = useState<Clock>({
    remaining: duration * 60_000,
  });
  const [dismissed, setDismissed] = useState(false);
  const done = clock.remaining === 0;
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    const start = window.setTimeout(() => {
      const remaining = duration * 60_000;
      setClock({ remaining, deadline: Date.now() + remaining });
    }, 0);
    return () => window.clearTimeout(start);
  }, [duration]);

  useEffect(() => {
    const deadline = clock.deadline;
    if (deadline == null) return;
    const interval = window.setInterval(() => {
      const remaining = Math.max(0, deadline - Date.now());
      setClock((current) =>
        current.deadline === deadline
          ? { remaining, deadline: remaining ? deadline : null }
          : current,
      );
    }, 250);
    return () => window.clearInterval(interval);
  }, [clock.deadline]);

  useEffect(() => {
    if (done) heading.current?.focus();
  }, [done]);

  function toggle() {
    if (clock.deadline === undefined) return;
    if (clock.deadline === null) {
      setClock({ ...clock, deadline: Date.now() + clock.remaining });
      return;
    }
    setClock({
      deadline: null,
      remaining: Math.max(0, clock.deadline - Date.now()),
    });
  }

  if (dismissed) return null;

  if (done) {
    return (
      <section className={styles.next} aria-labelledby="timed-reading-complete">
        <h2 id="timed-reading-complete" ref={heading} tabIndex={-1}>
          ¡Terminaste tu tiempo de lectura!
        </h2>
        <p>
          {practiceHref
            ? "Si ya terminaste el cuento, puedes hacer su práctica."
            : "Mira la página donde te quedaste. Cuenta qué pasó y sigue leyendo desde aquí."}
        </p>
        <div className={styles.nextActions}>
          {practiceHref && (
            <Link className="button" href={practiceHref} onClick={onPractice}>
              Practicar este cuento
            </Link>
          )}
          <button
            className={practiceHref ? "button button-outline" : "button"}
            type="button"
            onClick={() => {
              setDismissed(true);
              onContinue();
            }}
          >
            Seguir leyendo
          </button>
        </div>
      </section>
    );
  }

  const seconds = Math.ceil(clock.remaining / 1000);
  const minutes = Math.floor(seconds / 60);
  const secondsInMinute = seconds % 60;
  const running = clock.deadline !== null;
  return (
    <div className={styles.bar}>
      <div
        className={styles.time}
        role="timer"
        aria-label={`${minutes} min ${secondsInMinute} s restantes`}
      >
        <Timer size={21} aria-hidden="true" />
        <span aria-hidden="true">
          {minutes}:{String(secondsInMinute).padStart(2, "0")}
        </span>
      </div>
      <button
        type="button"
        className="button button-outline"
        onClick={toggle}
        disabled={clock.deadline === undefined}
      >
        {running ? <Pause size={17} aria-hidden="true" /> : <Play size={17} aria-hidden="true" />}
        {running ? "Pausar" : "Continuar"}
      </button>
    </div>
  );
}
