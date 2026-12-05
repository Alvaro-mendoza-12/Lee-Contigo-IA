"use client";

import { useEffect, useRef, useState } from "react";
import { calibrationCases, calibrationMarks } from "@/lib/pilot-calibration";
import { pilotReading, pilotSkills } from "@/lib/pilot-reading";
import styles from "../pilot.module.css";

type Mark = keyof typeof calibrationMarks;
type Marks = Partial<Record<string, Mark>>;
type Round = "primero" | "entrega" | "segundo" | "resultados";
const markOptions = Object.entries(calibrationMarks) as [Mark, string][];

export function Calibration() {
  const [round, setRound] = useState<Round>("primero");
  const [index, setIndex] = useState(0);
  const [first, setFirst] = useState<Marks>({});
  const [second, setSecond] = useState<Marks>({});
  const focusNext = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const current = calibrationCases[index];
  const probe = pilotReading[current.stage][current.form];
  const task = probe.tasks[current.skill];
  const marks = round === "primero" ? first : second;
  const setMarks = round === "primero" ? setFirst : setSecond;
  const lastCase = index === calibrationCases.length - 1;

  useEffect(() => {
    if (focusNext.current) {
      heading.current?.focus();
      focusNext.current = false;
    }
  }, [round, index]);

  function move(nextRound: Round, nextIndex = 0) {
    focusNext.current = true;
    setRound(nextRound);
    setIndex(nextIndex);
  }

  if (round === "entrega") {
    return (
      <section className={styles.panel} aria-labelledby="turno-docente">
        <h2 id="turno-docente" ref={heading} tabIndex={-1}>
          Turno del segundo docente
        </h2>
        <p>
          Pásale el dispositivo. Las primeras marcas se mostrarán al terminar
          los dos turnos. Si recargas la página, el ensayo empieza de nuevo.
        </p>
        <button
          className="button"
          type="button"
          onClick={() => move("segundo")}
        >
          Empezar segunda revisión
        </button>
      </section>
    );
  }

  if (round === "resultados") {
    const agreements = calibrationCases.filter(
      ({ id }) => first[id] === second[id],
    ).length;
    return (
      <section className={styles.panel} aria-labelledby="resultados-pauta">
        <h2 id="resultados-pauta" ref={heading} tabIndex={-1}>
          Comparar las dos revisiones
        </h2>
        <p className={styles.compareStatus}>
          Coincidieron en {agreements} de {calibrationCases.length} casos.
        </p>
        <p>
          Abran un caso diferente o uno donde ambos se alejaron de la
          referencia. Señalen qué parte de la respuesta respalda su decisión y
          acuerden qué evidencia buscarán en clase.
        </p>
        <div className={styles.caseList}>
          {calibrationCases.map((example) => {
            const firstMark = first[example.id];
            const secondMark = second[example.id];
            const title = pilotReading[example.stage][example.form].title;
            const agreement =
              firstMark !== secondMark
                ? "Marcas distintas"
                : firstMark !== example.reference
                  ? "Coinciden y difieren de la referencia"
                  : "Coinciden con la referencia";
            return (
              <details className={styles.criterion} key={example.id}>
                <summary>
                  {pilotSkills[example.skill]} · {title}
                  <span>{agreement}</span>
                </summary>
                <ul className={styles.prompts}>
                  {example.transcript.map((part) => (
                    <li key={part}>{part}</li>
                  ))}
                </ul>
                <dl className={styles.caseMarks}>
                  <div>
                    <dt>Primer docente</dt>
                    <dd>{firstMark && calibrationMarks[firstMark]}</dd>
                  </div>
                  <div>
                    <dt>Segundo docente</dt>
                    <dd>{secondMark && calibrationMarks[secondMark]}</dd>
                  </div>
                  <div>
                    <dt>Referencia del ejemplo</dt>
                    <dd>{calibrationMarks[example.reference]}</dd>
                  </div>
                </dl>
                <p>{example.reasoning}</p>
              </details>
            );
          })}
        </div>
        <p className={styles.note}>
          La coincidencia describe este ensayo. La página conserva las marcas
          hasta que salgas, recargues o reinicies.
        </p>
        <button
          className="button button-outline"
          type="button"
          onClick={() => {
            setFirst({});
            setSecond({});
            move("primero");
          }}
        >
          Reiniciar ensayo
        </button>
      </section>
    );
  }

  return (
    <section className={styles.panel} aria-labelledby="caso-pauta">
      <p className={styles.folio} id="avance-pauta">
        {round === "primero" ? "Primer docente" : "Segundo docente"} · Caso{" "}
        {index + 1} de {calibrationCases.length}
      </p>
      <h2
        className={styles.caseHeading}
        id="caso-pauta"
        ref={heading}
        tabIndex={-1}
        aria-describedby="avance-pauta"
      >
        {pilotSkills[current.skill]} · {probe.title}
      </h2>
      <details className={styles.criterion} key={current.id}>
        <summary>Consultar el texto de la ficha</summary>
        {probe.passage.map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}
      </details>
      <p>
        <strong>Consigna</strong> {task.prompt}
      </p>
      <p>
        <strong>Qué observar</strong> {task.evidence}
      </p>
      <ul className={styles.prompts} aria-label="Lo que ocurrió">
        {current.transcript.map((part) => (
          <li key={part}>{part}</li>
        ))}
      </ul>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (!marks[current.id]) return;
          if (lastCase) {
            move(round === "primero" ? "entrega" : "resultados");
          } else {
            move(round, index + 1);
          }
        }}
      >
        <fieldset className={styles.markOptions}>
          <legend>¿Qué apoyo observaste?</legend>
          {markOptions.map(([value, label]) => (
            <label key={value}>
              <input
                type="radio"
                name="apoyo"
                value={value}
                checked={marks[current.id] === value}
                onChange={() =>
                  setMarks((previous) => ({ ...previous, [current.id]: value }))
                }
              />
              {label}
            </label>
          ))}
        </fieldset>
        <p className={styles.note}>
          Usa «Sin observar» si no hubo oportunidad de ver la respuesta.
        </p>
        <div className={styles.choices}>
          {index > 0 && (
            <button
              className="button button-outline"
              type="button"
              onClick={() => move(round, index - 1)}
            >
              Caso anterior
            </button>
          )}
          <button
            className="button"
            type="submit"
            disabled={!marks[current.id]}
          >
            {lastCase
              ? round === "primero"
                ? "Terminar primera revisión"
                : "Comparar revisiones"
              : "Siguiente caso"}
          </button>
        </div>
      </form>
    </section>
  );
}
