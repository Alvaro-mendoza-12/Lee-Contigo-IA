"use client";

import { useActionState } from "react";
import type { Stage } from "@/lib/learning";
import { assignToGroup } from "./actions";
import styles from "../learning.module.css";
import groupStyles from "./grupo.module.css";

export function GroupAssignmentForm({
  workspaceId,
  groupId,
  stage,
  kind,
  choice,
  remaining,
  recipients,
  completeMessage,
}: {
  workspaceId: string;
  groupId: string;
  stage: Stage;
  kind: "reading" | "workshop";
  choice: string;
  remaining: number;
  recipients?: { id: string; alias: string; description: string }[];
  completeMessage?: string;
}) {
  const [message, action, pending] = useActionState(assignToGroup, "");
  return (
    <form action={action} className={styles.form}>
      <input type="hidden" name="workspaceId" value={workspaceId} />
      <input type="hidden" name="groupId" value={groupId} />
      <input type="hidden" name="stage" value={stage} />
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="choice" value={choice} />
      <input
        type="hidden"
        name="audience"
        value={recipients ? "selected" : "group"}
      />
      {remaining > 0 ? (
        <>
          {recipients ? (
            <fieldset className={groupStyles.recipients}>
              <legend>
                {kind === "workshop"
                  ? "¿Quiénes recibirán este texto?"
                  : "¿Quiénes recibirán esta lectura?"}
              </legend>
              {recipients.map(({ id, alias, description }) => (
                <label key={id} className={styles.choice}>
                  <input type="checkbox" name="readerIds" value={id} />
                  <span>
                    {alias}
                    <small className={groupStyles.outcome}>{description}</small>
                  </span>
                </label>
              ))}
            </fieldset>
          ) : (
            <p>
              {remaining === 1
                ? "1 lector de esta etapa recibirá el ejercicio."
                : `${remaining} lectores de esta etapa recibirán el ejercicio.`}
            </p>
          )}
          <label>
            <span>
              <input type="checkbox" name="reviewed" required /> Revisé el
              ejercicio para este grupo.
            </span>
          </label>
          <button type="submit" className="button" disabled={pending}>
            {pending
              ? "Asignando…"
              : recipients
                ? "Asignar a la selección"
                : "Asignar al grupo"}
          </button>
        </>
      ) : (
        <p>
          {completeMessage ??
            (recipients
              ? "Los lectores de esta selección ya tienen el ejercicio."
              : "Todos los lectores de esta etapa ya tienen el ejercicio.")}
        </p>
      )}
      <span role="status">{message}</span>
    </form>
  );
}
