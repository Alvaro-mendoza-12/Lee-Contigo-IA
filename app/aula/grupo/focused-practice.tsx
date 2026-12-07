import Link from "next/link";
import { redirect } from "next/navigation";
import { stages } from "@/lib/learning";
import type { GroupReadingFocus } from "@/lib/group-pathway";
import { readingDate, skillTitle, teaching } from "@/lib/reader-path";
import { observationLabels } from "@/lib/weekly-plan";
import {
  nextFollowUpPractice,
  observationFocus,
  observationFocusLabels,
  syllableFocusLabels,
  type ObservationFocus,
} from "@/lib/follow-up-observation";
import {
  modeNames,
  pathwayCatalog,
} from "@/servidor-cuentas/pathway-catalog.mjs";
import { ActivityPreview } from "../ruta/overview";
import routeStyles from "../ruta/ruta.module.css";
import { GroupAssignmentForm } from "./form";
import styles from "./grupo.module.css";

const outcomes = {
  modelo: "Necesitó apoyo en dos lecturas",
  practica: "Resultados variados",
  reto: "Dos al primer intento",
  insufficient: "Por observar",
} satisfies Record<GroupReadingFocus["readers"][number]["outcome"], string>;

export function FocusedPractice({
  workspaceId,
  groupId,
  focus,
  choice,
  supportFilter,
  days,
  editable,
  activityKeys,
}: {
  workspaceId: string;
  groupId: string;
  focus: GroupReadingFocus;
  choice?: string;
  supportFilter?: string;
  days: number;
  editable: boolean;
  activityKeys: string[];
}) {
  const { stage, skill, readers } = focus;
  const syllables = skill === "sonidos";
  const focusLabels = syllables ? syllableFocusLabels : observationFocusLabels;
  const observations = readers.map((reader) => ({
    ...reader,
    support: observationFocus(
      reader.observation?.location,
      reader.observation?.explanation,
    ),
  }));
  const hasObservations = observations.some(({ observation }) => observation);
  const filter =
    typeof supportFilter === "string" &&
    Object.hasOwn(observationFocusLabels, supportFilter)
      ? (supportFilter as ObservationFocus)
      : undefined;
  const selectedReaders = filter
    ? observations.filter(({ support }) => support === filter)
    : observations;
  const available = pathwayCatalog.filter(({ key }) =>
    activityKeys.includes(key),
  );
  const preferredMode =
    filter === "localizar" ||
    (!filter && readers.some(({ outcome }) => outcome === "modelo"))
      ? "modelo"
      : "practica";
  const item =
    available.find(({ key }) => key === choice) ??
    available.find(
      ({ key, mode }) =>
        mode === preferredMode &&
        selectedReaders.some(({ assigned }) => !assigned.includes(key)),
    ) ??
    available.find(({ key }) =>
      selectedReaders.some(({ assigned }) => !assigned.includes(key)),
    ) ??
    available[0];
  const recipients = item
    ? selectedReaders
        .filter(({ assigned }) => !assigned.includes(item.key))
        .map(({ id, alias, outcome, observation, support }) => ({
          id,
          alias,
          description: observation ? focusLabels[support] : outcomes[outcome],
        }))
    : [];
  const context = { espacio: workspaceId, grupo: groupId };
  const focusUrl = (
    query: { apoyo?: ObservationFocus; lectura?: string } = {},
  ) =>
    "/aula/grupo?" +
    new URLSearchParams({
      ...context,
      etapa: stage,
      habilidad: skill,
      ...query,
    }) +
    "#refuerzo";
  if (selectedReaders.length && item && choice !== item.key) {
    redirect(focusUrl({ lectura: item.key, ...(filter && { apoyo: filter }) }));
  }
  return (
    <section
      id="refuerzo"
      aria-labelledby="refuerzo-titulo"
      className={`${routeStyles.panel} ${styles.focus}`}
    >
      <Link href={"/aula/grupo?" + new URLSearchParams(context)}>
        ← Volver al resumen
      </Link>
      <h2 id="refuerzo-titulo">
        Refuerzo de {skillTitle(skill).toLowerCase()}
      </h2>
      <p>
        {stages[stage].name} · {teaching[skill].cue}
      </p>
      {readers.length ? (
        <>
          {(hasObservations || filter) && (
            <nav aria-label="Filtrar por apoyo observado">
              <ul className={styles.supportFilters}>
                <li>
                  <Link
                    prefetch={false}
                    href={focusUrl()}
                    aria-current={!filter ? "true" : undefined}
                  >
                    Todos · {readers.length}
                  </Link>
                </li>
                {(Object.keys(focusLabels) as ObservationFocus[]).map(
                  (support) => {
                    const count = observations.filter(
                      (row) => row.support === support,
                    ).length;
                    return (
                      (count > 0 || support === filter) && (
                        <li key={support}>
                          <Link
                            prefetch={false}
                            href={focusUrl({ apoyo: support })}
                            aria-current={
                              support === filter ? "true" : undefined
                            }
                          >
                            {focusLabels[support]} · {count}
                          </Link>
                        </li>
                      )
                    );
                  },
                )}
              </ul>
              <p>
                Se muestra la última lectura con marcas de los últimos {days}{" "}
                días.
              </p>
            </nav>
          )}
          {selectedReaders.length > 0 && (
            <details className={routeStyles.preview}>
              <summary>Ver lectores y su evidencia</summary>
              <ul className={styles.readerList}>
                {selectedReaders.map(
                  ({ id, alias, outcome, observation, support }) => (
                    <li key={id}>
                      <Link
                        prefetch={false}
                        href={
                          "/aula/ruta?" +
                          new URLSearchParams({
                            espacio: workspaceId,
                            perfil: id,
                          }) +
                          (observation ? "#lecturas-seguimiento" : "")
                        }
                      >
                        Ruta de {alias}
                      </Link>
                      <span className={styles.outcome}>
                        Respuestas en ejercicios · {outcomes[outcome]}
                      </span>
                      {observation && (
                        <div className={styles.readerEvidence}>
                          <p>
                            <strong>{focusLabels[support]}</strong> ·{" "}
                            {observation.title} ·{" "}
                            {readingDate(observation.completedAt)}
                          </p>
                          <dl className={styles.counts}>
                            <div>
                              <dt>{focusLabels.localizar}</dt>
                              <dd>
                                {observation.location
                                  ? observationLabels[observation.location]
                                  : "Por observar"}
                              </dd>
                            </div>
                            <div>
                              <dt>{focusLabels.explicar}</dt>
                              <dd>
                                {observation.explanation
                                  ? observationLabels[observation.explanation]
                                  : "Por observar"}
                              </dd>
                            </div>
                          </dl>
                          <p>
                            {nextFollowUpPractice(
                              observation.location,
                              observation.explanation,
                              syllables,
                            )}
                          </p>
                        </div>
                      )}
                    </li>
                  ),
                )}
              </ul>
            </details>
          )}
          {selectedReaders.length === 0 ? (
            <p>Ningún lector del grupo tiene este apoyo registrado.</p>
          ) : item ? (
            <>
              <h3>Elegir lectura</h3>
              <ul className={styles.readingOptions}>
                {available.map(({ key, title, mode }) => (
                  <li key={key}>
                    <Link
                      prefetch={false}
                      aria-current={item.key === key ? "true" : undefined}
                      href={focusUrl({
                        lectura: key,
                        ...(filter && { apoyo: filter }),
                      })}
                    >
                      {title}
                      <small className={styles.outcome}>
                        {modeNames[mode as keyof typeof modeNames]}
                      </small>
                    </Link>
                  </li>
                ))}
              </ul>
              <ActivityPreview
                key={`${filter ?? "todos"}-${item.key}`}
                item={item}
              >
                {editable && (
                  <GroupAssignmentForm
                    workspaceId={workspaceId}
                    groupId={groupId}
                    stage={stage}
                    kind="reading"
                    choice={item.key}
                    remaining={recipients.length}
                    completeMessage={`Todos los lectores de esta selección ya tienen «${item.title}».`}
                    recipients={recipients}
                  />
                )}
              </ActivityPreview>
              {recipients.length === 0 && available.length > 1 && (
                <p>Elige otra lectura o vuelve al resumen del grupo.</p>
              )}
              <p>{teaching[skill].check}</p>
            </>
          ) : (
            <p>Esta habilidad no tiene lecturas disponibles para asignar.</p>
          )}
        </>
      ) : (
        <p>El grupo ya no tiene lectores habilitados en esta etapa.</p>
      )}
    </section>
  );
}
