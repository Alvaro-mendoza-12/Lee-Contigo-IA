"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { stages } from "@/lib/learning";
import { schoolConsentVersion } from "@/servidor-cuentas/parent-consent-policy.mjs";
import { schoolConsentAction } from "./actions";
import styles from "./page.module.css";

function ConfirmConsent({
  code,
  schoolName,
  groupName,
}: {
  code: string;
  schoolName: string;
  groupName: string;
}) {
  const [state, submit, pending] = useActionState(
    schoolConsentAction.bind(null, "accept"),
    {},
  );
  return (
    <form className={styles.form} action={submit}>
      <h2>{schoolName}</h2>
      <p>
        Grupo: {groupName}. Lee el{" "}
        <Link href="/privacidad/colegios" target="_blank">
          aviso de privacidad escolar (abre otra pestaña)
        </Link>
        .
      </p>
      <input type="hidden" name="code" value={code} />
      <input type="hidden" name="version" value={schoolConsentVersion} />
      <input type="hidden" name="schoolName" value={schoolName} />
      <input type="hidden" name="groupName" value={groupName} />
      <label>
        Alias del lector{" "}
        <input
          name="alias"
          required
          minLength={2}
          maxLength={32}
          aria-describedby="alias-ayuda"
        />
      </label>
      <p id="alias-ayuda">
        Usa un apodo. Evita nombres completos, fechas y datos de contacto.
      </p>
      <label>
        Etapa de lectura
        <select name="level" defaultValue="inicial">
          {Object.entries(stages).map(([id, stage]) => (
            <option key={id} value={id}>
              {stage.name}
            </option>
          ))}
        </select>
      </label>
      <label className={styles.checkbox}>
        <input type="checkbox" name="accepted" required />
        Como madre, padre o tutor legal, autorizo el uso del alias, la etapa y
        el progreso del lector para acompañar sus lecturas en este colegio y
        grupo.
      </label>
      <button className="button" type="submit" disabled={pending}>
        {pending ? "Guardando…" : "Autorizar y crear perfil"}
      </button>
      <p role="status">{state.message}</p>
    </form>
  );
}

function CodeForm({ reset }: { reset: () => void }) {
  const [state, preview, pending] = useActionState(
    schoolConsentAction.bind(null, "preview"),
    {},
  );
  const [code, setCode] = useState("");
  if (state.schoolName && state.groupName)
    return (
      <>
        <ConfirmConsent
          code={code}
          schoolName={state.schoolName}
          groupName={state.groupName}
        />
        <button type="button" className="button button-outline" onClick={reset}>
          Usar otro código
        </button>
      </>
    );
  return (
    <form className={styles.form} action={preview}>
      <label>
        Código de autorización escolar
        <input
          name="code"
          type="password"
          autoComplete="off"
          value={code}
          required
          minLength={43}
          maxLength={43}
          readOnly={pending}
          onChange={(event) => setCode(event.target.value)}
        />
      </label>
      <button className="button" type="submit" disabled={pending}>
        {pending ? "Comprobando…" : "Comprobar colegio y grupo"}
      </button>
      <p role="status">{state.message}</p>
    </form>
  );
}

export function AuthorizeSchoolReader() {
  const [form, setForm] = useState(0);
  return <CodeForm key={form} reset={() => setForm(form + 1)} />;
}

export function WithdrawSchoolReader({ id }: { id: string }) {
  const [state, submit, pending] = useActionState(
    schoolConsentAction.bind(null, "withdraw"),
    {},
  );
  return (
    <details>
      <summary>Retirar autorización</summary>
      <form className={styles.form} action={submit}>
        <input name="profileId" type="hidden" value={id} />
        <label className={styles.checkbox}>
          <input name="confirm" type="checkbox" required /> Confirmo que quiero
          cerrar el acceso de este lector.
        </label>
        <button
          type="submit"
          className="button button-outline"
          disabled={pending}
        >
          {pending ? "Retirando…" : "Confirmar retirada"}
        </button>
        <p role="status">{state.message}</p>
      </form>
    </details>
  );
}
