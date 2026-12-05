"use client";

import { useActionState } from "react";
import { requestAccountNotice } from "./actions";
import styles from "./cuenta.module.css";

export function MailRequestForm({
  purpose,
  recoveryEmail,
}: {
  purpose: "verify" | "recover";
  recoveryEmail?: { value: string; onChange: (value: string) => void };
}) {
  const [message, action, pending] = useActionState(
    requestAccountNotice.bind(null, purpose),
    "",
  );
  return (
    <form action={action} className={styles.form}>
      {purpose === "recover" && (
        <>
          <h2 className={styles.recoveryStep}>Solicita el código</h2>
          <label>
            Correo de tu cuenta
            <input
              type="email"
              name="email"
              maxLength={254}
              autoComplete="email"
              autoCapitalize="none"
              spellCheck={false}
              value={recoveryEmail?.value}
              onChange={(event) => recoveryEmail?.onChange(event.target.value)}
              required
            />
          </label>
        </>
      )}
      <button
        className="button button-outline"
        disabled={pending}
        type="submit"
      >
        {pending
          ? "Un momento…"
          : purpose === "verify"
            ? "Enviar código de verificación"
            : "Enviar código de recuperación"}
      </button>
      {message && <p role="status">{message}</p>}
    </form>
  );
}
