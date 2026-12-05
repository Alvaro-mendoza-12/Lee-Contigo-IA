"use client";

import { useActionState } from "react";
import { requestAccountNotice } from "./actions";
import styles from "./cuenta.module.css";

export function MailRequestForm() {
  const [message, action, pending] = useActionState(requestAccountNotice, "");
  return (
    <form action={action} className={styles.form}>
      <button
        className="button button-outline"
        disabled={pending}
        type="submit"
      >
        {pending ? "Enviando…" : "Enviar código de verificación"}
      </button>
      {message && <p role="status">{message}</p>}
    </form>
  );
}
