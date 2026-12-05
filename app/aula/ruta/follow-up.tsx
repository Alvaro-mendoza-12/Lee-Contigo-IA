import {
  outcome,
  readingDate,
  skillTitle,
  type FollowUpReading,
} from "@/lib/reader-path";
import type { Support } from "@/lib/weekly-plan";
import {
  compareObservedSupport,
  nextFollowUpPractice,
  syllableFocusLabels,
} from "@/lib/follow-up-observation";
import { pathwayCatalog } from "@/servidor-cuentas/pathway-catalog.mjs";
import { PathForm } from "./form";
import styles from "./ruta.module.css";

type ObservationScope = { space: string; profile: string };

const explanations = {
  en_proceso: "La explicación quedó pendiente",
  juntos: "Explicó la pista con ayuda",
  independiente: "Explicó la pista por su cuenta",
} satisfies Record<Support, string>;

const locations = {
  en_proceso: "Sigue practicando cómo encontrar la pista",
  juntos: "Encontró la pista con ayuda",
  independiente: "Encontró la pista por su cuenta",
} satisfies Record<Support, string>;

const syllableLocations = {
  en_proceso: "Sigue practicando cómo distinguir las sílabas",
  juntos: "Distinguió las sílabas con ayuda",
  independiente: "Distinguió las sílabas por su cuenta",
} satisfies Record<Support, string>;

const syllableExplanations = {
  en_proceso: "Sigue practicando cómo juntar las sílabas",
  juntos: "Juntó las sílabas con ayuda",
  independiente: "Juntó las sílabas por su cuenta",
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
        Usa la misma consigna para observar las dos actividades. Pueden abrir el
        ejemplo en «Volvamos al texto» después de conversar.
      </p>
      <ul className={styles.followUps}>
        {rows.map((row) => {
          const activity = pathwayCatalog.find(({ key }) => key === row.key);
          const syllables = activity?.skill === "sonidos";
          return (
            <li key={row.id}>
              {activity && (
                <p className={styles.followUpSkill}>
                  <b>{skillTitle(activity.skill)}</b> · {activity.genre}
                </p>
              )}
              <p>
                {syllables
                  ? "Pide al lector que diga las dos sílabas por separado y luego juntas, en el mismo orden."
                  : "Pide al lector que señale qué parte del texto apoya su respuesta y que explique por qué."}
              </p>
              <ObservedReading
                syllables={syllables}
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
                locationSupport={row.baselineLocationSupport}
                scope={observationScope}
              />
              <ObservedReading
                syllables={syllables}
                title={row.title}
                result={outcome(row)}
                completedAt={row.completedAt}
                followUpId={row.id}
                moment="follow_up"
                support={row.followUpSupport}
                locationSupport={row.followUpLocationSupport}
                scope={observationScope}
                opensAt={row.opensAt}
                available={Boolean(row.available)}
              />
              <ObservationComparison row={row} syllables={syllables} />
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function ObservationComparison({
  row,
  syllables,
}: {
  row: FollowUpReading;
  syllables: boolean;
}) {
  const location = compareObservedSupport(
    row.baselineLocationSupport,
    row.followUpLocationSupport,
  );
  const explanation = compareObservedSupport(
    row.baselineSupport,
    row.followUpSupport,
  );
  const hasLaterObservation =
    row.followUpLocationSupport || row.followUpSupport;
  const nextPractice = nextFollowUpPractice(
    hasLaterObservation
      ? row.followUpLocationSupport
      : row.baselineLocationSupport,
    hasLaterObservation ? row.followUpSupport : row.baselineSupport,
    syllables,
  );
  if (!location && !explanation && !nextPractice) return null;
  return (
    <div className={styles.followUpPractice}>
      {(location || explanation) && (
        <>
          <h3>Entre las dos lecturas</h3>
          <dl>
            {location && (
              <div>
                <dt>
                  {syllables
                    ? syllableFocusLabels.localizar
                    : "Al localizar la pista"}
                </dt>
                <dd>{location}</dd>
              </div>
            )}
            {explanation && (
              <div>
                <dt>
                  {syllables
                    ? syllableFocusLabels.explicar
                    : "Al explicar la relación"}
                </dt>
                <dd>{explanation}</dd>
              </div>
            )}
          </dl>
        </>
      )}
      {nextPractice && (
        <>
          <h3>Qué practicar después</h3>
          <p>{nextPractice}</p>
        </>
      )}
    </div>
  );
}

function ObservedReading({
  syllables,
  title,
  result,
  completedAt,
  followUpId,
  moment,
  support,
  locationSupport,
  scope,
  opensAt,
  available,
}: {
  syllables: boolean;
  title: string;
  result: string;
  completedAt: number | null;
  followUpId: string;
  moment: "baseline" | "follow_up";
  support?: Support | null;
  locationSupport?: Support | null;
  scope?: ObservationScope;
  opensAt?: number;
  available?: boolean;
}) {
  const label =
    moment === "baseline" ? "Primera lectura" : "Texto de seguimiento";
  const heading = `observacion-${followUpId}-${moment}`;
  const locationOptions = syllables ? syllableLocations : locations;
  const explanationOptions = syllables ? syllableExplanations : explanations;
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
          {locationSupport !== undefined && (
            <p>
              <b>
                {locationSupport
                  ? locationOptions[locationSupport]
                  : syllables
                    ? "Distinción de las sílabas por observar"
                    : "Localización de la pista sin observar"}
              </b>
            </p>
          )}
          <p>
            <b>
              {support
                ? explanationOptions[support]
                : syllables
                  ? "Unión de las sílabas por observar"
                  : "Explicación sin observar"}
            </b>
          </p>
          {scope && support !== undefined && (
            <details className={styles.preview}>
              <summary>
                {support || locationSupport
                  ? "Cambiar observación"
                  : "Registrar observación"}
              </summary>
              <PathForm
                {...scope}
                part="follow-up-observation"
                button="Guardar observación"
              >
                <input type="hidden" name="followUpId" value={followUpId} />
                <input type="hidden" name="moment" value={moment} />
                {locationSupport !== undefined && (
                  <>
                    <input
                      type="hidden"
                      name="previousLocationSupport"
                      value={locationSupport ?? ""}
                    />
                    <label>
                      {syllables
                        ? "Cómo distinguió las sílabas"
                        : "Cómo encontró la pista"}
                      <select
                        key={locationSupport}
                        name="locationSupport"
                        defaultValue={locationSupport ?? ""}
                      >
                        <option value="">Sin observación</option>
                        {Object.entries(locationOptions).map(
                          ([value, text]) => (
                            <option key={value} value={value}>
                              {text}
                            </option>
                          ),
                        )}
                      </select>
                    </label>
                  </>
                )}
                <input
                  type="hidden"
                  name="previousSupport"
                  value={support ?? ""}
                />
                <label>
                  {syllables
                    ? "Cómo juntó las sílabas"
                    : "Cómo explicó su respuesta"}
                  <select
                    key={support}
                    name="support"
                    defaultValue={support ?? ""}
                  >
                    <option value="">Sin observación</option>
                    {Object.entries(explanationOptions).map(([value, text]) => (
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
