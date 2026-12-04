"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, Lightbulb, PencilLine } from "lucide-react";
import type { literacyWorkshop } from "@/lib/literacy-workshop";
import type { WorkshopAssignment } from "@/lib/learning";
import { finishWorkshop } from "./actions";
import styles from "./workshop.module.css";

type Lesson = (typeof literacyWorkshop)[keyof typeof literacyWorkshop];

export function Workshop({
  lesson,
  assignment,
}: {
  lesson: Lesson;
  assignment?: WorkshopAssignment;
}) {
  const [step, setStep] = useState(0);
  const [choice, setChoice] = useState<number | null>(null);
  const [missed, setMissed] = useState<number | null>(null);
  const [outcome, setOutcome] = useState<"right" | "model" | null>(null);
  const nextHeading = useRef<HTMLHeadingElement>(null);
  const feedback = useRef<HTMLDivElement>(null);
  const question = lesson.questions[step];

  useEffect(() => {
    if (step > 0) nextHeading.current?.focus();
  }, [step]);
  useEffect(() => {
    if (missed !== null || outcome) feedback.current?.focus();
  }, [missed, outcome]);

  function reviewChoice() {
    if (!question || choice === null || outcome) return;
    if (choice === question.correct) setOutcome("right");
    else if (missed !== null) setOutcome("model");
    else {
      setMissed(choice);
      setChoice(null);
    }
  }

  function advance() {
    setChoice(null);
    setMissed(null);
    setOutcome(null);
    setStep(step + 1);
  }

  return (
    <div className={styles.layout}>
      <article id="texto-taller" tabIndex={-1} className={styles.reading}>
        <h2>{lesson.title}</h2>
        {lesson.passage.map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}
      </article>
      <section className={styles.activity} aria-labelledby="actividad-taller">
        <p className={styles.step}>
          Actividad {step + 1} de {lesson.questions.length + 1}
        </p>
        <h2 id="actividad-taller" ref={nextHeading} tabIndex={-1}>
          {question ? question.skill : "Escribe y revisa"}
        </h2>
        {question ? (
          <>
            <fieldset className={styles.options} disabled={outcome !== null}>
              <legend>{question.prompt}</legend>
              {question.choices.map((option, index) => (
                <label key={option}>
                  <input
                    type="radio"
                    name="opcion-taller"
                    checked={choice === index}
                    disabled={missed === index}
                    onChange={() => setChoice(index)}
                  />
                  {option}
                </label>
              ))}
            </fieldset>
            <div
              className={styles.feedback}
              role="status"
              tabIndex={-1}
              ref={feedback}
            >
              {outcome ? (
                <p>
                  <strong>
                    {outcome === "right"
                      ? "¡Encontraste la idea!"
                      : "Veamos un ejemplo."}
                  </strong>{" "}
                  {question.explanation}
                </p>
              ) : missed !== null ? (
                <p>
                  <Lightbulb aria-hidden="true" size={18} />{" "}
                  <strong>Prueba con esta pista.</strong> {question.hint}
                </p>
              ) : null}
            </div>
            {outcome ? (
              <button type="button" className="button" onClick={advance}>
                {step + 1 === lesson.questions.length
                  ? "Ir a escribir"
                  : "Siguiente actividad"}
                <ArrowRight aria-hidden="true" size={18} />
              </button>
            ) : (
              <div className={styles.actions}>
                <button
                  type="button"
                  className="button"
                  disabled={choice === null}
                  onClick={reviewChoice}
                >
                  Comprobar mi respuesta
                </button>
                {missed !== null && <a href="#texto-taller">Volver al texto</a>}
              </div>
            )}
          </>
        ) : (
          <>
            <p>{lesson.writing.prompt}</p>
            <label className={styles.draft}>
              <span>
                <PencilLine aria-hidden="true" size={18} /> Mi borrador
              </span>
              <textarea
                rows={4}
                maxLength={500}
                autoComplete="off"
                spellCheck={false}
                aria-describedby="ayuda-borrador"
                placeholder={lesson.writing.starter}
              />
            </label>
            <p id="ayuda-borrador" className={styles.note}>
              También puedes escribir en tu cuaderno. El borrador no se guarda
              al recargar.
            </p>
            <fieldset className={styles.review}>
              <legend>Reviso lo que escribí</legend>
              {lesson.writing.checklist.map((item) => (
                <label key={item}>
                  <input type="checkbox" />
                  {item}
                </label>
              ))}
            </fieldset>
            <details className={styles.example}>
              <summary>Ver un ejemplo</summary>
              <p>{lesson.writing.example}</p>
            </details>
            {assignment && <WorkshopFinish assignment={assignment} />}
          </>
        )}
      </section>
    </div>
  );
}

function WorkshopFinish({ assignment }: { assignment: WorkshopAssignment }) {
  const [error, submit, pending] = useActionState(
    finishWorkshop.bind(null, assignment.id),
    "",
  );
  if (assignment.completedAt !== null) {
    return (
      <div className={styles.feedback}>
        <p role="status">
          Práctica terminada. Tu acompañante ya puede ver tu avance.
        </p>
        <Link href="/aprender">Volver a mis lecturas</Link>
      </div>
    );
  }
  return (
    <form action={submit} className={styles.actions}>
      <button type="submit" className="button" disabled={pending}>
        {pending ? "Guardando…" : "Terminar práctica"}
      </button>
      {error && <p role="status">{error}</p>}
    </form>
  );
}
