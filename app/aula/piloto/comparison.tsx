"use client";

import { useState } from "react";
import { pilotSkills, type PilotSkill } from "@/lib/pilot-reading";
import { observationLabels, type Support } from "@/lib/weekly-plan";
import styles from "./pilot.module.css";

type Mark = Support | "";
type Marks = Partial<Record<PilotSkill, Mark>>;
const supports = ["en_proceso", "juntos", "independiente"] as const;

export function PilotComparison({
  first,
  second,
}: {
  first: string;
  second: string;
}) {
  const [before, setBefore] = useState<Marks>({});
  const [after, setAfter] = useState<Marks>({});
  const skills = Object.keys(pilotSkills) as PilotSkill[];
  const compared = skills.filter((skill) => before[skill] && after[skill]);
  const difference = (skill: PilotSkill) => {
    const initial = before[skill];
    const later = after[skill];
    if (!initial || !later) return "Pendiente de observar";
    const change = supports.indexOf(later) - supports.indexOf(initial);
    return change > 0
      ? "Necesitó menos apoyo"
      : change < 0
        ? "Necesitó más apoyo"
        : "Mismo nivel de apoyo";
  };
  return (
    <section className={styles.panel} aria-labelledby="comparar-evidencia">
      <h2 id="comparar-evidencia">Ensayar la comparación</h2>
      <p>
        Usa resultados ficticios. La comparación se borra al salir o recargar.
      </p>
      <p>
        <strong>Primera observación:</strong> {first} ·{" "}
        <strong>Segunda observación:</strong> {second}
      </p>
      <div className={styles.comparison}>
        {skills.map((skill) => (
          <fieldset className={styles.criterion} key={skill}>
            <legend>{pilotSkills[skill]}</legend>
            <label>
              Primera observación
              <select
                value={before[skill] ?? ""}
                onChange={({ target }) =>
                  setBefore({ ...before, [skill]: target.value as Mark })
                }
              >
                <option value="">Sin observar</option>
                {supports.map((support) => (
                  <option key={support} value={support}>
                    {observationLabels[support]}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Segunda observación
              <select
                value={after[skill] ?? ""}
                onChange={({ target }) =>
                  setAfter({ ...after, [skill]: target.value as Mark })
                }
              >
                <option value="">Sin observar</option>
                {supports.map((support) => (
                  <option key={support} value={support}>
                    {observationLabels[support]}
                  </option>
                ))}
              </select>
            </label>
            <p role="status">{difference(skill)}</p>
          </fieldset>
        ))}
      </div>
      <p className={styles.compareStatus}>
        {compared.length === 1
          ? "1 habilidad observada en ambas fichas."
          : `${compared.length} habilidades observadas en ambas fichas.`}
      </p>
      <button
        type="button"
        className="button button-outline"
        disabled={
          Object.values(before).every((value) => !value) &&
          Object.values(after).every((value) => !value)
        }
        onClick={() => {
          setBefore({});
          setAfter({});
        }}
      >
        Borrar el ensayo
      </button>
    </section>
  );
}

export function PrintPilotSheet() {
  return (
    <button type="button" className="button" onClick={() => window.print()}>
      Imprimir ficha
    </button>
  );
}
