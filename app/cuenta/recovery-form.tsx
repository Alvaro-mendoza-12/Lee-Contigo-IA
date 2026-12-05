"use client";

import Link from "next/link";
import {
  useActionState,
  useCallback,
  useEffect,
  useRef,
  useState,
  type RefObject,
} from "react";
import { mailboxCode } from "@/servidor-cuentas/account-code-format.mjs";
import { requestRecoveryCode, submitAdultAccount } from "./actions";
import { PasswordField } from "./password-field";
import styles from "./cuenta.module.css";

type Destination =
  "biblioteca" | "verificar" | "espacio" | "consentimiento-escolar";

export function RecoveryForm({
  automatic,
  destination,
}: {
  automatic: boolean;
  destination?: Destination;
}) {
  const [enterCode, setEnterCode] = useState(!automatic);
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [notice, setNotice] = useState("");
  const focusStep = useRef(false);
  const requestHeading = useRef<HTMLHeadingElement>(null);
  const changeHeading = useRef<HTMLHeadingElement>(null);

  const showCodeForm = useCallback(
    (message: string, submittedEmail?: string) => {
      focusStep.current = true;
      if (submittedEmail) setEmail(submittedEmail);
      setNotice(message);
      setEnterCode(true);
    },
    [],
  );

  useEffect(() => {
    function readLink() {
      const hash = window.location.hash;
      if (!hash.startsWith("#codigo=")) return;
      // Keep tokens out of the address bar and browser history after reading them.
      const { pathname, search } = window.location;
      window.history.replaceState(window.history.state, "", pathname + search);
      const parts =
        hash.length <= 96 ? new URLSearchParams(hash.slice(1)) : null;
      const code = parts?.size === 1 && mailboxCode(parts.get("codigo"));
      if (code)
        queueMicrotask(() => {
          setCode(code);
          showCodeForm("Código cargado.");
        });
    }
    readLink();
    window.addEventListener("hashchange", readLink);
    return () => window.removeEventListener("hashchange", readLink);
  }, [showCodeForm]);

  useEffect(() => {
    if (!focusStep.current) return;
    (enterCode ? changeHeading : requestHeading).current?.focus();
    focusStep.current = false;
  }, [enterCode, notice]);

  function requestAgain() {
    focusStep.current = true;
    setNotice("");
    setCode("");
    setEnterCode(false);
  }

  return (
    <>
      {enterCode ? (
        <ChangePasswordForm
          automatic={automatic}
          heading={changeHeading}
          destination={destination}
          notice={notice}
          email={email}
          onEmail={setEmail}
          code={code}
          onCode={setCode}
          onRequest={requestAgain}
        />
      ) : (
        <RequestCodeForm
          heading={requestHeading}
          email={email}
          onEmail={setEmail}
          onAccepted={showCodeForm}
        />
      )}
      {!enterCode && (
        <button
          type="button"
          className={styles.accountAction}
          onClick={() => showCodeForm("")}
        >
          Ya tengo un código
        </button>
      )}
      <Link
        className={styles.accountAction}
        href={destination ? `/cuenta?destino=${destination}` : "/cuenta"}
      >
        Volver a iniciar sesión
      </Link>
    </>
  );
}

type EmailFieldProps = { email: string; onEmail: (email: string) => void };

function RecoveryEmailField({ email, onEmail }: EmailFieldProps) {
  return (
    <label>
      Correo de tu cuenta
      <input
        name="email"
        type="email"
        autoComplete="username"
        enterKeyHint="next"
        autoCapitalize="none"
        spellCheck={false}
        maxLength={254}
        required
        value={email}
        onChange={(event) => onEmail(event.target.value)}
      />
    </label>
  );
}

function RequestCodeForm({
  heading,
  email,
  onEmail,
  onAccepted,
}: EmailFieldProps & {
  heading: RefObject<HTMLHeadingElement | null>;
  onAccepted: (message: string, email: string) => void;
}) {
  const [result, action, pending] = useActionState(requestRecoveryCode, {
    accepted: false,
    message: "",
  });
  useEffect(() => {
    if (result.accepted) onAccepted(result.message, result.email);
  }, [result, onAccepted]);
  return (
    <form className={styles.form} action={action}>
      <h2 className={styles.recoveryStep} ref={heading} tabIndex={-1}>
        Solicita el código
      </h2>
      <RecoveryEmailField email={email} onEmail={onEmail} />
      {result.message && !result.accepted && (
        <p role="alert" className={styles.error}>
          {result.message}
        </p>
      )}
      <button
        className={`button ${styles.submit}`}
        disabled={pending}
        type="submit"
      >
        {pending ? "Enviando…" : "Enviar código de recuperación"}
      </button>
    </form>
  );
}

function ChangePasswordForm({
  automatic,
  heading,
  destination,
  notice,
  email,
  onEmail,
  code,
  onCode,
  onRequest,
}: EmailFieldProps & {
  automatic: boolean;
  heading: RefObject<HTMLHeadingElement | null>;
  destination?: Destination;
  notice: string;
  code: string;
  onCode: (code: string) => void;
  onRequest: () => void;
}) {
  const [error, action, pending] = useActionState(submitAdultAccount, "");
  const [visible, setVisible] = useState(false);
  const requiresKey = error.includes("clave de respaldo");

  return (
    <form
      action={action}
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
      <h2 className={styles.recoveryStep} ref={heading} tabIndex={-1}>
        Cambia tu contraseña
      </h2>
      {notice && (
        <p className={styles.recoveryNotice} role="status">
          {notice}
        </p>
      )}
      <input type="hidden" name="mode" value="recover" />
      {destination && (
        <input type="hidden" name="destino" value={destination} />
      )}
      <RecoveryEmailField email={email} onEmail={onEmail} />
      <label>
        Código de recuperación
        <input
          name="code"
          type="text"
          autoComplete="one-time-code"
          autoCapitalize="none"
          spellCheck={false}
          maxLength={48}
          value={code}
          onChange={(event) => onCode(event.target.value)}
          required
        />
      </label>
      <PasswordField
        visible={visible}
        onToggle={() => setVisible((shown) => !shown)}
      />
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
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
      <button
        type="submit"
        className={`button ${styles.submit}`}
        disabled={pending}
      >
        {pending ? "Guardando…" : "Cambiar mi contraseña"}
      </button>
      {automatic && (
        <button
          type="button"
          className={styles.accountAction}
          onClick={onRequest}
        >
          Pedir otro código
        </button>
      )}
    </form>
  );
}
