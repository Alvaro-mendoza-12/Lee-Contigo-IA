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

export function AccountForm({
  mode,
  invited = false,
  initialKind = "family",
}: {
  mode: AccountMode;
  invited?: boolean;
  initialKind?: "family" | "school";
}) {
  const [error, submit, pending] = useActionState(submitAdultAccount, "");
  const [kind, setKind] = useState(initialKind);
  const direct = mode === "register" && !invited;
  return (
    <>
      <form action={submit} className={styles.form}>
        <input type="hidden" name="mode" value={mode} />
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
                onChange={(event) =>
                  setKind(event.target.value === "school" ? "school" : "family")
                }
              >
                <option value="family">Familia</option>
                <option value="school">Institución educativa</option>
              </select>
            </label>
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
            <label>
              {kind === "family"
                ? "Nombre de tu espacio familiar"
                : "Nombre de la institución"}
              <input
                name="workspaceName"
                maxLength={80}
                required
                autoComplete="off"
              />
              {kind === "family" && (
                <small>
                  Elige un nombre para el espacio, por ejemplo «Lecturas en
                  casa».
                </small>
              )}
            </label>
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
        <label>
          {mode === "login" ? "Contraseña" : "Nueva contraseña"}
          {mode !== "login" && <small>Usa entre 12 y 128 caracteres.</small>}
          <input
            name="password"
            type="password"
            autoComplete={
              mode === "login" ? "current-password" : "new-password"
            }
            maxLength={256}
            required
          />
        </label>
        {mode === "register" && (
          <label className={styles.check}>
            <input type="checkbox" name="adult" value="yes" required />
            <span>
              Soy mayor de edad y voy a acompañar la lectura en familia o en el
              aula.
            </span>
          </label>
        )}
        <p role="alert" className={styles.error}>
          {error}
        </p>
        <button className="button" type="submit" disabled={pending}>
          {pending ? "Un momento…" : label[mode]}
        </button>
      </form>
      <div className={styles.links}>
        {mode !== "login" && (
          <Link href="/cuenta">Ya tengo cuenta. Iniciar sesión</Link>
        )}
        {!direct && <Link href="/cuenta?accion=alta">Crear una cuenta</Link>}
        {!invited && (
          <Link href="/cuenta?accion=invitacion">
            Crear una cuenta con mi invitación
          </Link>
        )}
        {mode !== "recover" && (
          <Link href="/cuenta?accion=recuperar">Recuperar mi contraseña</Link>
        )}
      </div>
    </>
  );
}
