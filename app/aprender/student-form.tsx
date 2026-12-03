"use client";
import { useActionState, type ReactNode } from "react";
import { studentAction } from "./actions";
import styles from "../aula/learning.module.css";
export function StudentForm({
  action,
  button,
  children,
}: {
  action: string;
  button: string;
  children?: ReactNode;
}) {
  const [error, submit, pending] = useActionState(studentAction, "");
  return (
    <form action={submit} className={styles.form}>
      <input type="hidden" name="action" value={action} />
      {children}
      <button className="button" disabled={pending}>
        {pending ? "Un momento…" : button}
      </button>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}
