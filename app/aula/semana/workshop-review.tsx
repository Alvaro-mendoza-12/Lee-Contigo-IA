"use client";

import { useActionState, useState } from "react";
import {
  workshopCriteria,
  workshopCriterionKeys,
  type WorkshopCriterion,
  type WorkshopLesson,
} from "@/lib/literacy-workshop";
import { observationLabels, type Support } from "@/lib/weekly-plan";
import { saveWorkshopReview } from "./actions";
import styles from "../learning.module.css";
import reportStyles from "./semana.module.css";

type Selection = Support | "";
type Edits = Partial<
  Record<WorkshopCriterion, { previous: Selection; value: Selection }>
>;

export function WorkshopReview({
  context,
  criteria,
  saved,
}: {
  context: { workspaceId: string; profileId: string; assignmentId: string };
  criteria: WorkshopLesson["criteria"];
  saved: Partial<Record<WorkshopCriterion, Support>>;
}) {
  const [edits, setEdits] = useState<Edits>({});
  const [conflictDismissed, setConflictDismissed] = useState(false);
  const [result, submit, pending] = useActionState(
    async (
      _previous: { message: string; conflict?: boolean },
      data: FormData,
    ) => {
      const outcome = await saveWorkshopReview(context, data);
      if (outcome.saved) setEdits({});
      setConflictDismissed(false);
      return outcome;
    },
    { message: "" },
  );
  const conflict = result.conflict && !conflictDismissed;

  function edit(skill: WorkshopCriterion, value: Selection) {
    setEdits((current) => {
      const next = { ...current };
      const previous = next[skill]?.previous ?? saved[skill] ?? "";
      if (previous === value) delete next[skill];
      else next[skill] = { previous, value };
      return next;
    });
  }

  return (
    <form action={submit} className={styles.form}>
      <fieldset
        className={reportStyles.reviewFields}
        disabled={pending || conflict}
      >
        <legend>Apoyo observado</legend>
        {workshopCriterionKeys.map((skill) => {
          const inputId = context.assignmentId + "-" + skill;
          const change = edits[skill];
          return (
            <div key={skill}>
              <label htmlFor={inputId}>{workshopCriteria[skill]}</label>
              <p id={inputId + "-criterio"}>{criteria[skill]}</p>
              <select
                id={inputId}
                name={skill}
                aria-describedby={inputId + "-criterio"}
                value={change?.value ?? saved[skill] ?? ""}
                onChange={(event) =>
                  edit(skill, event.target.value as Selection)
                }
              >
                <option value="">Sin observar</option>
                {Object.entries(observationLabels).map(([value, label]) => (
                  <option value={value} key={value}>
                    {label}
                  </option>
                ))}
              </select>
              {change && (
                <input
                  type="hidden"
                  name={"previous-" + skill}
                  value={change.previous}
                />
              )}
            </div>
          );
        })}
      </fieldset>
      <div className={reportStyles.reviewActions}>
        <button
          type="submit"
          className="button"
          disabled={pending || conflict || !Object.keys(edits).length}
        >
          {pending ? "Guardando…" : "Guardar observaciones"}
        </button>
        {conflict && (
          <button
            type="button"
            className="button button-outline"
            onClick={() => {
              setEdits({});
              setConflictDismissed(true);
            }}
          >
            Cargar lo guardado
          </button>
        )}
      </div>
      <p role="status">
        {conflictDismissed
          ? "Se cargaron las observaciones guardadas."
          : result.message}
      </p>
    </form>
  );
}
