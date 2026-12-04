"use client";

import { useActionState } from "react";
import type { ReactNode } from "react";
import { panelAction, requestEnrollment, type PanelFeedback } from "./actions";
import styles from "./panel.module.css";

type Operation = Parameters<typeof panelAction>[0] | "enroll";
export function PanelForm({
  operation,
  children,
  label,
  subtle = false,
  descriptionId,
}: {
  operation: Operation;
  children?: ReactNode;
  label: string;
  subtle?: boolean;
  descriptionId?: string;
}) {
  const [result, submit, pending] = useActionState<PanelFeedback, FormData>(
    operation === "enroll"
      ? requestEnrollment
      : panelAction.bind(null, operation),
    {},
  );
  const note =
    result.code && result.email
      ? [
          "Tienes una invitación a un espacio privado de LeeContigo.",
          "Entra con este correo en tu cuenta de LeeContigo y abre Mi espacio. En Unirme con un código, introduce:",
          result.code,
          "Si todavía no tienes cuenta, solicita tu alta al equipo del piloto. Este código de espacio caduca en 72 horas.",
        ].join("\n\n")
      : "";
  return (
    <form action={submit} className={styles.form}>
      {children}
      <button
        className={subtle ? styles.secondary : styles.primary}
        aria-describedby={descriptionId}
        disabled={pending}
        type="submit"
      >
        {pending ? "Un momento…" : label}
      </button>
      {result.message && (
        <p role="status" className={styles.notice}>
          {result.message}
        </p>
      )}
      {result.code && (
        <div className={styles.notice} role="status">
          <strong>Invitación lista para entregar</strong>
          <p>
            Envía este código a {result.email} desde tu correo. Si la persona
            aún no tiene cuenta, el equipo debe verificar su correo para darle
            acceso.
          </p>
          <code>{result.code}</code>
          <a
            href={
              "mailto:" +
              encodeURIComponent(result.email || "") +
              "?subject=Invitaci%C3%B3n%20a%20LeeContigo&body=" +
              encodeURIComponent(note)
            }
          >
            Abrir borrador de correo
          </a>
        </div>
      )}
    </form>
  );
}
