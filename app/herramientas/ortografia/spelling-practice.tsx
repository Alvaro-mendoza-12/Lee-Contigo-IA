"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { ArrowRight, Lightbulb } from "lucide-react";
import {
  readPracticeProgress,
  subscribeToPracticeProgress,
  writePracticeProgress,
} from "@/lib/practice-progress";
import {
  normalizeSpelling,
  type SpellingContrast,
} from "@/lib/spelling-contrast";
import styles from "../palabras/words.module.css";
import spellingStyles from "./spelling.module.css";

type Feedback = "hint" | "correct" | "example";

export function SpellingPractice({
  scope,
  progressId,
  lesson,
  next,
}: {
  scope: string;
  progressId: string;
  lesson: SpellingContrast;
  next: { href: string; label: string };
}) {
  const savedStep = useSyncExternalStore(
    subscribeToPracticeProgress,
    () =>
      Math.min(
        readPracticeProgress(scope, progressId),
        lesson.sentences.length,
      ),
    () => 0,
  );
  const [activeStep, setActiveStep] = useState<number | null>(null);
  const [draft, setDraft] = useState("");
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [saveFailed, setSaveFailed] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const status = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const moved = useRef(false);
  const step = activeStep ?? savedStep;
  const sentence = lesson.sentences[step];
  const finished = feedback === "correct" || feedback === "example";

  useEffect(() => {
    if (moved.current) {
      heading.current?.focus();
      moved.current = false;
    }
  }, [step]);

  useEffect(() => {
    if (feedback) status.current?.focus();
  }, [feedback]);

  function move(next: number) {
    moved.current = true;
    setActiveStep(next);
    setDraft("");
    setFeedback(null);
  }

  function changeDraft(text: string) {
    setActiveStep(step);
    setDraft(text);
  }

  function checkSentence() {
    const word = normalizeSpelling(draft);
    if (!word || !sentence) return;
    if (word !== sentence.answer && feedback !== "hint") {
      setDraft("");
      setFeedback("hint");
      return;
    }
    setFeedback(word === sentence.answer ? "correct" : "example");
    if (savedStep < step + 1)
      setSaveFailed(!writePracticeProgress(scope, progressId, step + 1));
  }

  if (!sentence) {
    return (
      <section className={styles.card} aria-labelledby="ortografia-escritura">
        <h2 id="ortografia-frase" tabIndex={-1} ref={heading}>
          Práctica terminada
        </h2>
        <p>Terminaste «{lesson.title}».</p>
        <p>{lesson.remember}</p>
        <h3 id="ortografia-escritura">Ahora una frase tuya</h3>
        <p>{lesson.write} Puedes hacerlo en tu cuaderno.</p>
        <details>
          <summary>Escribir aquí</summary>
          <p>Al salir o recargar se borra lo que escribas aquí.</p>
          <div className={spellingStyles.options}>
            <label className={spellingStyles.field}>
              Mi texto
              <textarea
                rows={3}
                maxLength={240}
                spellCheck={false}
                value={draft}
                onChange={(event) => changeDraft(event.target.value)}
              />
            </label>
          </div>
        </details>
        <p>Relee tu texto. ¿Las palabras dicen lo que querías contar?</p>
        {saveFailed && (
          <p role="status">Este navegador no pudo guardar tu avance.</p>
        )}
        <div className={styles.finishActions}>
          <Link className="button" href={next.href}>
            {next.label} <ArrowRight size={18} aria-hidden="true" />
          </Link>
          <button
            type="button"
            className="button button-outline"
            onClick={() => move(0)}
          >
            Practicar otra vez
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className={styles.card} aria-labelledby="ortografia-frase">
      <p className={styles.step} id="ortografia-avance">
        {lesson.title} · Frase {step + 1} de {lesson.sentences.length}
      </p>
      <h2
        id="ortografia-frase"
        tabIndex={-1}
        ref={heading}
        aria-describedby="ortografia-avance"
      >
        {step === 0 ? "Completa la frase" : "Prueba en otra frase"}
      </h2>
      <p className={spellingStyles.context} id="ortografia-escena">
        {lesson.context}
      </p>
      {!finished && (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            checkSentence();
          }}
        >
          <p className={spellingStyles.sentence} id="ortografia-contexto">
            {sentence.before}
            <span className={spellingStyles.blank}>
              <span aria-hidden="true">____</span>
              <span className={spellingStyles.visuallyHidden}>
                {" "}
                espacio en blanco{" "}
              </span>
            </span>
            {sentence.after}
          </p>
          <fieldset
            className={spellingStyles.choiceSet}
            aria-describedby="ortografia-contexto"
          >
            <legend>Elige una palabra</legend>
            <div className={spellingStyles.options}>
              {lesson.words.map((word) => (
                <button
                  className="button button-outline"
                  key={word}
                  type="button"
                  aria-pressed={normalizeSpelling(draft) === word}
                  onClick={() => changeDraft(word)}
                >
                  {word}
                </button>
              ))}
            </div>
          </fieldset>
          <label className={spellingStyles.field}>
            Tu respuesta
            <input
              ref={input}
              type="text"
              maxLength={30}
              autoComplete="off"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint="done"
              aria-describedby="ortografia-contexto"
              value={draft}
              onChange={(event) => changeDraft(event.target.value)}
            />
          </label>
          <button type="submit" className="button" disabled={!draft.trim()}>
            Comprobar
          </button>
        </form>
      )}
      <div className={styles.feedback} role="status" tabIndex={-1} ref={status}>
        {feedback === "hint" ? (
          <>
            <strong>
              <Lightbulb aria-hidden="true" size={17} /> Prueba con esta pista
            </strong>
            <p>{sentence.hint}</p>
            <button
              className={spellingStyles.retry}
              type="button"
              onClick={() => input.current?.focus()}
            >
              Volver a escribir
            </button>
          </>
        ) : finished ? (
          <>
            <strong>
              {feedback === "correct" ? "¡Bien escrito!" : "Veamos cómo queda"}
            </strong>
            <p>
              {sentence.before}
              <b>{sentence.answer}</b>
              {sentence.after}
            </p>
            <p>{sentence.explain}</p>
            {saveFailed && <p>Este navegador no pudo guardar tu avance.</p>}
          </>
        ) : null}
      </div>
      {finished && (
        <button className="button" type="button" onClick={() => move(step + 1)}>
          {step + 1 === lesson.sentences.length
            ? "Escribir mi propia frase"
            : "Siguiente frase"}
          <ArrowRight size={18} aria-hidden="true" />
        </button>
      )}
    </section>
  );
}
