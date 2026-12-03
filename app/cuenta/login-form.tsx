"use client";

import { useActionState } from "react";
import { loginAdult } from "./actions";
import styles from "./cuenta.module.css";

export function LoginForm() {
  const [error, submit, pending] = useActionState(loginAdult, "");
  return (
    <form action={submit} className={styles.form}>
      <label>
        Correo de tu cuenta Novvin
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
      <label>
        Contraseña
        <input
          name="password"
          type="password"
          autoComplete="current-password"
          maxLength={1024}
          required
        />
      </label>
      <label>
        Código de verificación{" "}
        <small>
          Solo si tienes activado el segundo factor. También puedes usar un
          código de respaldo.
        </small>
        <input
          name="secondFactor"
          autoComplete="one-time-code"
          autoCapitalize="none"
          spellCheck={false}
          maxLength={128}
        />
      </label>
      <label className={styles.check}>
        <input type="checkbox" name="adult" value="yes" required />
        <span>
          Soy mayor de edad y uso mi propia cuenta para acompañar la lectura.
        </span>
      </label>
      <p role="alert" className={styles.error}>
        {error}
      </p>
      <button className="button" type="submit" disabled={pending}>
        {pending ? "Comprobando cuenta…" : "Iniciar sesión"}
      </button>
    </form>
  );
}
