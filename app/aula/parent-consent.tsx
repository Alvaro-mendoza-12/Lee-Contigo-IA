import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { parentConsentVersion } from "@/servidor-cuentas/parent-consent-policy.mjs";
import { supportLink } from "@/lib/support";
import type { ReaderParentConsent } from "@/lib/learning";
import { SchoolForm } from "./forms";
import styles from "./learning.module.css";

const date = new Intl.DateTimeFormat("es-PE", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "America/Lima",
});

export function ParentConsentFields() {
  return (
    <fieldset className={styles.parentConsent}>
      <legend>Consentimiento de madre, padre o tutor legal</legend>
      <p>
        Lee el{" "}
        <Link href="/privacidad/lectores">
          aviso de privacidad para lectores menores
        </Link>
        . Si aún no tienes un código de autorización,{" "}
        <a href={supportLink("Autorización parental en LeeContigo")}>
          consulta a soporte
        </a>
        . Usa el canal privado que te indique el equipo para acreditar tu
        relación con el menor.
      </p>
      <label>
        Código de autorización parental
        <input
          name="consentCode"
          type="password"
          required
          autoComplete="off"
          autoCapitalize="none"
          minLength={43}
          maxLength={43}
          pattern="[A-Za-z0-9_\-]{43}"
          aria-describedby="parent-code-hint"
        />
      </label>
      <p id="parent-code-hint">
        Copia los 43 caracteres del código que te entregó el equipo.
      </p>
      <input type="hidden" name="consentVersion" value={parentConsentVersion} />
      <label className={styles.check}>
        <input type="checkbox" name="parentConsent" required />
        <span>
          Como madre, padre o tutor legal, autorizo a LeeContigo a tratar el
          alias, la etapa y el progreso del menor que está a mi cargo para
          acompañar su lectura.
        </span>
      </label>
    </fieldset>
  );
}

export function ParentConsentStatus({
  space,
  profile,
  consent,
  processingAllowed,
}: {
  space: string;
  profile: string;
  consent: ReaderParentConsent;
  processingAllowed: boolean;
}) {
  const revokedAt = consent.revokedAt;
  return (
    <section
      id="consentimiento-registrado"
      className={styles.parentStatus}
      aria-labelledby="parent-consent-title"
    >
      <div className={styles.heading}>
        <ShieldCheck aria-hidden="true" size={22} />
        <h3 id="parent-consent-title">Consentimiento parental</h3>
      </div>
      <p role="status">
        {revokedAt != null
          ? "Consentimiento retirado. El acceso del lector está cerrado."
          : processingAllowed
            ? "Autorización vigente."
            : "Acceso en pausa. Consulta a soporte para revisar la autorización."}
      </p>
      <dl>
        <div>
          <dt>Otorgado el</dt>
          <dd>
            <time dateTime={new Date(consent.acceptedAt).toISOString()}>
              {date.format(consent.acceptedAt)} (hora de Lima)
            </time>
          </dd>
        </div>
        {revokedAt != null && (
          <div>
            <dt>Retirado el</dt>
            <dd>
              <time dateTime={new Date(revokedAt).toISOString()}>
                {date.format(revokedAt)} (hora de Lima)
              </time>
            </dd>
          </div>
        )}
        <div>
          <dt>Versión del aviso</dt>
          <dd>{consent.version}</dd>
        </div>
      </dl>
      {revokedAt == null && (
        <details className={styles.disclosure}>
          <summary>Retirar consentimiento</summary>
          <SchoolForm
            space={space}
            profile={profile}
            operation="revoke-parent-consent"
            button="Confirmar retirada del consentimiento"
          >
            <p>
              Al retirarlo, se cerrará el acceso del menor y su perfil dejará de
              recibir actividades.
            </p>
            <label className={styles.check}>
              <input type="checkbox" name="confirm" required />
              Confirmo que quiero retirar esta autorización.
            </label>
          </SchoolForm>
        </details>
      )}
      <Link href="/privacidad/lectores">Consultar el aviso de privacidad</Link>
    </section>
  );
}
