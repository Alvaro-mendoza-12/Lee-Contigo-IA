"use client";

import { useActionState } from "react";
import type { Stage } from "@/lib/learning";
import { assignToGroup } from "./actions";
import styles from "../learning.module.css";

export function GroupAssignmentForm({
  workspaceId,
  groupId,
  stage,
  kind,
  choice,
  remaining,
}: {
  workspaceId: string;
  groupId: string;
  stage: Stage;
  kind: "reading" | "workshop";
  choice: string;
  remaining: number;
}) {
  const [message, action, pending] = useActionState(assignToGroup, "");
  return (
    <form action={action} className={styles.form}>
      <input type="hidden" name="workspaceId" value={workspaceId} />
      <input type="hidden" name="groupId" value={groupId} />
      <input type="hidden" name="stage" value={stage} />
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="choice" value={choice} />
      {remaining > 0 ? (
        <>
          <p>
            {remaining === 1
              ? "1 lector de esta etapa recibirá el ejercicio."
              : `${remaining} lectores de esta etapa recibirán el ejercicio.`}
          </p>
          <label>
            <span>
              <input type="checkbox" name="reviewed" required /> Revisé el
              ejercicio para este grupo.
            </span>
          </label>
          <button type="submit" className="button" disabled={pending}>
            {pending ? "Asignando…" : "Asignar al grupo"}
          </button>
        </>
      ) : (
        <p>Todos los lectores de esta etapa ya tienen el ejercicio.</p>
      )}
      <span role="status">{message}</span>
    </form>
  );
}
