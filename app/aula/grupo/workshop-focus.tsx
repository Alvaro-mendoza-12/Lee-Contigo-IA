import Link from "next/link";
import { stages } from "@/lib/learning";
import type { GroupWorkshopFocus } from "@/lib/group-pathway";
import { workshopCriteria, workshopLesson } from "@/lib/literacy-workshop";
import { observationLabels } from "@/lib/weekly-plan";
import { GroupAssignmentForm } from "./form";
import routeStyles from "../ruta/ruta.module.css";
import styles from "./grupo.module.css";

export function WorkshopFocus({
  workspaceId,
  groupId,
  focus,
  editable,
}: {
  workspaceId: string;
  groupId: string;
  focus: GroupWorkshopFocus;
  editable: boolean;
}) {
  const { stage, variant, skill, readers } = focus;
  const source = workshopLesson(stage, variant);
  const nextVariant = variant === "primera" ? "nuevo" : "primera";
  const next = workshopLesson(stage, nextVariant);
  const completeMessage = `Todos los lectores de esta etapa ya tienen «${next.title}».`;
  const supportOrder = { en_proceso: 0, juntos: 1, independiente: 2 };
  const eligible = readers
    .filter(({ receivedNext }) => !receivedNext)
    .sort(
      (a, b) =>
        (a.support ? supportOrder[a.support] : 3) -
        (b.support ? supportOrder[b.support] : 3),
    );
  const description = ({
    support,
    completed,
    receivedSource,
  }: GroupWorkshopFocus["readers"][number]) => {
    if (support) return observationLabels[support];
    if (completed) return "Sin observar";
    return receivedSource ? "Práctica pendiente" : "Aún no tenía este texto";
  };
  return (
    <section
      id="refuerzo-taller"
      aria-labelledby="refuerzo-taller-titulo"
      className={`${routeStyles.panel} ${styles.focus}`}
    >
      <Link
        href={
          "/aula/grupo?" +
          new URLSearchParams({ espacio: workspaceId, grupo: groupId })
        }
      >
        ← Volver al resumen
      </Link>
      <h2 id="refuerzo-taller-titulo">
        Refuerzo de {workshopCriteria[skill].toLowerCase()}
      </h2>
      <p>
        {stages[stage].name} · Observaciones de «{source.title}»
      </p>
      <h3>Probar con «{next.title}»</h3>
      <p>{next.criteria[skill]}</p>
      <details className={routeStyles.preview}>
        <summary>Leer el texto de la próxima práctica</summary>
        {next.passage.map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}
      </details>
      {readers.length > 0 && editable ? (
        <>
          {eligible.length > 0 && (
            <p>
              Elige a quién enviar el próximo texto. La práctica incluye las
              cuatro habilidades.
            </p>
          )}
          <GroupAssignmentForm
            key={`${workspaceId}:${groupId}:${stage}:${variant}:${skill}`}
            workspaceId={workspaceId}
            groupId={groupId}
            stage={stage}
            kind="workshop"
            choice={nextVariant}
            remaining={eligible.length}
            completeMessage={completeMessage}
            recipients={eligible.map((reader) => ({
              id: reader.id,
              alias: reader.alias,
              description: description(reader),
            }))}
          />
        </>
      ) : (
        <p>
          {!readers.length
            ? "Ya no hay lectores habilitados en esta etapa."
            : eligible.length
              ? "Puedes consultar las observaciones de cada lector."
              : completeMessage}
        </p>
      )}
      {!!readers.length && (
        <details className={routeStyles.preview}>
          <summary>Consultar la evidencia de cada lector</summary>
          <ul className={styles.readerList} role="list">
            {readers.map((reader) => (
              <li key={reader.id}>
                <Link
                  prefetch={false}
                  href={
                    "/aula/semana?" +
                    new URLSearchParams({
                      espacio: workspaceId,
                      perfil: reader.id,
                    }) +
                    "#practicas-taller"
                  }
                >
                  Plan de {reader.alias}
                </Link>
                <span>
                  {description(reader)}
                  {reader.receivedNext && ` · Ya tiene «${next.title}»`}
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
