"use client";

import { useActionState, type ReactNode } from "react";
import { assignWorkshopPractice, saveWeek } from "./actions";
import type { Stage, WorkshopVariant } from "@/lib/learning";
import styles from "../learning.module.css";

export function WorkshopAssignmentForm({
  workspaceId,
  profileId,
  level,
  titles,
  initialVariant,
  group,
}: {
  workspaceId: string;
  profileId: string;
  level: Stage;
  titles: Record<WorkshopVariant, string>;
  initialVariant: WorkshopVariant;
  group?: { id: string; name: string } | null;
}) {
  const [message, submit, pending] = useActionState(assignWorkshopPractice, "");
  return (
    <form action={submit} className={styles.form}>
      <input type="hidden" name="workspaceId" value={workspaceId} />
      <input type="hidden" name="profileId" value={profileId} />
      <input type="hidden" name="stage" value={level} />
      {group && <input type="hidden" name="groupId" value={group.id} />}
      <label>
        Texto de la práctica
        <select name="variant" defaultValue={initialVariant} required>
          <option value="primera">{titles.primera}</option>
          <option value="nuevo">{titles.nuevo}</option>
        </select>
      </label>
      {group ? (
        <label>
          Asignar a
          <select name="target" required>
            <option value="profile">Solo este lector</option>
            <option value="group">Grupo {group.name}</option>
          </select>
        </label>
      ) : (
        <input type="hidden" name="target" value="profile" />
      )}
      <button type="submit" className="button" disabled={pending}>
        {pending ? "Asignando…" : "Asignar práctica"}
      </button>
      <p role="status">{message}</p>
    </form>
  );
}

export function WeeklyForm({
  workspaceId,
  profileId,
  weekId,
  part,
  label,
  children,
}: {
  workspaceId: string;
  profileId: string;
  weekId: string;
  part: "target" | "observation";
  label: string;
  children: ReactNode;
}) {
  const [message, submit, pending] = useActionState(saveWeek, "");
  return (
    <form action={submit} className={styles.form}>
      <input type="hidden" name="workspaceId" value={workspaceId} />
      <input type="hidden" name="profileId" value={profileId} />
      <input type="hidden" name="weekId" value={weekId} />
      <input type="hidden" name="part" value={part} />
      {children}
      <button type="submit" className="button" disabled={pending}>
        {pending ? "Guardando…" : label}
      </button>
      <p role="status">{message}</p>
    </form>
  );
}
