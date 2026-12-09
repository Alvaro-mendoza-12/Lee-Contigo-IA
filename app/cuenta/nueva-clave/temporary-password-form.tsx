"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { registrationPolicies } from "@/servidor-cuentas/registration-policies.mjs";
import { completePasswordChange } from "../actions";
import { PasswordField } from "../password-field";
import styles from "../cuenta.module.css";

export function TemporaryPasswordForm() {
  const [error, submit, pending] = useActionState(completePasswordChange, "");
  const [visible, setVisible] = useState(false);
  return (
    <form
      action={submit}
      className={styles.form}
      onSubmit={() => setVisible(false)}
      onReset={(event) => {
        // Keep the checkboxes after a returned error, and clear only the passwords.
        event.preventDefault();
        for (const name of ["password", "passwordRepeat"]) {
          const field = event.currentTarget.elements.namedItem(name);
          if (field instanceof HTMLInputElement) field.value = "";
        }
      }}
    >
      <PasswordField
        visible={visible}
        onToggle={() => setVisible((value) => !value)}
      />
      <label>
        Repite la nueva contraseña
        <input
          name="passwordRepeat"
          type={visible ? "text" : "password"}
          autoComplete="new-password"
          autoCapitalize="none"
          spellCheck={false}
          minLength={8}
          maxLength={256}
          required
        />
      </label>
      <div className={styles.registrationChecks}>
        <label className={styles.check}>
          <input type="checkbox" name="adult" value="yes" required />
          <span>
            Soy mayor de edad y voy a acompañar la lectura en familia o en el
            aula.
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
      <p role="alert" className={styles.error}>
        {error}
      </p>
      <button
        className={`button ${styles.submit}`}
        type="submit"
        disabled={pending}
      >
        {pending ? "Un momento…" : "Guardar contraseña y continuar"}
      </button>
    </form>
  );
}
