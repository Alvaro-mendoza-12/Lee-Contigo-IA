"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import Link from "next/link";
import { ArrowRight, Lightbulb } from "lucide-react";
import type { ContextWordLesson } from "@/lib/context-words";
import {
  readPracticeProgress,
  subscribeToPracticeProgress,
  writePracticeProgress,
} from "@/lib/practice-progress";
import styles from "./words.module.css";

export function WordPractice({
  scope,
  practiceId,
  lesson,
  passage,
  next,
}: {
  scope: string;
  practiceId: string;
  lesson: ContextWordLesson;
  passage: string;
  next: { href: string; label: string };
}) {
  const savedStep = useSyncExternalStore(
    subscribeToPracticeProgress,
    () => Math.min(2, readPracticeProgress(scope, practiceId)),
    () => 0,
  );
  const [activeStep, setActiveStep] = useState<number>();
  const step = activeStep ?? savedStep;
  const [choice, setChoice] = useState<number | null>(null);
  const [missed, setMissed] = useState<number | null>(null);
  const [outcome, setOutcome] = useState<"correct" | "example" | null>(null);
  const [saveFailed, setSaveFailed] = useState(false);
  const question = step === 0 ? lesson.meaning : lesson.transfer;
  const heading = useRef<HTMLHeadingElement>(null);
  const feedback = useRef<HTMLDivElement>(null);
  const hasMoved = useRef(false);
  const fieldName = useId();
  const textId = useId();

  useEffect(() => {
    if (hasMoved.current) heading.current?.focus();
  }, [step]);
  useEffect(() => {
    if (missed !== null || outcome) feedback.current?.focus();
  }, [missed, outcome]);

  function check() {
    if (choice === null || outcome) return;
    if (choice !== question.correct && missed === null) {
      setMissed(choice);
      setChoice(null);
      return;
    }

    setActiveStep(step);
    setOutcome(choice === question.correct ? "correct" : "example");
    const milestone = Math.max(
      readPracticeProgress(scope, practiceId),
      step + 1,
    );
    setSaveFailed(!writePracticeProgress(scope, practiceId, milestone));
  }

  function move(next: number) {
    hasMoved.current = true;
    setChoice(null);
    setMissed(null);
    setOutcome(null);
    setActiveStep(next);
  }

  if (step === 2) {
    return (
      <section className={styles.card} aria-labelledby="palabra-practica">
        <h2 tabIndex={-1} ref={heading} id="palabra-practica">
          Una palabra para recordar
        </h2>
        <p className={styles.step}>Práctica terminada</p>
        <p>{lesson.transfer.explanation}</p>
        <p>
          Cuando otra palabra te detenga, relee la frase y la que viene antes o
          después. Si aún queda duda, pregunta qué significa.
        </p>
        {saveFailed && <p>El navegador no pudo guardar este avance.</p>}
        <div className={styles.finishActions}>
          <Link className="button" href={next.href}>
            {next.label} <ArrowRight size={18} aria-hidden="true" />
          </Link>
          <button
            className="button button-outline"
            type="button"
            onClick={() => move(0)}
          >
            Practicar otra vez
          </button>
        </div>
      </section>
    );
  }

  return (
    <div className={step === 0 ? styles.layout : undefined}>
      {step === 0 && (
        <section className={styles.card} aria-label="Texto de la práctica">
          <h2>Lee lo que pasó</h2>
          <blockquote className={styles.passage} id={textId}>
            {passage}
          </blockquote>
          <details>
            <summary>¿Cómo busco una pista?</summary>
            <p>
              Encuentra «{lesson.word}». Lee su frase y las de al lado. Busca
              una acción o un detalle que te ayude a entenderla.
            </p>
          </details>
          <a className={styles.back} href="#palabra-practica">
            Ir a la pregunta
          </a>
        </section>
      )}
      <section className={styles.card} aria-labelledby="palabra-practica">
        <p className={styles.step}>Paso {step + 1} de 2</p>
        <h2 tabIndex={-1} ref={heading} id="palabra-practica">
          {step === 0 ? "Encuentra la pista" : "Pruébala en otra frase"}
        </h2>
        {step === 1 && (
          <p className={styles.scene} id={textId}>
            {lesson.transfer.scene}
          </p>
        )}
        <fieldset
          className={styles.options}
          disabled={outcome !== null}
          aria-describedby={textId}
        >
          <legend>{question.prompt}</legend>
          {question.choices.map((option, index) => (
            <label key={option}>
              <input
                type="radio"
                name={fieldName}
                checked={choice === index}
                disabled={missed === index}
                onChange={() => {
                  setActiveStep(step);
                  setChoice(index);
                }}
              />
              {option}
            </label>
          ))}
        </fieldset>
        {step === 0 && !outcome && (
          <details>
            <summary>Ayúdame a encontrarla</summary>
            <blockquote className={styles.clue}>{lesson.clue}</blockquote>
          </details>
        )}
        <div
          className={styles.feedback}
          role="status"
          ref={feedback}
          tabIndex={-1}
        >
          {outcome ? (
            <>
              <strong>
                {outcome === "correct"
                  ? "¡Encontraste una pista!"
                  : "Leámoslo juntos"}
              </strong>
              <p>{question.explanation}</p>
            </>
          ) : missed !== null ? (
            <>
              <strong>
                <Lightbulb aria-hidden="true" size={18} /> Prueba con esta pista
              </strong>
              <p>{question.hint}</p>
            </>
          ) : null}
          {saveFailed && <p>El navegador no pudo guardar este avance.</p>}
        </div>
        {outcome ? (
          <button
            className="button"
            type="button"
            onClick={() => move(step + 1)}
          >
            {step === 0 ? "Probar en otra frase" : "Terminar práctica"}
            <ArrowRight size={18} aria-hidden="true" />
          </button>
        ) : (
          <button
            className="button"
            type="button"
            onClick={check}
            disabled={choice === null}
          >
            Comprobar mi respuesta
          </button>
        )}
      </section>
    </div>
  );
}
