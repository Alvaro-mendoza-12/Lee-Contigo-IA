import Link from "next/link";
import { stages } from "@/lib/learning";
import type { GroupReadingFocus } from "@/lib/group-pathway";
import { skillTitle, teaching } from "@/lib/reader-path";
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
  editable,
  activityKeys,
}: {
  workspaceId: string;
  groupId: string;
  focus: GroupReadingFocus;
  choice?: string;
  editable: boolean;
  activityKeys: string[];
}) {
  const { stage, skill, readers } = focus;
  const available = pathwayCatalog.filter(({ key }) =>
    activityKeys.includes(key),
  );
  const preferredMode = readers.some(({ outcome }) => outcome === "modelo")
    ? "modelo"
    : "practica";
  const item =
    available.find(({ key }) => key === choice) ??
    available.find(
      ({ key, mode }) =>
        mode === preferredMode &&
        readers.some(({ assigned }) => !assigned.includes(key)),
    ) ??
    available.find(({ key }) =>
      readers.some(({ assigned }) => !assigned.includes(key)),
    ) ??
    available[0];
  const recipients = item
    ? readers
        .filter(({ assigned }) => !assigned.includes(item.key))
        .map(({ id, alias, outcome }) => ({
          id,
          alias,
          description: outcomes[outcome],
        }))
    : [];
  const context = { espacio: workspaceId, grupo: groupId };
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
          <details className={routeStyles.preview}>
            <summary>Ver lectores y su evidencia</summary>
            <ul className={styles.readerList}>
              {readers.map(({ id, alias, outcome }) => (
                <li key={id}>
                  <Link
                    prefetch={false}
                    href={
                      "/aula/ruta?" +
                      new URLSearchParams({ espacio: workspaceId, perfil: id })
                    }
                  >
                    Ruta de {alias}
                  </Link>
                  <span>{outcomes[outcome]}</span>
                </li>
              ))}
            </ul>
          </details>
          {item ? (
            <>
              <h3>Elegir lectura</h3>
              <ul className={styles.readingOptions}>
                {available.map(({ key, title, mode }) => (
                  <li key={key}>
                    <Link
                      prefetch={false}
                      aria-current={item.key === key ? "true" : undefined}
                      href={
                        "/aula/grupo?" +
                        new URLSearchParams({
                          ...context,
                          etapa: stage,
                          habilidad: skill,
                          lectura: key,
                        }) +
                        "#refuerzo"
                      }
                    >
                      {title}
                      <small className={styles.outcome}>
                        {modeNames[mode as keyof typeof modeNames]}
                      </small>
                    </Link>
                  </li>
                ))}
              </ul>
              <ActivityPreview key={item.key} item={item}>
                {editable && (
                  <GroupAssignmentForm
                    workspaceId={workspaceId}
                    groupId={groupId}
                    stage={stage}
                    kind="reading"
                    choice={item.key}
                    remaining={recipients.length}
                    recipients={recipients}
                  />
                )}
              </ActivityPreview>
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
