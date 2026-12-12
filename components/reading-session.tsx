"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Pause, Play, Timer } from "lucide-react";
import {
  readReadingClock,
  saveReadingClock,
  type ReadingClock,
} from "@/lib/reading-clock";
import type { ReadingDuration } from "@/lib/reading-duration";
import styles from "./reading-session.module.css";

export function ReadingSession({
  storyId,
  duration,
  practiceHref,
  onPractice,
  onContinue,
}: {
  storyId: string;
  duration: ReadingDuration;
  practiceHref?: string;
  onPractice: () => void;
  onContinue: () => void;
}) {
  const [clock, setClock] = useState<ReadingClock>();
  const [now, setNow] = useState(0);
  const total = duration * 60_000;
  const deadline = clock?.status === "running" ? clock.deadline : undefined;
  const done = clock?.status === "done";
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    const pending = window.setTimeout(() => {
      const startedAt = Date.now();
      const saved = readReadingClock(storyId, duration);
      let initial: ReadingClock = saved ?? {
        status: "running",
        deadline: startedAt + total,
      };
      if (initial.status === "running" && initial.deadline <= startedAt) {
        initial = { status: "done" };
      }
      saveReadingClock(storyId, duration, initial);
      setNow(startedAt);
      setClock(initial);
    }, 0);
    return () => window.clearTimeout(pending);
  }, [duration, storyId, total]);

  useEffect(() => {
    if (deadline === undefined) return;
    const interval = window.setInterval(() => {
      const currentTime = Date.now();
      if (currentTime < deadline) {
        setNow(currentTime);
        return;
      }
      window.clearInterval(interval);
      const finished: ReadingClock = { status: "done" };
      saveReadingClock(storyId, duration, finished);
      setClock(finished);
    }, 250);
    return () => window.clearInterval(interval);
  }, [deadline, duration, storyId]);

  useEffect(() => {
    if (done) heading.current?.focus();
  }, [done]);

  function updateClock(next: ReadingClock) {
    saveReadingClock(storyId, duration, next);
    setClock(next);
  }

  function toggle() {
    const currentTime = Date.now();
    if (clock?.status === "paused") {
      setNow(currentTime);
      updateClock({
        status: "running",
        deadline: currentTime + clock.remaining,
      });
      return;
    }
    if (clock?.status === "running") {
      const remaining = clock.deadline - currentTime;
      updateClock(
        remaining > 0 ? { status: "paused", remaining } : { status: "done" },
      );
    }
  }

  if (clock?.status === "dismissed") return null;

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
            <Link
              className="button"
              href={practiceHref}
              onClick={onPractice}
              onNavigate={() => updateClock({ status: "dismissed" })}
            >
              Practicar este cuento
            </Link>
          )}
          <button
            className={practiceHref ? "button button-outline" : "button"}
            type="button"
            onClick={() => {
              updateClock({ status: "dismissed" });
              onContinue();
            }}
          >
            Seguir leyendo
          </button>
        </div>
      </section>
    );
  }

  const remaining =
    clock?.status === "paused"
      ? clock.remaining
      : deadline === undefined
        ? total
        : Math.min(total, Math.max(0, deadline - now));
  const seconds = Math.ceil(remaining / 1000);
  const minutes = Math.floor(seconds / 60);
  const secondsInMinute = seconds % 60;
  const paused = clock?.status === "paused";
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
        disabled={!clock}
      >
        {paused ? (
          <Play size={17} aria-hidden="true" />
        ) : (
          <Pause size={17} aria-hidden="true" />
        )}
        {paused ? "Continuar" : "Pausar"}
      </button>
    </div>
  );
}
