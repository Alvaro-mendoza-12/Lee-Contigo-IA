"use client";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ArrowLeft,
  BookOpen,
  Check,
  Lightbulb,
  Sparkles,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  Sprout,
  Flag,
  X,
  LoaderCircle,
} from "lucide-react";
import type { Story, Level, StoryId } from "@/lib/stories";
import { readingGoals } from "@/lib/reading";
import {
  activityReturn,
  storyActivityHref,
  type ReadingActivity,
} from "@/lib/reading-activity";
import { Journey } from "./journey";
import { ReadFeedback } from "./answer-audio";
import { reproducir, reproducirRespuesta } from "@/lib/sonidos";
import { sumarXP } from "@/lib/progreso";
import {
  cataloguePracticeId,
  readPracticeProgress,
  subscribeToPracticeProgress,
  writePracticeProgress,
} from "@/lib/practice-progress";
import { BarraXP } from "./barra-xp";
import { EscucharParrafo } from "./escuchar-parrafo";
import { EstallidoEstrellas, lanzarXP } from "./efecto-respuesta";
import { ReadingReflection } from "./reading-reflection";
import { LumaCompanion } from "./luma-companion";
type Hint = {
  hint: string;
  action?: string;
  reflection?: string;
  quote: string;
  source: "ai" | "prepared";
  reason?: string;
  support?: "explore" | "retry";
};
export function Practice({
  story,
  level,
  activity,
  scope,
}: {
  story: Story;
  level: Level;
  activity?: ReadingActivity;
  scope: string;
}) {
  const version = story.versions[level];
  const reread =
    storyActivityHref("leer", story.id, level, activity) + "&desde=practica";
  const finish = activityReturn(activity, story.id, level, true);
  const practiceId = cataloguePracticeId(story.id, level);
  const total = version.questions.length;
  const saved = useSyncExternalStore(
    subscribeToPracticeProgress,
    () => readPracticeProgress(scope, practiceId),
    () => 0,
  );
  const [activeStep, setActiveStep] = useState<number>();
  const [saveFailed, setSaveFailed] = useState(false);
  const step = activeStep ?? Math.min(saved, total);
  const complete = step === total;
  const [selected, setSelected] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<
    "correct" | "retry" | "revealed" | null
  >(null);
  const [incorrectAttempts, setIncorrectAttempts] = useState(0);
  const [hints, setHints] = useState<Hint | null>(null),
    [hintCount, setHintCount] = useState(0);
  const [loading, setLoading] = useState(false),
    [showStory, setShowStory] = useState(false);
  const [reported, setReported] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [needsSupport, setNeedsSupport] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const hintPanel = useRef<HTMLElement>(null);
  const abort = useRef<AbortController | null>(null);
  const hintRequest = useRef(0);
  const question = version.questions[step];
  const progressNotice = saveFailed && (
    <p role="status" className="small muted">
      Tu navegador no pudo guardar este paso. Puedes seguir aquí.
    </p>
  );
  useEffect(
    () => () => {
      hintRequest.current++;
      abort.current?.abort();
    },
    [],
  );
  function resetQuestion() {
    setSelected(null);
    setFeedback(null);
    setIncorrectAttempts(0);
    setHints(null);
    setHintCount(0);
    setLoading(false);
    setShowStory(false);
    setReported(false);
    setReportOpen(false);
    setNeedsSupport(false);
  }
  function moveTo(nextStep: number) {
    hintRequest.current++;
    abort.current?.abort();
    resetQuestion();
    setActiveStep(nextStep);
    setSaveFailed(!writePracticeProgress(scope, practiceId, nextStep));
    requestAnimationFrame(() => heading.current?.focus());
  }
  function next() {
    if (step + 1 === total) sumarXP("preguntas-completas", story.id, level);
    moveTo(step + 1);
  }
  async function askHint() {
    if (loading || hintCount >= 2) return;
    setActiveStep(step);
    reproducir("pista");
    const requestId = ++hintRequest.current;
    setLoading(true);
    setReported(false);
    const tier = Math.min(hintCount, 1);
    abort.current?.abort();
    const controller = new AbortController();
    abort.current = controller;
    const timer = setTimeout(() => controller.abort(), 14000);
    try {
      const response = await fetch("/api/tutor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          storyId: story.id,
          level,
          questionId: question.id,
          tier,
          support: needsSupport ? "retry" : "explore",
        }),
        signal: controller.signal,
      });
      if (!response.ok && response.status !== 429)
        throw new Error("Pista no disponible");
      const result = (await response.json()) as Hint;
      if (!result.hint) throw new Error("Pista no disponible");
      if (requestId === hintRequest.current) setHints(result);
    } catch {
      if (requestId === hintRequest.current)
        setHints({
          hint: question.hints[tier],
          quote: version.paragraphs[question.paragraph],
          source: "prepared",
          reason: "unavailable",
          support: needsSupport ? "retry" : "explore",
        });
    } finally {
      clearTimeout(timer);
      if (requestId === hintRequest.current) {
        setLoading(false);
        setHintCount((n) => n + 1);
      }
    }
  }
  if (complete)
    return (
      <div className="container practice-page">
        <Journey current={3} />
        <section className="completion">
          <LumaCompanion context="complete" reaction="celebrar" />
          <div className="completion-art" aria-hidden="true">
            <Sprout size={58} strokeWidth={1.4} />
            <span>✦</span>
            <span>✧</span>
          </div>
          <h1 ref={heading} tabIndex={-1}>
            ¡Mira todo lo que exploraste!
          </h1>
          {progressNotice}
          <p>
            Leíste <strong>{story.title}</strong>.
          </p>
          <div className="skills-earned">
            {version.questions.map((q) => (
              <span key={q.id}>
                <Sprout size={16} aria-hidden="true" />
                {q.skill}
              </span>
            ))}
          </div>
          <div className="completion-note">
            <HeartMessage />
          </div>
          <ReadingReflection level={level} />
          {activity?.kind === "companion" && (
            <p>
              <strong>{readingGoals[activity.goal].title}</strong>
              <br />
              {readingGoals[activity.goal].prompts[3]}
            </p>
          )}
          <Link className="button" href={finish?.href ?? "/biblioteca"}>
            {finish?.label ?? "Elegir otra historia"} <ArrowRight size={18} />
          </Link>
          <Link className="text-button" href={reread}>
            <BookOpen size={16} aria-hidden="true" /> Volver al cuento
          </Link>
          <button
            className="text-button"
            type="button"
            onClick={() => moveTo(0)}
          >
            <RotateCcw size={16} /> Volver a explorar esta historia
          </button>
          <p className="small muted">
            Este recorrido es una práctica, no una evaluación escolar.
          </p>
        </section>
      </div>
    );
  return (
    <div className="container practice-page">
      <Journey current={3} />
      <div className="practice-top">
        <Link className="back-link" href={reread}>
          <ArrowLeft size={16} />
          Volver a leer
        </Link>
        <BarraXP variante="compacta" />
      </div>
      <div className="practice-layout">
        <section className="question-card">
          <LumaCompanion
            context="practice"
            reaction={
              feedback === "correct"
                ? "celebrar"
                : feedback === "retry" || hints
                  ? "pensar"
                  : undefined
            }
            cue={step + incorrectAttempts}
          />
          {progressNotice}
          <div className="question-progress">
            <span className="small-label">
              PREGUNTA {step + 1} DE {total}
            </span>
          </div>
          <div
            className="question-track"
            role="progressbar"
            aria-label="Preguntas exploradas"
            aria-valuemin={0}
            aria-valuemax={total}
            aria-valuenow={step}
          >
            {version.questions.map((q, i) => (
              <span className={i <= step ? "filled" : ""} key={q.id} />
            ))}
          </div>
          <h1 ref={heading} tabIndex={-1}>
            {question.prompt}
          </h1>
          <p className="question-instruction">Elige una respuesta.</p>
          <fieldset className="answers">
            <legend className="sr-only">Opciones de respuesta</legend>
            {question.options.map((option, i) => (
              <label
                key={i}
                className={
                  "answer " +
                  (selected === i ? "selected " : "") +
                  (feedback === "correct" && i === selected ? "correct" : "") +
                  (feedback === "retry" && i === selected ? " incorrect" : "") +
                  (feedback === "revealed" && i === question.correct
                    ? " revealed-answer"
                    : "")
                }
              >
                <input
                  type="radio"
                  name={"respuesta-" + question.id}
                  value={i}
                  checked={selected === i}
                  disabled={feedback === "correct" || feedback === "revealed"}
                  onChange={() => {
                    setActiveStep(step);
                    setSelected(i);
                    setFeedback(null);
                  }}
                />
                <span className="answer-letter" aria-hidden="true">
                  {(feedback === "correct" && i === selected) ||
                  (feedback === "revealed" && i === question.correct) ? (
                    <Check size={18} />
                  ) : feedback === "retry" && i === selected ? (
                    <Lightbulb size={18} aria-hidden="true" />
                  ) : (
                    String.fromCharCode(65 + i)
                  )}
                </span>
                <span>{option}</span>
                {feedback === "correct" && i === selected ? (
                  <EstallidoEstrellas />
                ) : null}
                <span className="answer-radio" aria-hidden="true">
                  {selected === i ? <span /> : null}
                </span>
              </label>
            ))}
          </fieldset>
          {feedback ? (
            <div
              className={
                "answer-feedback " +
                feedback +
                (feedback === "retry" ? " feedback-incorrect" : "")
              }
              role="status"
            >
              <strong>
                {feedback === "correct"
                  ? "¡Encontraste una buena pista en el texto!"
                  : feedback === "revealed"
                    ? "Esta es la respuesta. Mira lo que dice el cuento:"
                    : "¡Casi! Mira la pista."}
              </strong>
              <p>
                {feedback === "correct"
                  ? question.explanation
                  : feedback === "revealed"
                    ? question.explanation
                    : question.hints[
                        Math.min(Math.max(incorrectAttempts - 1, 0), 1)
                      ]}
              </p>
              {feedback === "retry" ? (
                <>
                  <ReadFeedback
                    text={`¡Casi! Mira la pista. ${question.hints[Math.min(Math.max(incorrectAttempts - 1, 0), 1)]}`}
                  />
                  <EscucharParrafo
                    etiqueta="Escuchar esta parte del cuento"
                    texto={version.paragraphs[question.paragraph]}
                    paragraph={question.paragraph}
                    level={level}
                    storyId={story.id as StoryId}
                  />
                </>
              ) : null}
              {feedback === "correct" || feedback === "revealed" ? (
                <blockquote
                  className={
                    "answer-evidence" +
                    (feedback === "revealed"
                      ? " answer-evidence--resaltada"
                      : "")
                  }
                >
                  {version.paragraphs[question.paragraph]}
                </blockquote>
              ) : null}
              {feedback === "revealed" && level === "reto" ? (
                <Link
                  className="text-button answer-level-link"
                  href={
                    storyActivityHref("leer", story.id, "paso", activity) +
                    "&desde=practica"
                  }
                >
                  ¿Te ayudaría leerlo con frases más cortas? Prueba Paso a paso
                </Link>
              ) : null}
            </div>
          ) : null}
          <div className="question-actions">
            {feedback === "correct" || feedback === "revealed" ? (
              <button className="button" onClick={next}>
                {step + 1 === total
                  ? "Ver mis descubrimientos"
                  : "Siguiente pregunta"}
                <ArrowRight size={18} />
              </button>
            ) : (
              <button
                className="button"
                disabled={selected === null || feedback === "retry"}
                onClick={() => {
                  // Tras agotar las dos pistas, el siguiente error muestra la
                  // respuesta con su explicación. Esa pregunta no da XP.
                  const revelar =
                    selected !== question.correct &&
                    Math.max(hintCount, incorrectAttempts) >= 2;
                  if (revelar) reproducir("pista");
                  else reproducirRespuesta(selected === question.correct);
                  if (selected === question.correct) {
                    const { ganada } = sumarXP(
                      hintCount === 0 && incorrectAttempts === 0
                        ? "pregunta-primer-intento"
                        : "pregunta-con-pista",
                      story.id,
                      level,
                      question.id,
                    );
                    if (ganada)
                      lanzarXP(
                        ganada,
                        document.querySelector(".answer.selected"),
                      );
                    setFeedback("correct");
                    return;
                  }
                  if (revelar) {
                    setFeedback("revealed");
                    return;
                  }
                  const attempts = incorrectAttempts + 1;
                  setIncorrectAttempts(attempts);
                  setNeedsSupport(true);
                  setFeedback("retry");
                }}
              >
                Comprobar respuesta <ArrowRight size={18} />
              </button>
            )}
          </div>
          <button
            className="text-button story-toggle"
            aria-expanded={showStory}
            aria-controls="relato-de-apoyo"
            onClick={() => setShowStory((s) => !s)}
          >
            <BookOpen size={18} />
            {showStory ? "Cerrar el relato" : "Volver al relato sin salir"}
            {showStory ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </button>
          {showStory ? (
            <div id="relato-de-apoyo" className="inline-story">
              <h2>{story.title}</h2>
              {version.paragraphs.map((p, i) => (
                <p key={i}>{p}</p>
              ))}
            </div>
          ) : null}
        </section>
        <aside
          className="hint-card"
          id="tutor-pistas"
          ref={hintPanel}
          tabIndex={-1}
          aria-label="Ayuda para comprender el relato"
        >
          <div className="hint-top">
            <span className="hint-icon">
              <Lightbulb size={25} />
            </span>
          </div>
          <h2>¿Una pista?</h2>
          <button
            className="button button-outline full-width"
            onClick={askHint}
            disabled={hintCount >= 2 || feedback === "revealed"}
            aria-disabled={loading}
            aria-busy={loading}
          >
            {loading ? (
              <LoaderCircle size={18} className="spin" />
            ) : (
              <Sparkles size={18} />
            )}{" "}
            {loading
              ? "Buscando una pista…"
              : hintCount >= 2
                ? "Ya tienes las dos pistas"
                : hintCount
                  ? "Dame otra pista"
                  : "Dame una pista"}
          </button>
          <div className="hint-result" aria-live="polite">
            {hints ? (
              <>
                <span className="hint-source">
                  <Sparkles size={13} aria-hidden="true" />
                  {hints.source === "ai" ? "Pista con IA" : "Pista preparada"}
                </span>
                {hints.action && hints.reflection ? (
                  <div className="hint-scaffold">
                    <p>
                      <strong>Prueba esto:</strong> {hints.action}
                    </p>
                    <p>
                      <strong>Piensa:</strong> {hints.reflection}
                    </p>
                  </div>
                ) : (
                  <p>{hints.hint}</p>
                )}
                <details>
                  <summary>Ver el texto</summary>
                  <blockquote>{hints.quote}</blockquote>
                </details>
                <details className="hint-information">
                  <summary>Sobre esta pista</summary>
                  {hints.source === "prepared" ? (
                    <p className="hint-footnote">
                      Usamos una pista preparada para que puedas seguir leyendo.
                    </p>
                  ) : (
                    <p className="hint-footnote">
                      La IA puede equivocarse. Comprueba la pista con el relato.
                    </p>
                  )}
                  <button
                    className="text-button report-button"
                    onClick={() => setReportOpen(true)}
                  >
                    <Flag size={13} />
                    Esta pista necesita revisión
                  </button>
                </details>
              </>
            ) : null}
          </div>
          {reportOpen ? (
            <div className="report-box" role="status">
              <button
                className="report-close"
                onClick={() => setReportOpen(false)}
                aria-label="Cerrar aviso"
              >
                <X size={15} />
              </button>
              <strong>
                {reported
                  ? "Pista descartada en esta sesión"
                  : "¿La pista no te ayudó?"}
              </strong>
              <p>
                Coméntalo con una persona adulta. Puedes descartarla y usar la
                pista preparada.
              </p>
              <button
                className="text-button"
                onClick={() => {
                  setHints({
                    hint: question.hints[0],
                    quote: version.paragraphs[question.paragraph],
                    source: "prepared",
                  });
                  setReported(true);
                }}
              >
                Usar la pista preparada
              </button>
              <small>Este prototipo no envía ni guarda reportes.</small>
            </div>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
function HeartMessage() {
  return (
    <>
      <Sprout size={23} />
      <p>
        Lo importante no es acertar a la primera.
        <br />
        <strong>Es animarte a seguir descubriendo.</strong>
      </p>
    </>
  );
}
