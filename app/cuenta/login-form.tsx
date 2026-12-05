"use client";

import Link from "next/link";
import { BookOpen, Eye, EyeOff, School, UsersRound } from "lucide-react";
import { useActionState, useState } from "react";
import type { AccountMode } from "@/lib/adult-auth";
import { registrationPolicies } from "@/servidor-cuentas/registration-policies.mjs";
import { submitAdultAccount } from "./actions";
import { MailRequestForm } from "./mail-request-form";
import styles from "./cuenta.module.css";

const label = {
  login: "Iniciar sesión",
  register: "Crear mi cuenta",
  recover: "Cambiar mi contraseña",
};
const accountKinds = [
  {
    value: "personal",
    name: "Personal",
    description: "Un perfil lector",
    Icon: BookOpen,
  },
  {
    value: "family",
    name: "Familia",
    description: "Lecturas en casa",
    Icon: UsersRound,
  },
  {
    value: "school",
    name: "Institución educativa",
    description: "Aulas y docentes",
    Icon: School,
  },
] as const;
type AccountKind = (typeof accountKinds)[number]["value"];

export function AccountForm({
  mode,
  invited = false,
  initialKind = "family",
  destination,
  automaticRecovery = false,
}: {
  mode: AccountMode;
  invited?: boolean;
  initialKind?: AccountKind;
  destination?:
    "biblioteca" | "verificar" | "espacio" | "consentimiento-escolar";
  automaticRecovery?: boolean;
}) {
  const [error, submit, pending] = useActionState(submitAdultAccount, "");
  const [kind, setKind] = useState(initialKind);
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [recoveryEmail, setRecoveryEmail] = useState("");
  const direct = mode === "register" && !invited;
  const sharedRecovery = mode === "recover" && automaticRecovery;
  const destinationQuery = destination ? `&destino=${destination}` : "";
  return (
    <>
      {sharedRecovery && (
        <MailRequestForm
          purpose="recover"
          recoveryEmail={{ value: recoveryEmail, onChange: setRecoveryEmail }}
        />
      )}
      <form
        action={submit}
        className={styles.form}
        onSubmit={() => setPasswordVisible(false)}
        onReset={(event) => {
          // A returned validation error still triggers React's native form reset.
          event.preventDefault();
          for (const name of mode === "recover"
            ? ["password", "recoveryKey"]
            : ["password", "code"]) {
            const field = event.currentTarget.elements.namedItem(name);
            if (field instanceof HTMLInputElement) field.value = "";
          }
        }}
      >
        {sharedRecovery && (
          <h2 className={styles.recoveryStep}>Cambia tu contraseña</h2>
        )}
        <input type="hidden" name="mode" value={mode} />
        {destination &&
          (mode !== "register" || destination === "consentimiento-escolar") && (
            <input type="hidden" name="destino" value={destination} />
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
            <fieldset className={styles.kindField}>
              <legend>Tipo de cuenta</legend>
              <div className={styles.kindOptions}>
                {accountKinds.map(({ value, name, description, Icon }) => (
                  <label className={styles.kindChoice} key={value}>
                    <input
                      type="radio"
                      name="kind"
                      value={value}
                      checked={kind === value}
                      aria-labelledby={`account-kind-${value}`}
                      aria-describedby={`account-kind-hint-${value}`}
                      onChange={() => setKind(value)}
                    />
                    <Icon size={21} aria-hidden="true" />
                    <span>
                      <strong id={`account-kind-${value}`}>{name}</strong>
                      <small id={`account-kind-hint-${value}`}>
                        {description}
                      </small>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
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
        {sharedRecovery ? (
          <input type="hidden" name="email" value={recoveryEmail} />
        ) : (
          <label>
            {mode === "recover"
              ? "Correo de tu cuenta"
              : "Correo de la persona adulta"}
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
        )}
        {mode !== "login" && !direct && (
          <label>
            {mode === "register"
              ? "Código de invitación"
              : "Código de recuperación"}
            <input
              name="code"
              type="text"
              autoComplete="one-time-code"
              autoCapitalize="none"
              spellCheck={false}
              maxLength={48}
              required
            />
          </label>
        )}
        {sharedRecovery && (
          <details
            className={styles.invitation}
            open={error.includes("clave de respaldo") || undefined}
          >
            <summary>Tengo una clave de respaldo</summary>
            <p>
              Úsala si tu cuenta quedó pendiente de confirmar y descargaste la
              clave desde tu perfil.
            </p>
            <label>
              Clave de respaldo
              <input
                name="recoveryKey"
                type="password"
                autoComplete="off"
                maxLength={43}
                spellCheck={false}
              />
            </label>
          </details>
        )}
        <div className={styles.passwordField}>
          <div className={styles.fieldHeading}>
            <label htmlFor="account-password">
              {mode === "login" ? "Contraseña" : "Nueva contraseña"}
            </label>
            {mode === "login" && (
              <Link
                className={styles.recoveryLink}
                href={"/cuenta?accion=recuperar" + destinationQuery}
              >
                Recuperar mi contraseña
              </Link>
            )}
          </div>
          <div className={styles.passwordInput}>
            <input
              id="account-password"
              name="password"
              type={passwordVisible ? "text" : "password"}
              autoComplete={
                mode === "login" ? "current-password" : "new-password"
              }
              autoCapitalize="none"
              spellCheck={false}
              aria-describedby={
                mode !== "login" ? "password-length" : undefined
              }
              minLength={mode === "login" ? undefined : 8}
              maxLength={256}
              required
            />
            <button
              type="button"
              aria-controls="account-password"
              aria-label={
                passwordVisible ? "Ocultar contraseña" : "Mostrar contraseña"
              }
              className={styles.passwordToggle}
              onClick={() => setPasswordVisible((visible) => !visible)}
            >
              {passwordVisible ? (
                <EyeOff size={17} aria-hidden="true" />
              ) : (
                <Eye size={17} aria-hidden="true" />
              )}
              {passwordVisible ? "Ocultar" : "Mostrar"}
            </button>
          </div>
          {mode !== "login" && (
            <small id="password-length">Usa entre 8 y 128 caracteres.</small>
          )}
        </div>
        {mode === "register" && (
          <div className={styles.registrationChecks}>
            <label className={styles.check}>
              <input type="checkbox" name="adult" value="yes" required />
              <span>
                {direct && kind === "personal"
                  ? "Soy mayor de edad y me haré cargo de este espacio de lectura."
                  : "Soy mayor de edad y voy a acompañar la lectura en familia o en el aula."}
              </span>
            </label>
            <p className={styles.legalNote}>
              Consulta el{" "}
              <Link href="/privacidad" target="_blank" rel="noreferrer">
                aviso de privacidad
              </Link>{" "}
              y las{" "}
              <Link href="/condiciones" target="_blank" rel="noreferrer">
                condiciones de la beta
              </Link>{" "}
              en otra pestaña.
            </p>
            <label className={styles.check}>
              <input
                type="checkbox"
                name="privacyVersion"
                value={registrationPolicies.privacyVersion}
                required
              />
              <span>He leído el aviso de privacidad.</span>
            </label>
            <label className={styles.check}>
              <input
                type="checkbox"
                name="termsVersion"
                value={registrationPolicies.termsVersion}
                required
              />
              <span>Acepto las condiciones de la beta.</span>
            </label>
          </div>
        )}
        <p role="alert" className={styles.error}>
          {error}
        </p>
        <button
          className={`button ${styles.submit}`}
          type="submit"
          disabled={pending || (sharedRecovery && !recoveryEmail.trim())}
        >
          {pending ? "Un momento…" : label[mode]}
        </button>
      </form>
      <div className={styles.accountOptions}>
        {mode !== "login" && (
          <Link
            href={destination ? `/cuenta?destino=${destination}` : "/cuenta"}
          >
            Ya tengo cuenta. Iniciar sesión
          </Link>
        )}
        {!direct && (
          <Link href={"/cuenta?accion=alta" + destinationQuery}>
            Crear una cuenta
          </Link>
        )}
        {!invited && (
          <details className={styles.invitation}>
            <summary>Tengo una invitación</summary>
            <p>Si recibiste un código de alta, úsalo para crear tu cuenta.</p>
            <Link href={"/cuenta?accion=invitacion" + destinationQuery}>
              Crear una cuenta con mi invitación
            </Link>
          </details>
        )}
      </div>
    </>
  );
}
