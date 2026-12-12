"use client";
import { useState } from "react";
import { Check, WandSparkles } from "lucide-react";
import type { StoryArtVariant } from "@/lib/story-metadata";
import { StoryArt } from "./art";
import css from "./story-workbench.module.css";

type Piece = { label: string; phrase: string; art: StoryArtVariant };
const parts: { name: string; prompt: string; options: Piece[] }[] = [
  {
    name: "Personaje",
    prompt: "¿Quién protagoniza tu cuento?",
    options: [
      { label: "La tortuga", phrase: "Una tortuga curiosa", art: "lighthouse" },
      { label: "La semilla", phrase: "Una semilla viajera", art: "seed" },
      {
        label: "La luciérnaga",
        phrase: "Una luciérnaga pequeña",
        art: "night",
      },
    ],
  },
  {
    name: "Lugar",
    prompt: "¿Dónde empieza la aventura?",
    options: [
      { label: "El bosque", phrase: "llega al bosque", art: "night" },
      { label: "La playa", phrase: "llega a la playa", art: "sea" },
      { label: "El huerto", phrase: "llega al huerto", art: "seed" },
    ],
  },
  {
    name: "Aventura",
    prompt: "¿Qué le sucede allí?",
    options: [
      {
        label: "Seguir huellas",
        phrase: "y sigue unas huellas misteriosas.",
        art: "tracks",
      },
      {
        label: "Entregar una carta",
        phrase: "y busca a quién entregar una carta.",
        art: "mail",
      },
      {
        label: "Armar una cometa",
        phrase: "y ayuda a construir una cometa.",
        art: "kite",
      },
    ],
  },
];
export function StoryWorkbench({
  onUse,
  disabled,
}: {
  onUse: (idea: string) => void;
  disabled: boolean;
}) {
  const [step, setStep] = useState(0);
  const [choice, setChoice] = useState([0, 0, 0]);
  const stage = parts[step];
  const preview = parts
    .map((part, i) => part.options[choice[i]].phrase)
    .join(" ");
  return (
    <section className={css.workbench} aria-labelledby="mesa-cuentos">
      <div className={css.heading}>
        <WandSparkles aria-hidden="true" />
        <h2 id="mesa-cuentos">Mi mesa de cuentos</h2>
      </div>
      <div role="group" aria-label="Piezas de mi cuento" className={css.tabs}>
        {parts.map((part, i) => (
          <button
            type="button"
            key={part.name}
            disabled={disabled}
            aria-pressed={step === i}
            onClick={() => setStep(i)}
          >
            {part.name}
          </button>
        ))}
      </div>
      <p className={css.question}>{stage.prompt}</p>
      <div className={css.choices} role="group" aria-label={stage.prompt}>
        {stage.options.map((option, i) => (
          <button
            key={option.label}
            type="button"
            disabled={disabled}
            aria-pressed={choice[step] === i}
            onClick={() =>
              setChoice((previous) =>
                previous.map((value, index) => (index === step ? i : value)),
              )
            }
          >
            <span className={css.art} aria-hidden="true">
              <StoryArt variant={option.art} />
            </span>
            <span>{option.label}</span>
            {choice[step] === i && (
              <Check className={css.check} aria-hidden="true" />
            )}
          </button>
        ))}
      </div>
      <div className={css.preview}>
        <p aria-live="polite">{preview}</p>
        <button
          type="button"
          className="button"
          disabled={disabled}
          onClick={() => onUse(preview)}
        >
          Usar esta combinación
        </button>
      </div>
    </section>
  );
}
