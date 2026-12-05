import {
  outcome,
  readingDate,
  skillTitle,
  type FollowUpReading,
} from "@/lib/reader-path";
import type { Support } from "@/lib/weekly-plan";
import { pathwayCatalog } from "@/servidor-cuentas/pathway-catalog.mjs";
import { PathForm } from "./form";
import styles from "./ruta.module.css";

type ObservationScope = { space: string; profile: string };

const explanations = {
  en_proceso: "La explicación quedó pendiente",
  juntos: "Explicó la pista con ayuda",
  independiente: "Explicó la pista por su cuenta",
} satisfies Record<Support, string>;

export function FollowUpComparisons({
  rows,
  observationScope,
}: {
  rows: FollowUpReading[];
  observationScope?: ObservationScope;
}) {
  return (
    <section className={styles.panel} aria-labelledby="lecturas-seguimiento">
      <h2 id="lecturas-seguimiento">Lecturas de seguimiento</h2>
      <p>
        Pide al lector que señale qué parte del texto apoya su respuesta y que
        explique por qué. Haz la misma pregunta en ambas lecturas. Pueden usar
        «Volvamos al texto» y abrir el ejemplo después de conversar.
      </p>
      <ul className={styles.followUps}>
        {rows.map((row) => {
          const activity = pathwayCatalog.find(({ key }) => key === row.key);
          return (
            <li key={row.id}>
              {activity && (
                <p className={styles.followUpSkill}>
                  <b>{skillTitle(activity.skill)}</b> · {activity.genre}
                </p>
              )}
              <ObservedReading
                title={row.baselineTitle}
                result={outcome({
                  key: null,
                  completedAt: row.baselineCompletedAt,
                  attempts: row.baselineAttempts,
                  understood: row.baselineUnderstood,
                })}
                completedAt={row.baselineCompletedAt}
                followUpId={row.id}
                moment="baseline"
                support={row.baselineSupport}
                scope={observationScope}
              />
              <ObservedReading
                title={row.title}
                result={outcome(row)}
                completedAt={row.completedAt}
                followUpId={row.id}
                moment="follow_up"
                support={row.followUpSupport}
                scope={observationScope}
                opensAt={row.opensAt}
                available={Boolean(row.available)}
              />
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function ObservedReading({
  title,
  result,
  completedAt,
  followUpId,
  moment,
  support,
  scope,
  opensAt,
  available,
}: {
  title: string;
  result: string;
  completedAt: number | null;
  followUpId: string;
  moment: "baseline" | "follow_up";
  support?: Support | null;
  scope?: ObservationScope;
  opensAt?: number;
  available?: boolean;
}) {
  const label =
    moment === "baseline" ? "Primera lectura" : "Texto de seguimiento";
  const heading = `observacion-${followUpId}-${moment}`;
  return (
    <section className={styles.followUpReading} aria-labelledby={heading}>
      <div>
        <small>{label}</small>
        <h3 id={heading}>{title}</h3>
      </div>
      {completedAt === null ? (
        opensAt && (
          <p>
            {available ? "Disponible desde el" : "Programada para el"}{" "}
            {readingDate(opensAt)}
          </p>
        )
      ) : (
        <>
          <p>
            {readingDate(completedAt)} · {result}
          </p>
          <p>
            <b>
              {support ? explanations[support] : "Sin observación del adulto"}
            </b>
          </p>
          {scope && support !== undefined && (
            <details className={styles.preview}>
              <summary>
                {support ? "Cambiar observación" : "Registrar observación"}
              </summary>
              <PathForm
                {...scope}
                part="follow-up-observation"
                button="Guardar observación"
              >
                <input type="hidden" name="followUpId" value={followUpId} />
                <input type="hidden" name="moment" value={moment} />
                <label>
                  Cómo explicó su respuesta
                  <select name="support" defaultValue={support ?? ""}>
                    <option value="">Sin observación</option>
                    {Object.entries(explanations).map(([value, text]) => (
                      <option key={value} value={value}>
                        {text}
                      </option>
                    ))}
                  </select>
                </label>
              </PathForm>
            </details>
          )}
        </>
      )}
    </section>
  );
}
