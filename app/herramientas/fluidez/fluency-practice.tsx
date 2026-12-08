"use client";
import { useEffect, useMemo, useState } from "react";
import { Play, RotateCcw, Square, Volume2 } from "lucide-react";
import { useNarration } from "@/components/use-narration";
import {
  accuracy,
  appendHistory,
  correctPerMinute,
  fluencyKey,
  maxAttemptsPerText,
  passageWords,
  progressMessage,
  readHistory,
  type FluencyAttempt,
} from "@/lib/fluency";
import { readingStorageKey } from "@/lib/reading-storage";
import styles from "./fluency.module.css";

type Phase = "ready" | "reading" | "done";
const dateFormat = new Intl.DateTimeFormat("es-PE", { day: "numeric", month: "short" });

export function FluencyPractice({
  storyId,
  title,
  level,
  passage,
}: {
  storyId: string;
  title: string;
  level: "paso" | "reto";
  passage: string;
}) {
  const words = useMemo(() => passageWords(passage), [passage]);
  const narration = useNarration();
  const [phase, setPhase] = useState<Phase>("ready");
  const [startedAt, setStartedAt] = useState(0);
  const [marked, setMarked] = useState<Set<number>>(new Set());
  const [attempts, setAttempts] = useState<FluencyAttempt[]>([]);
  const [history, setHistory] = useState<FluencyAttempt[]>([]);

  useEffect(() => {
    // Read the device history after hydration, as other local reading data does.
    const frame = requestAnimationFrame(() => {
      try {
        setHistory(readHistory(localStorage.getItem(readingStorageKey(fluencyKey))));
      } catch {
        // Practice works without saved history.
      }
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  function start() {
    narration.stop();
    setMarked(new Set());
    setStartedAt(Date.now());
    setPhase("reading");
  }

  function toggle(index: number) {
    if (phase !== "reading") return;
    setMarked((current) => {
      const next = new Set(current);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  }

  function finish() {
    const result: FluencyAttempt = {
      at: Date.now(),
      storyId,
      level,
      attempt: attempts.length + 1,
      seconds: Math.max(1, Math.round((Date.now() - startedAt) / 1000)),
      words: words.length,
      errors: marked.size,
    };
    setAttempts((current) => [...current, result]);
    setPhase("done");
    try {
      const next = appendHistory(history, result);
      localStorage.setItem(readingStorageKey(fluencyKey), JSON.stringify(next));
      setHistory(next);
    } catch {
      // The session result stays on screen even if it cannot be saved.
    }
  }

  const latest = attempts.at(-1);
  const progress = progressMessage(attempts);
  const best = Math.max(1, ...attempts.map((item) => correctPerMinute(item)));
  const markedWords = [...marked].sort((a, b) => a - b).map((index) => words[index]);
  const canRepeat = attempts.length < maxAttemptsPerText;

  return (
    <section className={styles.practice} aria-labelledby="fragmento">
      <div className={styles.toolbar}>
        <h2 id="fragmento">
          {title} · lectura {Math.min(attempts.length + (phase === "done" ? 0 : 1), maxAttemptsPerText)} de{" "}
          {maxAttemptsPerText}
        </h2>
        {phase !== "reading" && (
          <button
            type="button"
            className="button button-outline"
            onClick={() =>
              narration.speaking ? narration.stop() : narration.speak(passage)
            }
          >
            <Volume2 size={18} aria-hidden="true" />
            {narration.speaking ? "Detener el modelo" : "Escuchar el modelo"}
          </button>
        )}
      </div>
      <p className={styles.hint} role="status" aria-live="polite">
        {phase === "reading"
          ? "Leyendo… Toca una palabra si se lee mal o se salta."
          : phase === "done"
            ? "¡Listo! Miren juntos el resultado."
            : "Cuando el lector esté listo, empieza el cronómetro."}
      </p>
      <p className={styles.passage} data-phase={phase}>
        {words.map((word, index) => (
          <button
            key={index}
            type="button"
            className={styles.word}
            aria-pressed={marked.has(index)}
            disabled={phase !== "reading"}
            onClick={() => toggle(index)}
          >
            {word}
          </button>
        ))}
      </p>
      <div className={styles.actions}>
        {phase === "reading" ? (
          <button type="button" className="button" onClick={finish}>
            <Square size={18} aria-hidden="true" /> Terminó de leer
          </button>
        ) : phase === "ready" ? (
          <button type="button" className="button" onClick={start}>
            <Play size={18} aria-hidden="true" /> Empezar a leer
          </button>
        ) : canRepeat ? (
          <button type="button" className="button" onClick={start}>
            <RotateCcw size={18} aria-hidden="true" /> Leer otra vez
          </button>
        ) : null}
      </div>

      {latest && phase === "done" && (
        <div className={styles.result} data-testid="fluency-result">
          <dl className={styles.figures}>
            <div>
              <dt>Palabras correctas por minuto</dt>
              <dd>{correctPerMinute(latest)}</dd>
            </div>
            <div>
              <dt>Precisión</dt>
              <dd>{accuracy(latest)} %</dd>
            </div>
            <div>
              <dt>Tiempo</dt>
              <dd>{latest.seconds} s</dd>
            </div>
          </dl>
          {progress && <p className={styles.progress}>{progress}</p>}
          {markedWords.length > 0 && (
            <p>
              Repasen juntos: <strong>{markedWords.join(" · ")}</strong>
            </p>
          )}
          {attempts.length > 1 && (
            <ul className={styles.bars} aria-label="Lecturas de hoy">
              {attempts.map((item) => (
                <li key={item.attempt}>
                  <span>Lectura {item.attempt}</span>
                  <span
                    className={styles.bar}
                    style={{ width: `${(correctPerMinute(item) / best) * 100}%` }}
                    aria-hidden="true"
                  />
                  <strong>{correctPerMinute(item)}</strong>
                </li>
              ))}
            </ul>
          )}
          {!canRepeat && (
            <p>
              Tres lecturas del mismo texto es una buena práctica por hoy. Otro
              día, elijan un fragmento nuevo.
            </p>
          )}
        </div>
      )}

      {history.length > 0 && (
        <details className={styles.history}>
          <summary>Lecturas guardadas en este dispositivo</summary>
          <table>
            <thead>
              <tr>
                <th scope="col">Fecha</th>
                <th scope="col">Texto</th>
                <th scope="col">Lectura</th>
                <th scope="col">Correctas por minuto</th>
              </tr>
            </thead>
            <tbody>
              {history
                .slice(-8)
                .reverse()
                .map((item) => (
                  <tr key={item.at}>
                    <td>{dateFormat.format(item.at)}</td>
                    <td>
                      {item.storyId === storyId ? title : item.storyId} ·{" "}
                      {item.level === "paso" ? "Paso a paso" : "Un nuevo reto"}
                    </td>
                    <td>{item.attempt}</td>
                    <td>{correctPerMinute(item)}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </details>
      )}
    </section>
  );
}
