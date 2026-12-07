"use client";

import {
  useActionState,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import Link from "next/link";
import { ArrowRight, Lightbulb, PencilLine } from "lucide-react";
import type { WorkshopLesson } from "@/lib/literacy-workshop";
import {
  readPracticeProgress,
  subscribeToPracticeProgress,
  writePracticeProgress,
} from "@/lib/practice-progress";
import { finishWorkshop } from "./actions";
import { ProblemBoard, ProblemCheck } from "./problem-tools";
import styles from "./workshop.module.css";

type NextPractice = { href: string; label: string };

export function Workshop({
  lesson,
  assignmentId,
  progress,
  next,
}: {
  lesson: WorkshopLesson;
  assignmentId?: string;
  progress?: { scope: string; id: string };
  next: NextPractice;
}) {
  const finalStep = lesson.questions.length + 1;
  const saved = useSyncExternalStore(
    subscribeToPracticeProgress,
    () => (progress ? readPracticeProgress(progress.scope, progress.id) : 0),
    () => 0,
  );
  const [activeStep, setActiveStep] = useState<number>();
  // An assignment only reaches the result page after the server confirms completion.
  const lastLocalStep = assignmentId ? finalStep - 1 : finalStep;
  const step = activeStep ?? Math.min(saved, lastLocalStep);
  const [saveFailed, setSaveFailed] = useState(false);
  const [choice, setChoice] = useState<number | null>(null);
  const [missed, setMissed] = useState<number | null>(null);
  const [outcome, setOutcome] = useState<"right" | "model" | null>(null);
  const nextHeading = useRef<HTMLHeadingElement>(null);
  const focusStep = useRef(false);
  const feedback = useRef<HTMLDivElement>(null);
  const question = lesson.questions[step];

  useEffect(() => {
    if (focusStep.current) nextHeading.current?.focus();
    focusStep.current = false;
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

  function moveTo(nextStep: number) {
    setChoice(null);
    setMissed(null);
    setOutcome(null);
    focusStep.current = true;
    setActiveStep(nextStep);
    if (progress && nextStep > saved) {
      setSaveFailed(
        !writePracticeProgress(progress.scope, progress.id, nextStep),
      );
    }
  }

  return (
    <div className={styles.layout}>
      <article id="texto-taller" tabIndex={-1} className={styles.reading}>
        <h2>{lesson.title}</h2>
        {lesson.passage.map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}
        <a className={styles.textLink} href="#actividad-taller">
          Ir a la actividad <ArrowRight aria-hidden="true" size={18} />
        </a>
      </article>
      <section className={styles.activity} aria-labelledby="actividad-taller">
        {step < finalStep && (
          <p className={styles.step}>
            Actividad {step + 1} de {finalStep}
          </p>
        )}
        <h2 id="actividad-taller" ref={nextHeading} tabIndex={-1}>
          {step === finalStep
            ? "Práctica terminada"
            : (question?.skill ?? "Escribe y revisa")}
        </h2>
        {saveFailed && (
          <p className={styles.note}>
            Tu navegador no pudo guardar el paso. Puedes seguir aquí.
          </p>
        )}
        {step === finalStep ? (
          <>
            <p>Leíste, buscaste pistas y revisaste tu idea.</p>
            <div className={styles.actions}>
              <Link className="button" href={next.href}>
                {next.label} <ArrowRight aria-hidden="true" size={18} />
              </Link>
              <button
                type="button"
                className={styles.textLink}
                onClick={() => moveTo(0)}
              >
                Repetir este texto
              </button>
            </div>
          </>
        ) : question ? (
          <>
            <fieldset
              id="opciones-taller"
              tabIndex={-1}
              className={styles.options}
              disabled={outcome !== null}
            >
              <legend>{question.prompt}</legend>
              {question.choices.map((option, index) => (
                <label key={option}>
                  <input
                    type="radio"
                    name="opcion-taller"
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
            {question.representation && !outcome && (
              <details className={styles.example}>
                <summary>Dibujar los datos</summary>
                {question.problemModel ? (
                  <ProblemBoard key={step} model={question.problemModel} />
                ) : (
                  <p>{question.representation}</p>
                )}
                <a className={styles.textLink} href="#opciones-taller">
                  Volver a las opciones
                </a>
              </details>
            )}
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
              <>
                {question.reflection && (
                  <p className={styles.reflection}>
                    <strong>Explícalo con tus palabras.</strong>{" "}
                    {question.reflection}
                  </p>
                )}
                {question.problemModel && (
                  <ProblemCheck model={question.problemModel} />
                )}
                <button
                  type="button"
                  className="button"
                  onClick={() => moveTo(step + 1)}
                >
                  {step + 1 === lesson.questions.length
                    ? "Ir a escribir"
                    : "Siguiente actividad"}
                  <ArrowRight aria-hidden="true" size={18} />
                </button>
              </>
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
                <a href="#texto-taller">Volver al texto</a>
              </div>
            )}
          </>
        ) : (
          <WorkshopWriting
            writing={lesson.writing}
            assignmentId={assignmentId}
            onFinish={() => moveTo(finalStep)}
          />
        )}
      </section>
    </div>
  );
}

const writingSteps = ["Piensa", "Escribe", "Revisa"] as const;
type WritingStep = (typeof writingSteps)[number];

function WorkshopWriting({
  writing,
  assignmentId,
  onFinish,
}: {
  writing: WorkshopLesson["writing"];
  assignmentId?: string;
  onFinish: () => void;
}) {
  const [phase, setPhase] = useState<WritingStep>("Piensa");
  const [draft, setDraft] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const hasMoved = useRef(false);

  useEffect(() => {
    if (hasMoved.current) heading.current?.focus();
  }, [phase]);

  function goToPhase(next: WritingStep) {
    hasMoved.current = true;
    setPhase(next);
  }

  return (
    <>
      <p>{writing.prompt}</p>
      <ol
        className={styles.writingSteps}
        aria-label="Pasos de escritura"
        role="list"
      >
        {writingSteps.map((name) => (
          <li key={name} aria-current={name === phase ? "step" : undefined}>
            {name}
          </li>
        ))}
      </ol>
      <div className={styles.writingPanel}>
        <h3 ref={heading} tabIndex={-1}>
          {phase === "Piensa"
            ? "Prepara tu idea"
            : phase === "Escribe"
              ? "Escribe tu idea"
              : "Relee y mejora"}
        </h3>
        {phase === "Piensa" && (
          <>
            <p>{writing.plan}</p>
            <div className={styles.actions}>
              <button
                type="button"
                className="button"
                onClick={() => goToPhase("Escribe")}
              >
                Empezar a escribir <ArrowRight aria-hidden="true" size={18} />
              </button>
              <a href="#texto-taller">Volver al texto</a>
            </div>
          </>
        )}
        {phase === "Escribe" && (
          <>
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
                placeholder={writing.starter}
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
              />
            </label>
            <p id="ayuda-borrador" className={styles.note}>
              Puedes escribir en tu cuaderno o aquí. El borrador se borra al
              salir, recargar o terminar.
            </p>
            <div className={styles.actions}>
              <button
                type="button"
                className="button"
                onClick={() => goToPhase("Revisa")}
              >
                Revisar mi texto <ArrowRight aria-hidden="true" size={18} />
              </button>
              <button
                type="button"
                className={styles.textLink}
                onClick={() => goToPhase("Piensa")}
              >
                Volver a pensar
              </button>
            </div>
          </>
        )}
        {phase === "Revisa" && (
          <>
            {draft.trim() ? (
              <>
                <blockquote className={styles.draftPreview}>{draft}</blockquote>
                <p className={styles.note}>
                  Si quieres conservarlo, copia tu borrador antes de terminar.
                </p>
              </>
            ) : (
              <p>Si escribiste en el cuaderno, léelo y revisa estas ideas.</p>
            )}
            <fieldset className={styles.review}>
              <legend>Reviso lo que escribí</legend>
              {writing.checklist.map((item) => (
                <label key={item}>
                  <input type="checkbox" />
                  {item}
                </label>
              ))}
            </fieldset>
            <details className={styles.example}>
              <summary>Ver un ejemplo</summary>
              <p>{writing.example}</p>
            </details>
            <div className={styles.actions}>
              {!assignmentId && (
                <button type="button" className="button" onClick={onFinish}>
                  Terminar práctica
                </button>
              )}
              <button
                type="button"
                className={styles.textLink}
                onClick={() => goToPhase("Escribe")}
              >
                Volver al borrador
              </button>
            </div>
            {assignmentId && <WorkshopFinish assignmentId={assignmentId} />}
          </>
        )}
      </div>
    </>
  );
}

function WorkshopFinish({ assignmentId }: { assignmentId: string }) {
  const [error, submit, pending] = useActionState(
    finishWorkshop.bind(null, assignmentId),
    "",
  );
  return (
    <form action={submit} className={styles.actions}>
      <button type="submit" className="button" disabled={pending}>
        {pending ? "Guardando…" : "Terminar práctica"}
      </button>
      {error && <p role="status">{error}</p>}
    </form>
  );
}
