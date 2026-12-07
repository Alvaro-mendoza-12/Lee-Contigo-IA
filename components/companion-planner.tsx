"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, HeartHandshake } from "lucide-react";
import { levels, type Level } from "@/lib/story-metadata";
import {
  conversationMoments,
  readingGoals,
  type ReadingGoal,
  type ConversationMoment,
} from "@/lib/reading";
import { storyActivityHref } from "@/lib/reading-activity";
import {
  cuentosBloqueados,
  EVENTO_XP,
  lecturasTerminadas,
  modoDemo,
  nivelActual,
  NIVEL_RETO,
  NIVELES,
} from "@/lib/progreso";
import { readReadingPlaces, readingPlaceEvent } from "@/lib/reading-place";
import {
  latestCataloguePlace,
  type CatalogueStory,
} from "@/lib/story-catalogue";
import styles from "@/app/acompanar/guide.module.css";

type Recommendation = {
  title: string;
  id: string;
  level: Level;
  resume: boolean;
};

function browserPlan(stories: CatalogueStory[]) {
  const level = nivelActual().numero;
  const demo = modoDemo();
  const locked = demo ? {} : cuentosBloqueados(level);
  const challenge = demo || level >= NIVEL_RETO;
  const place = latestCataloguePlace(
    stories,
    readReadingPlaces(),
    locked,
    challenge,
  );
  const book =
    place ??
    lecturasTerminadas().findLast(
      (entry) =>
        !locked[entry.id] &&
        (entry.level === "paso" || challenge) &&
        stories.some((story) => story.id === entry.id),
    );
  const story = book && stories.find((entry) => entry.id === book.id);
  const recommendation: Recommendation | null =
    book && story
      ? {
          title: story.title,
          id: story.id,
          level: book.level,
          resume: Boolean(place),
        }
      : null;
  return { locked, challenge, recommendation };
}

export function CompanionPlanner({
  stories,
  space,
  reader,
  initialStory,
  initialLevel,
  initialGoal,
  initialMoment = "antes",
}: {
  stories: CatalogueStory[];
  space?: string;
  reader?: string;
  initialStory?: string;
  initialLevel: Level;
  initialGoal: ReadingGoal;
  initialMoment?: ConversationMoment;
}) {
  const [activity, setActivity] = useState<ReturnType<typeof browserPlan>>(
    () => ({
      locked: cuentosBloqueados(1),
      challenge: false,
      recommendation: null,
    }),
  );
  useEffect(() => {
    const update = () => setActivity(browserPlan(stories));
    update();
    window.addEventListener("storage", update);
    window.addEventListener(EVENTO_XP, update);
    window.addEventListener(readingPlaceEvent, update);
    return () => {
      window.removeEventListener("storage", update);
      window.removeEventListener(EVENTO_XP, update);
      window.removeEventListener(readingPlaceEvent, update);
    };
  }, [stories]);
  const { recommendation } = activity;
  const available = stories.filter((story) => !activity.locked[story.id]);
  const [storyId, setStoryId] = useState(initialStory ?? stories[0].id);
  const selectedStory =
    available.find((story) => story.id === storyId) ?? available[0];
  const [chosenLevel, setLevel] = useState(initialLevel);
  const level = activity.challenge ? chosenLevel : "paso";
  const [goal, setGoal] = useState(initialGoal);
  const [step, setStep] = useState(conversationMoments.indexOf(initialMoment));
  const steps = ["Antes de leer", "Durante la lectura", "Al terminar"];
  const prompts = [
    readingGoals[goal].prompts[0],
    readingGoals[goal].prompts[2],
    readingGoals[goal].prompts[3],
  ];
  return (
    <section className="companion-planner" aria-labelledby="plan-title">
      <div className="planner-heading">
        <HeartHandshake size={29} aria-hidden="true" />
        <div>
          <span className="small-label">Actividad compartida</span>
          <h2 id="plan-title">Preparen su momento juntos</h2>
          <p>
            Elijan una historia y qué quieren practicar. Pueden ensayar las
            preguntas antes de abrir el cuento juntos.
          </p>
        </div>
      </div>
      {recommendation && (
        <section
          className={styles.activity}
          aria-labelledby="companion-activity"
        >
          <h3 id="companion-activity">Una actividad para esta lectura</h3>
          <p>
            <strong>{recommendation.title}</strong>
            {recommendation.resume
              ? " tiene un marcador. Antes de seguir, pregunten «¿qué recuerdas de lo que ya leímos?». Después, busquen juntos una frase que les dé una pista."
              : " figura como terminado. Inviten a elegir un momento del cuento y a explicar qué cambió entre el comienzo y el final. Pueden volver al texto o dibujar la escena."}
          </p>
          <Link
            className="inline-link"
            href={storyActivityHref(
              "leer",
              recommendation.id,
              recommendation.level,
              {
                kind: "companion",
                goal: recommendation.resume ? "evidencia" : "explicar",
                space,
                reader,
              },
            )}
          >
            {recommendation.resume
              ? "Retomar el cuento juntos"
              : "Volver al cuento juntos"}
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
          <small>
            Este marcador pertenece a las lecturas de esta cuenta en el
            dispositivo. El seguimiento de cada perfil aparece en Mis lectores.
          </small>
        </section>
      )}
      <div className="planner-layout">
        <div className="planner-choices">
          <label htmlFor="plan-story">¿Qué historia van a leer?</label>
          <select
            id="plan-story"
            value={selectedStory.id}
            onChange={(e) => setStoryId(e.target.value)}
          >
            {available.map((story) => (
              <option key={story.id} value={story.id}>
                {story.title}
              </option>
            ))}
          </select>
          <fieldset className="planner-fieldset">
            <legend>Nivel de práctica</legend>
            <div className="planner-levels">
              {(["paso", "reto"] as const).map((id) => (
                <label key={id}>
                  <input
                    type="radio"
                    name="plan-level"
                    value={id}
                    checked={level === id}
                    disabled={id === "reto" && !activity.challenge}
                    aria-describedby={
                      id === "reto" && !activity.challenge
                        ? "plan-challenge"
                        : undefined
                    }
                    onChange={() => setLevel(id)}
                  />
                  {levels[id].label}
                </label>
              ))}
            </div>
            {!activity.challenge && (
              <small id="plan-challenge">
                Un nuevo reto se abre al alcanzar el nivel{" "}
                {NIVELES[NIVEL_RETO - 1].titulo}.
              </small>
            )}
          </fieldset>
          <fieldset className="planner-fieldset">
            <legend>¿Qué quieren practicar?</legend>
            <div className="planner-goals">
              {(
                Object.entries(readingGoals) as [
                  ReadingGoal,
                  (typeof readingGoals)[ReadingGoal],
                ][]
              ).map(([id, item]) => (
                <label key={id} className={goal === id ? "selected" : ""}>
                  <input
                    type="radio"
                    name="plan-goal"
                    value={id}
                    checked={goal === id}
                    onChange={() => {
                      setGoal(id);
                      setStep(0);
                    }}
                  />
                  <span>
                    <strong>{item.title}</strong>
                    <small>{item.description}</small>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        </div>
        <div className="planner-preview">
          <span className="small-label">Guía de conversación</span>
          <div
            className="planner-stages"
            role="group"
            aria-label="Momentos de la lectura"
          >
            {steps.map((label, index) => (
              <button
                type="button"
                key={label}
                aria-pressed={step === index}
                onClick={() => setStep(index)}
              >
                {index + 1}. {label}
              </button>
            ))}
          </div>
          <div className="planner-conversation" aria-live="polite">
            <span>{steps[step]}</span>
            <h3>{prompts[step]}</h3>
            <p>
              Escuchen la explicación y conversen. No hace falta acertar a la
              primera.
            </p>
          </div>
          <p className="planner-summary">
            <Check size={17} aria-hidden="true" />
            {levels[level].label} · {readingGoals[goal].title}
          </p>
          <Link
            className="button full-width"
            href={storyActivityHref("leer", selectedStory.id, level, {
              kind: "companion",
              goal,
              space,
              reader,
              moment: step ? conversationMoments[step] : undefined,
            })}
          >
            Empezar lectura acompañada{" "}
            <ArrowRight size={18} aria-hidden="true" />
          </Link>
          <small>
            Las preguntas de conversación están preparadas. Las pistas con IA se
            encuentran en la práctica.
          </small>
        </div>
      </div>
    </section>
  );
}
