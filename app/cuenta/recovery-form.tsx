"use client";

import Link from "next/link";
import {
  startTransition,
  useActionState,
  useEffect,
  useRef,
  useState,
} from "react";
import { mailboxCode } from "@/servidor-cuentas/account-code-format.mjs";
import { requestRecoveryCode, submitAdultAccount } from "./actions";
import { PasswordField } from "./password-field";
import styles from "./cuenta.module.css";

export function RecoveryForm({
  automatic,
  destination,
}: {
  automatic: boolean;
  destination?: "biblioteca" | "verificar" | "espacio" | "consentimiento-escolar";
}) {
  const [error, changePassword, changing] = useActionState(
    submitAdultAccount,
    "",
  );
  const [request, sendCode, sending] = useActionState(requestRecoveryCode, {
    accepted: false,
    message: "",
  });
  const [visible, setVisible] = useState(false);
  const emailField = useRef<HTMLInputElement>(null);
  const codeField = useRef<HTMLInputElement>(null);
  const busy = changing || sending;

  useEffect(() => {
    function readLink() {
      const hash = window.location.hash;
      if (!hash.startsWith("#codigo=")) return;
      const { pathname, search } = window.location;
      window.history.replaceState(window.history.state, "", pathname + search);
      const parts =
        hash.length <= 96 ? new URLSearchParams(hash.slice(1)) : null;
      const received = parts?.size === 1 && mailboxCode(parts.get("codigo"));
      if (received && codeField.current) codeField.current.value = received;
    }
    readLink();
    window.addEventListener("hashchange", readLink);
    return () => window.removeEventListener("hashchange", readLink);
  }, []);

  function requestCode() {
    const field = emailField.current;
    if (!field?.reportValidity()) return;
    // Send only the email address, even if the reset fields are already filled.
    const data = new FormData();
    data.set("email", field.value);
    startTransition(() => sendCode(data));
  }

  return (
    <>
      <form
        action={changePassword}
        className={styles.form}
        onSubmit={() => setVisible(false)}
        onReset={(event) => {
          event.preventDefault();
          const password = event.currentTarget.elements.namedItem("password");
          if (password instanceof HTMLInputElement) password.value = "";
        }}
      >
        <input type="hidden" name="mode" value="recover" />
        {destination && (
          <input type="hidden" name="destino" value={destination} />
        )}
        <label>
          Correo de tu cuenta
          <input
            ref={emailField}
            name="email"
            type="email"
            autoComplete="username"
            enterKeyHint="next"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={254}
            required
          />
        </label>
        <div className={styles.recoveryCode}>
          <label>
            Código de recuperación
            <input
              ref={codeField}
              name="code"
              type="text"
              autoComplete="one-time-code"
              enterKeyHint="next"
              autoCapitalize="none"
              spellCheck={false}
              maxLength={48}
              required
            />
          </label>
          <div className={styles.recoveryActions}>
            {automatic && (
              <button
                type="button"
                className={styles.accountAction}
                onClick={requestCode}
                disabled={busy}
              >
                {sending ? "Enviando…" : "Enviar código de recuperación"}
              </button>
            )}
          </div>
          {request.message && (
            <p
              className={request.accepted ? styles.recoveryNotice : styles.error}
              role={request.accepted ? "status" : "alert"}
            >
              {request.message}
            </p>
          )}
        </div>
        <PasswordField
          visible={visible}
          onToggle={() => setVisible((shown) => !shown)}
        />
        {error && (
          <p role="alert" className={styles.error}>
            {error}
          </p>
        )}
        <button
          type="submit"
          className={`button ${styles.submit}`}
          disabled={busy}
        >
          {changing ? "Guardando…" : "Cambiar mi contraseña"}
        </button>
      </form>
      <Link
        className={styles.accountAction}
        href={destination ? `/cuenta?destino=${destination}` : "/cuenta"}
      >
        Volver a iniciar sesión
      </Link>
    </>
  );
}
