"use client";

import Link from "next/link";
import { BookOpen, School, UsersRound } from "lucide-react";
import { useActionState, useState } from "react";
import type { AccountMode } from "@/lib/adult-auth";
import { registrationPolicies } from "@/servidor-cuentas/registration-policies.mjs";
import { submitAdultAccount } from "./actions";
import { PasswordField } from "./password-field";
import styles from "./cuenta.module.css";

const label = {
  login: "Iniciar sesión",
  register: "Crear mi cuenta",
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
}: {
  mode: Exclude<AccountMode, "recover">;
  invited?: boolean;
  initialKind?: AccountKind;
  destination?:
    "biblioteca" | "verificar" | "espacio" | "consentimiento-escolar";
}) {
  const [error, submit, pending] = useActionState(submitAdultAccount, "");
  const [kind, setKind] = useState(initialKind);
  const [passwordVisible, setPasswordVisible] = useState(false);
  const direct = mode === "register" && !invited;
  const destinationQuery = destination ? `&destino=${destination}` : "";
  return (
    <>
      <form
        action={submit}
        className={styles.form}
        onSubmit={() => setPasswordVisible(false)}
        onReset={(event) => {
          // A returned validation error still triggers React's native form reset.
          event.preventDefault();
          for (const name of ["password", "code"]) {
            const field = event.currentTarget.elements.namedItem(name);
            if (field instanceof HTMLInputElement) field.value = "";
          }
        }}
      >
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
        <label>
          Correo de la persona adulta
          <input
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
        {mode !== "login" && !direct && (
          <label>
            Código de invitación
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
        <PasswordField
          current={mode === "login"}
          visible={passwordVisible}
          onToggle={() => setPasswordVisible((visible) => !visible)}
        />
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
          disabled={pending}
        >
          {pending ? "Un momento…" : label[mode]}
        </button>
      </form>
      <div className={styles.accountOptions}>
        {mode === "login" && (
          <Link
            className={styles.accountAction}
            href={"/cuenta?accion=recuperar" + destinationQuery}
          >
            Recuperar mi contraseña
          </Link>
        )}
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
