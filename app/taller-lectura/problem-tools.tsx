"use client";

import { useState } from "react";
import {
  workshopProblemCheck,
  type ProblemModel,
} from "@/lib/workshop-problems";
import styles from "./workshop.module.css";

export function ProblemBoard({ model }: { model: ProblemModel }) {
  switch (model.kind) {
    case "match":
      return <MatchBoard model={model} />;
    case "share":
      return <ShareBoard model={model} />;
    case "compare":
      return <CompareBoard model={model} />;
  }
}

function MatchBoard({
  model,
}: {
  model: Extract<ProblemModel, { kind: "match" }>;
}) {
  const [marked, setMarked] = useState<number[]>([]);
  const [message, setMessage] = useState("");
  return (
    <>
      <p>
        Marca una semilla por cada {model.container} que había al principio.
      </p>
      <div
        className={styles.counterGrid}
        role="group"
        aria-label="Semillas para marcar"
      >
        {Array.from({ length: model.total }, (_, index) => (
          <button
            className={styles.counter}
            key={index}
            type="button"
            aria-label={"Semilla " + (index + 1)}
            aria-pressed={marked.includes(index)}
            onClick={() => {
              setMarked((previous) =>
                previous.includes(index)
                  ? previous.filter((seed) => seed !== index)
                  : [...previous, index],
              );
              setMessage("");
            }}
          >
            {index + 1}
            <span aria-hidden="true">{marked.includes(index) ? "✓" : "•"}</span>
          </button>
        ))}
      </div>
      <p aria-live="polite">
        Semillas con {model.container} {marked.length} · Sin {model.container}{" "}
        {model.total - marked.length}
      </p>
      <button
        className="button button-outline"
        type="button"
        onClick={() =>
          setMessage(
            marked.length === model.available
              ? "Tu dibujo coincide con el texto. Cuenta las semillas que quedaron sin recipiente."
              : "Relee cuántos recipientes había antes de la ayuda. Ajusta tus marcas y vuelve a contar.",
          )
        }
      >
        Revisar las marcas
      </button>
      <p className={styles.modelFeedback} role="status">
        {message}
      </p>
    </>
  );
}

function ShareBoard({
  model,
}: {
  model: Extract<ProblemModel, { kind: "share" }>;
}) {
  const [allocations, setAllocations] = useState([0, 0, 0]);
  const [message, setMessage] = useState("");
  const remaining =
    model.total - allocations.reduce((sum, count) => sum + count, 0);

  function review() {
    if (allocations[0] !== model.reserved) {
      setMessage("Relee cuánto reservaron primero y ajusta el primer grupo.");
    } else if (remaining !== 0) {
      setMessage(
        "Aún quedan fichas. Completa el reparto entre los otros dos grupos.",
      );
    } else if (allocations[1] !== allocations[2]) {
      setMessage(
        "El texto pide repartir por igual. Cambia las cantidades hasta que ambas partes coincidan.",
      );
    } else {
      setMessage(
        "Tu reparto coincide con el texto. Mira cuánto recibió cada grupo.",
      );
    }
  }

  return (
    <>
      <p>
        Usa una ficha por cada unidad. Separa la reserva y reparte lo que quede
        entre los otros dos grupos.
      </p>
      <p aria-live="polite">
        Quedan <strong>{remaining}</strong> {model.unit} por repartir.
      </p>
      <div className={styles.modelGroups}>
        {model.destinations.map((label, index) => (
          <label className={styles.modelField} key={label}>
            {label}
            <select
              value={allocations[index]}
              onChange={({ target }) => {
                const count = Number(target.value);
                setAllocations((previous) =>
                  previous.map((value, group) =>
                    group === index ? count : value,
                  ),
                );
                setMessage("");
              }}
            >
              {Array.from({ length: model.total + 1 }, (_, count) => (
                <option
                  key={count}
                  value={count}
                  disabled={count > remaining + allocations[index]}
                >
                  {count} {count === 1 ? model.unit.slice(0, -1) : model.unit}
                </option>
              ))}
            </select>
            <span className={styles.tokenRow} aria-hidden="true">
              {Array.from({ length: allocations[index] }, (_, count) => (
                <span key={count} />
              ))}
            </span>
          </label>
        ))}
      </div>
      <button className="button button-outline" type="button" onClick={review}>
        Revisar el reparto
      </button>
      <p className={styles.modelFeedback} role="status">
        {message}
      </p>
    </>
  );
}

function CompareBoard({
  model,
}: {
  model: Extract<ProblemModel, { kind: "compare" }>;
}) {
  const [choices, setChoices] = useState(["", ""]);
  const [reviewed, setReviewed] = useState(false);
  const comparable = choices.every((choice) => choice === "current");
  const maximum = Math.max(
    ...model.measurements.map(({ current }) => current.value),
  );
  return (
    <>
      <p>{model.instruction}</p>
      <div className={styles.modelGroups}>
        {model.measurements.map(({ place, earlier, current }, index) => (
          <label className={styles.modelField} key={place}>
            {place}
            <select
              value={choices[index]}
              onChange={({ target }) => {
                const choice = target.value;
                setChoices((previous) =>
                  previous.map((value, placeIndex) =>
                    placeIndex === index ? choice : value,
                  ),
                );
                setReviewed(false);
              }}
            >
              <option value="">Elige una medida</option>
              <option value="earlier">
                {earlier.value} {model.unit} · {earlier.context}
              </option>
              <option value="current">
                {current.value} {model.unit} · {current.context}
              </option>
            </select>
          </label>
        ))}
      </div>
      <button
        type="button"
        className="button button-outline"
        disabled={choices.some((choice) => !choice)}
        onClick={() => setReviewed(true)}
      >
        Revisar las medidas
      </button>
      <p className={styles.modelFeedback} role="status">
        {reviewed &&
          (comparable
            ? "Las dos medidas son de la misma prueba. Compáralas para decidir."
            : "Alguna medida viene de una prueba anterior. Revisa cuándo y cómo se hicieron las dos nuevas.")}
      </p>
      {reviewed && comparable && (
        <div
          className={styles.modelGroups}
          role="group"
          aria-label="Medidas comparables"
        >
          {model.measurements.map(({ place, current }) => (
            <div key={place} className={styles.measurement}>
              <span>
                {place} · {current.value} {model.unit}
              </span>
              <meter
                aria-label={place + " en " + model.unit}
                min={0}
                max={maximum}
                value={current.value}
              />
            </div>
          ))}
        </div>
      )}
    </>
  );
}

export function ProblemCheck({ model }: { model: ProblemModel }) {
  const [draft, setDraft] = useState("");
  const [result, setResult] = useState<"retry" | "correct" | "model" | null>(
    null,
  );
  const check = workshopProblemCheck(model);

  return (
    <details className={styles.example}>
      <summary>Probar la comprobación</summary>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          const number = draft.trim();
          if (!number) return;
          setResult(
            /^\d+$/.test(number) && Number(number) === check.value
              ? "correct"
              : "retry",
          );
        }}
      >
        <p id="comprobacion-taller-pregunta">{check.prompt}</p>
        <label className={styles.modelField}>
          Resultado de la comprobación
          <input
            type="text"
            inputMode="numeric"
            aria-describedby="comprobacion-taller-pregunta"
            maxLength={4}
            value={draft}
            onChange={({ target }) => {
              setDraft(target.value);
              setResult(null);
            }}
          />
        </label>
        <button
          type="submit"
          className="button button-outline"
          disabled={!draft.trim()}
        >
          Revisar la comprobación
        </button>
      </form>
      <p className={styles.modelFeedback} role="status">
        {result === "retry" &&
          "Vuelve a juntar las partes en el orden de la consigna."}
        {result === "correct" &&
          `Tu comprobación coincide. ${check.expression}.`}
        {result === "model" && check.expression}
      </p>
      {result === "retry" && (
        <button
          type="button"
          className={styles.textLink}
          onClick={() => setResult("model")}
        >
          Ver cómo se comprueba
        </button>
      )}
    </details>
  );
}
