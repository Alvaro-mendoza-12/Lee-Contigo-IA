"use client";

import Link from "next/link";
import { useActionState } from "react";
import type { AccountMode } from "@/lib/adult-auth";
import { submitAdultAccount } from "./actions";
import styles from "./cuenta.module.css";

const label = {
  login: "Iniciar sesión",
  register: "Crear mi cuenta",
  recover: "Cambiar mi contraseña",
};

export function AccountForm({ mode }: { mode: AccountMode }) {
  const [error, submit, pending] = useActionState(submitAdultAccount, "");
  return (
    <>
      <form action={submit} className={styles.form}>
        <input type="hidden" name="mode" value={mode} />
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
        {mode !== "login" && (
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
        {mode !== "register" && (
          <Link href="/cuenta?accion=alta">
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
