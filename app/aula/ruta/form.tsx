"use client";
import { useActionState, type ReactNode } from "react";
import { updatePath } from "./actions";
import css from "../learning.module.css";
export function PathForm({
  space,
  profile,
  part,
  button,
  children,
}: {
  space: string;
  profile: string;
  part: string;
  button: string;
  children: ReactNode;
}) {
  const [message, action, pending] = useActionState(updatePath, "");
  return (
    <form action={action} className={css.form}>
      <input type="hidden" name="workspaceId" value={space} />
      <input type="hidden" name="profileId" value={profile} />
      <input type="hidden" name="part" value={part} />
      {children}
      <button className="button" disabled={pending}>
        {pending ? "Guardando…" : button}
      </button>
      <span role="status">{message}</span>
    </form>
  );
}
