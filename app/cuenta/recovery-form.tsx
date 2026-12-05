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
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [fromMail, setFromMail] = useState(false);
  const [copyStatus, setCopyStatus] = useState("");
  const [visible, setVisible] = useState(false);
  const emailField = useRef<HTMLInputElement>(null);
  const codeField = useRef<HTMLInputElement>(null);
  const copyButton = useRef<HTMLButtonElement>(null);
  const busy = changing || sending;
  const requiresKey = error.includes("clave de respaldo");

  useEffect(() => {
    function readLink() {
      const hash = window.location.hash;
      if (!hash.startsWith("#codigo=")) return;
      const { pathname, search } = window.location;
      window.history.replaceState(window.history.state, "", pathname + search);
      const parts =
        hash.length <= 96 ? new URLSearchParams(hash.slice(1)) : null;
      const received = parts?.size === 1 && mailboxCode(parts.get("codigo"));
      if (received)
        queueMicrotask(() => {
          setCode(received);
          setFromMail(true);
          setCopyStatus("");
        });
    }
    readLink();
    window.addEventListener("hashchange", readLink);
    return () => window.removeEventListener("hashchange", readLink);
  }, []);

  useEffect(() => {
    if (fromMail) copyButton.current?.focus();
  }, [fromMail]);

  function requestCode() {
    const field = emailField.current;
    if (!field?.reportValidity()) return;
    // Send only the email address, even if the reset fields are already filled.
    const data = new FormData();
    data.set("email", field.value);
    startTransition(() => sendCode(data));
  }

  async function copyCode() {
    const value = mailboxCode(code);
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopyStatus("Código copiado.");
    } catch {
      codeField.current?.focus();
      codeField.current?.select();
      setCopyStatus(
        "Código seleccionado. Toca Copiar en el menú del dispositivo.",
      );
    }
  }

  return (
    <>
      <form
        action={changePassword}
        className={styles.form}
        onSubmit={() => setVisible(false)}
        onReset={(event) => {
          event.preventDefault();
          for (const name of ["password", "recoveryKey"]) {
            const field = event.currentTarget.elements.namedItem(name);
            if (field instanceof HTMLInputElement) field.value = "";
          }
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
            value={email}
            onChange={(event) => setEmail(event.target.value)}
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
              value={code}
              onChange={(event) => {
                setCode(event.target.value);
                setCopyStatus("");
              }}
              required
            />
          </label>
          <div className={styles.recoveryActions}>
            {fromMail && mailboxCode(code) && (
              <button
                ref={copyButton}
                type="button"
                className={styles.accountAction}
                onClick={copyCode}
              >
                Copiar código
              </button>
            )}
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
          {copyStatus && (
            <p className={styles.recoveryNotice} role="status">
              {copyStatus}
            </p>
          )}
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
        {requiresKey && (
          <label>
            Clave de respaldo
            <input
              name="recoveryKey"
              type="password"
              autoComplete="off"
              spellCheck={false}
              maxLength={43}
              required
            />
          </label>
        )}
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
