"use client";

import { useActionState, type ReactNode } from "react";
import { saveWeek } from "./actions";
import styles from "../learning.module.css";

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
