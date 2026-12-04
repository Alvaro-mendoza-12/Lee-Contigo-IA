"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import type { AccountMode } from "@/lib/adult-auth";
import { submitAdultAccount } from "./actions";
import styles from "./cuenta.module.css";

const label = {
  login: "Iniciar sesión",
  register: "Crear mi cuenta",
  recover: "Cambiar mi contraseña",
};
type AccountKind = "personal" | "family" | "school";

export function AccountForm({
  mode,
  invited = false,
  initialKind = "family",
  libraryEntry = false,
}: {
  mode: AccountMode;
  invited?: boolean;
  initialKind?: AccountKind;
  libraryEntry?: boolean;
}) {
  const [error, submit, pending] = useActionState(submitAdultAccount, "");
  const [kind, setKind] = useState(initialKind);
  const direct = mode === "register" && !invited;
  const libraryQuery = libraryEntry ? "&destino=biblioteca" : "";
  return (
    <>
      <form action={submit} className={styles.form}>
        <input type="hidden" name="mode" value={mode} />
        {libraryEntry && mode !== "register" && (
          <input type="hidden" name="destino" value="biblioteca" />
        )}
        {mode === "register" && (
          <input
            type="hidden"
            name="registration"
            value={direct ? "direct" : "invited"}
          />
        )}
        {direct && (
          <>
            <label>
              Tipo de cuenta
              <select
                name="kind"
                value={kind}
                aria-describedby={
                  kind !== "family" ? "account-kind-hint" : undefined
                }
                onChange={(event) => setKind(event.target.value as AccountKind)}
              >
                <option value="personal">Personal</option>
                <option value="family">Familia</option>
                <option value="school">Institución educativa</option>
              </select>
            </label>
            {kind !== "family" && (
              <small className={styles.kindHint} id="account-kind-hint">
                {kind === "personal"
                  ? "Empieza gratis con un perfil lector."
                  : "Organiza grupos, invita docentes y da códigos a tus estudiantes."}
              </small>
            )}
            {kind === "school" && (
              <label>
                Tipo de institución
                <select name="institutionType" defaultValue="school">
                  <option value="school">Colegio</option>
                  <option value="academy">Academia</option>
                  <option value="organization">Organización educativa</option>
                </select>
              </label>
            )}
            {kind !== "personal" && (
              <label key={kind}>
                {kind === "family"
                  ? "Nombre de tu espacio familiar"
                  : "Nombre de la institución"}
                <input
                  name="workspaceName"
                  maxLength={80}
                  required
                  autoComplete="off"
                />
              </label>
            )}
          </>
        )}
        <label>
          Correo de la persona adulta
          <input
            name="email"
            type="email"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={254}
            required
          />
        </label>
        {mode !== "login" && !direct && (
          <label>
            {mode === "register"
              ? "Código de invitación"
              : "Código de recuperación"}
            <input
              name="code"
              type="password"
              autoComplete="one-time-code"
              autoCapitalize="none"
              spellCheck={false}
              maxLength={43}
              required
            />
          </label>
        )}
        <div className={styles.passwordField}>
          <div className={styles.fieldHeading}>
            <label htmlFor="account-password">
              {mode === "login" ? "Contraseña" : "Nueva contraseña"}
            </label>
            {mode === "login" && (
              <Link
                className={styles.recoveryLink}
                href={"/cuenta?accion=recuperar" + libraryQuery}
              >
                Recuperar mi contraseña
              </Link>
            )}
          </div>
          <input
            id="account-password"
            name="password"
            type="password"
            autoComplete={
              mode === "login" ? "current-password" : "new-password"
            }
            aria-describedby={mode !== "login" ? "password-length" : undefined}
            minLength={mode === "login" ? undefined : 8}
            maxLength={256}
            required
          />
          {mode !== "login" && (
            <small id="password-length">Usa entre 8 y 128 caracteres.</small>
          )}
        </div>
        {mode === "register" && (
          <label className={styles.check}>
            <input type="checkbox" name="adult" value="yes" required />
            <span>
              {direct && kind === "personal"
                ? "Soy mayor de edad y me haré cargo de este espacio de lectura."
                : "Soy mayor de edad y voy a acompañar la lectura en familia o en el aula."}
            </span>
          </label>
        )}
        <p role="alert" className={styles.error}>
          {error}
        </p>
        <button
          className={`button ${styles.submit}`}
          type="submit"
          disabled={pending}
        >
          {pending ? "Un momento…" : label[mode]}
        </button>
      </form>
      <div className={styles.accountOptions}>
        {mode !== "login" && (
          <Link href={libraryEntry ? "/cuenta?destino=biblioteca" : "/cuenta"}>
            Ya tengo cuenta. Iniciar sesión
          </Link>
        )}
        {!direct && (
          <Link href={"/cuenta?accion=alta" + libraryQuery}>
            Crear una cuenta
          </Link>
        )}
        {!invited && (
          <details className={styles.invitation}>
            <summary>Tengo una invitación</summary>
            <p>Si recibiste un código de alta, úsalo para crear tu cuenta.</p>
            <Link href={"/cuenta?accion=invitacion" + libraryQuery}>
              Crear una cuenta con mi invitación
            </Link>
          </details>
        )}
      </div>
    </>
  );
}
