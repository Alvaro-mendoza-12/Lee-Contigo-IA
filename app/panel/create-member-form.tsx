"use client";
import { useActionState, useId } from "react";
import { UserPlus } from "lucide-react";
import {
  createMemberAction,
  type CreateMemberResult,
} from "@/app/aula/member-actions";
import styles from "./panel.module.css";

/**
 * The owner creates the account directly: no invitation codes. The person
 * chooses their own password and accepts the conditions on first sign-in.
 */
export function CreateMemberForm({
  workspaceId,
  school,
}: {
  workspaceId: string;
  school: boolean;
}) {
  const [result, submit, pending] = useActionState<CreateMemberResult, FormData>(
    createMemberAction,
    {},
  );
  const help = useId();
  return (
    <form action={submit} className={styles.form}>
      <input type="hidden" name="workspaceId" value={workspaceId} />
      <input type="hidden" name="role" value={school ? "teacher" : "guardian"} />
      <label>
        Correo de la persona adulta
        <input type="email" name="email" maxLength={254} autoComplete="off" required />
      </label>
      <label>
        Contraseña temporal
        <input
          type="text"
          name="temporaryPassword"
          minLength={10}
          maxLength={128}
          autoComplete="off"
          spellCheck={false}
          aria-describedby={help}
          required
        />
      </label>
      <p id={help} className={styles.fieldHelp}>
        Al menos 10 caracteres. Compártela en persona o por un canal privado: al
        entrar por primera vez, la persona elegirá su propia contraseña.
      </p>
      <button type="submit" className={styles.primary} disabled={pending}>
        <UserPlus size={18} aria-hidden="true" />
        {school ? "Crear docente" : "Crear acompañante"}
      </button>
      {result.error && (
        <p role="alert" className={styles.notice}>
          {result.error}
        </p>
      )}
      {result.ok && (
        <p role="status" className={styles.notice}>
          {result.created
            ? "Cuenta creada. Comparte el correo y la contraseña temporal; al entrar deberá cambiarla."
            : "Esa persona ya tenía cuenta: ahora también puede entrar a este espacio con su contraseña de siempre."}
        </p>
      )}
    </form>
  );
}
