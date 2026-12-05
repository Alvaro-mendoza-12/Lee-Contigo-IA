import Link from "next/link";
import { redirect } from "next/navigation";
import { adultServiceRequest } from "@/lib/workspace-client";
import { stages, type Stage } from "@/lib/learning";
import { skillTitle, teaching } from "@/lib/reader-path";
import { workshopCriteria, workshopLesson } from "@/lib/literacy-workshop";
import { weeklySkills } from "@/lib/weekly-plan";
import type { GroupReadingReport } from "@/lib/group-pathway";
import {
  modeNames,
  pathwayCatalog,
  stageSkills,
} from "@/servidor-cuentas/pathway-catalog.mjs";
import { ActivityPreview } from "../ruta/overview";
import { GroupAssignmentForm } from "./form";
import { FocusedPractice } from "./focused-practice";
import { WorkshopFocus } from "./workshop-focus";
import routeStyles from "../ruta/ruta.module.css";
import styles from "./grupo.module.css";

export const metadata = {
  title: "Habilidades del grupo",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

export default async function GroupReadingPage({
  searchParams,
}: {
  searchParams: Promise<{
    espacio?: string;
    grupo?: string;
    etapa?: string;
    habilidad?: string;
    lectura?: string;
    apoyo?: string;
    practica?: string;
    criterio?: string;
  }>;
}) {
  const {
    espacio,
    grupo,
    etapa,
    habilidad,
    lectura,
    apoyo,
    practica,
    criterio,
  } = await searchParams;
  if (typeof espacio !== "string" || typeof grupo !== "string")
    redirect("/aula");
  const workshopFocus =
    typeof etapa === "string" &&
    Object.hasOwn(stages, etapa) &&
    (practica === "primera" || practica === "nuevo") &&
    typeof criterio === "string" &&
    Object.hasOwn(workshopCriteria, criterio)
      ? { stage: etapa, variant: practica, skill: criterio }
      : null;
  const response = await adultServiceRequest("learning", {
    operation: "group-path-report",
    input: {
      workspaceId: espacio,
      groupId: grupo,
      ...(workshopFocus
        ? { workshopFocus }
        : typeof etapa === "string" &&
          typeof habilidad === "string" &&
          Object.hasOwn(stageSkills, etapa) &&
          stageSkills[etapa as Stage].some((skill) => skill === habilidad) && {
            focus: { stage: etapa, skill: habilidad },
          }),
    },
  });
  if (response.status === 401) redirect("/cuenta");
  if (!response.ok)
    return (
      <div className={routeStyles.page}>
        <h1>Habilidades del grupo</h1>
        <p>
          {response.status >= 500
            ? "No pudimos cargar el resumen. Inténtalo de nuevo en un momento."
            : "Elige un grupo a tu cargo para consultar sus habilidades."}
        </p>
        <Link href="/aula">Volver al aula</Link>
      </div>
    );

  const report: GroupReadingReport = await response.json();
  const formScope = { workspaceId: espacio, groupId: report.group.id };
  const readers = report.stages.reduce((total, row) => total + row.readers, 0);
  const directory = "/aula?" + new URLSearchParams({ espacio, grupo });
  return (
    <div className={routeStyles.page}>
      <nav className={routeStyles.nav} aria-label="Navegación del grupo">
        <Link href={directory + "#lectores"}>← Volver al aula</Link>
        <Link href={directory + "#directorio-lectores"}>
          Ver perfiles del grupo
        </Link>
        <Link href={"/aula/piloto?" + new URLSearchParams({ espacio, grupo })}>
          Fichas para observar el aprendizaje
        </Link>
      </nav>
      <header className={routeStyles.header}>
        <h1>Habilidades de {report.group.name}</h1>
        <p>
          {report.group.course} ·{" "}
          {readers === 1 ? "1 lector activo" : `${readers} lectores activos`}
        </p>
      </header>
      {!report.editable && (
        <p>El plan está en pausa. Puedes consultar el resumen guardado.</p>
      )}
      {report.focus && (
        <FocusedPractice
          {...formScope}
          focus={report.focus}
          choice={lectura}
          supportFilter={apoyo}
          days={report.days}
          editable={report.editable}
          activityKeys={
            report.stages
              .find(({ stage }) => stage === report.focus?.stage)
              ?.skills.find(({ skill }) => skill === report.focus?.skill)
              ?.activities.map(({ key }) => key) ?? []
          }
        />
      )}
      {report.workshopFocus && (
        <WorkshopFocus
          {...formScope}
          focus={report.workshopFocus}
          editable={report.editable}
        />
      )}
      {readers === 0 ? (
        <section className={routeStyles.panel}>
          <h2>El grupo aún no tiene lectores habilitados</h2>
          <Link href={directory + "#lectores"}>Abrir el aula</Link>
        </section>
      ) : (
        <>
          <p>
            La lectura se resume con las dos actividades distintas más recientes
            de cada habilidad en {report.days} días. Con una actividad o
            ninguna, el lector queda por observar. Cada ejercicio se envía a los
            lectores habilitados de la etapa indicada.
          </p>
          {report.stages.map(
            ({ stage, readers: total, skills, observations, workshops }) => (
              <section
                className={routeStyles.panel}
                key={stage}
                aria-labelledby={"etapa-" + stage}
              >
                <h2 id={"etapa-" + stage}>{stages[stage].name}</h2>
                <p>
                  {total === 1
                    ? "1 lector en esta etapa"
                    : `${total} lectores en esta etapa`}
                </p>
                <div className={styles.skills}>
                  {skills.map(
                    ({
                      skill,
                      modelo,
                      practica,
                      reto,
                      insufficient,
                      activities,
                    }) => {
                      const available = activities.flatMap((progress) => {
                        const item = pathwayCatalog.find(
                          ({ key }) => key === progress.key,
                        );
                        return item
                          ? [{ item, assigned: progress.assigned }]
                          : [];
                      });
                      const preferredMode = modelo ? "modelo" : "practica";
                      available.sort(
                        (a, b) =>
                          Number(a.assigned === total) -
                            Number(b.assigned === total) ||
                          Number(b.item.mode === preferredMode) -
                            Number(a.item.mode === preferredMode),
                      );
                      return (
                        <article
                          className={styles.skill}
                          key={skill}
                          aria-labelledby={"habilidad-" + skill}
                        >
                          <h3 id={"habilidad-" + skill}>{skillTitle(skill)}</h3>
                          <OutcomeCounts
                            rows={[
                              ["Necesitaron apoyo", modelo],
                              ["Resultados variados", practica],
                              ["Dos al primer intento", reto],
                              ["Por observar", insufficient],
                            ]}
                          />
                          <p>
                            {modelo
                              ? teaching[skill].cue
                              : teaching[skill].check}
                          </p>
                          <Link
                            prefetch={false}
                            href={
                              "/aula/grupo?" +
                              new URLSearchParams({
                                espacio,
                                grupo,
                                etapa: stage,
                                habilidad: skill,
                                ...(available[0] && {
                                  lectura: available[0].item.key,
                                }),
                              }) +
                              "#refuerzo"
                            }
                            className={styles.focusLink}
                          >
                            Preparar un refuerzo
                            <span className="sr-only">
                              {" "}
                              de {skillTitle(skill).toLowerCase()}
                            </span>
                          </Link>
                          {!!available.length && (
                            <details className={routeStyles.preview}>
                              <summary>
                                Elegir ejercicio de{" "}
                                {skillTitle(skill).toLowerCase()}
                              </summary>
                              <div className={styles.choices}>
                                {available.map(({ item, assigned }) => (
                                  <div key={item.key}>
                                    <p>
                                      {
                                        modeNames[
                                          item.mode as keyof typeof modeNames
                                        ]
                                      }{" "}
                                      · {assigned} de {total} ya lo tienen
                                    </p>
                                    <ActivityPreview item={item}>
                                      {report.editable && (
                                        <GroupAssignmentForm
                                          {...formScope}
                                          stage={stage}
                                          kind="reading"
                                          choice={item.key}
                                          remaining={total - assigned}
                                        />
                                      )}
                                    </ActivityPreview>
                                  </div>
                                ))}
                              </div>
                            </details>
                          )}
                        </article>
                      );
                    },
                  )}
                </div>
                <details
                  className={`${routeStyles.preview} ${styles.workshop}`}
                >
                  <summary>
                    Escritura, ortografía y resolución de problemas
                  </summary>
                  <p>
                    Estas son las observaciones semanales de otras actividades,
                    como el trabajo en cuaderno. Más abajo puedes consultar las
                    de cada texto del taller.
                  </p>
                  <div className={styles.skills}>
                    {observations.map((row) => (
                      <div className={styles.skill} key={row.skill}>
                        <h3>{weeklySkills[row.skill].label}</h3>
                        <OutcomeCounts
                          rows={[
                            ["Siguen practicando", row.en_proceso],
                            ["Lo hicieron con ayuda", row.juntos],
                            ["Lo hicieron por su cuenta", row.independiente],
                            ["Sin observación", row.insufficient],
                          ]}
                        />
                      </div>
                    ))}
                  </div>
                  <h3>Prácticas del taller</h3>
                  <p>
                    El lector marca cuando termina. Su acompañante registra cómo
                    le fue.
                  </p>
                  <div className={styles.choices}>
                    {(["primera", "nuevo"] as const).map((variant) => {
                      const lesson = workshopLesson(stage, variant);
                      const activity = workshops.find(
                        (item) => item.variant === variant,
                      );
                      return (
                        <details className={routeStyles.preview} key={variant}>
                          <summary>Revisar «{lesson.title}»</summary>
                          <p>
                            {activity?.completed ?? 0} de{" "}
                            {activity?.assigned ?? 0} asignados marcaron la
                            práctica como terminada.
                          </p>
                          {lesson.passage.map((paragraph) => (
                            <p key={paragraph}>{paragraph}</p>
                          ))}
                          <p>{lesson.writing.prompt}</p>
                          {activity?.completed && activity.evidence?.length ? (
                            <details className={routeStyles.preview}>
                              <summary>
                                Ver apoyo observado en este texto
                              </summary>
                              <p>
                                Entre quienes lo terminaron, se muestran las
                                observaciones registradas en los últimos{" "}
                                {report.days} días.
                              </p>
                              <div className={styles.skills}>
                                {activity.evidence?.map((evidence) => (
                                  <article
                                    className={styles.skill}
                                    key={evidence.skill}
                                  >
                                    <h4>{workshopCriteria[evidence.skill]}</h4>
                                    <OutcomeCounts
                                      rows={[
                                        [
                                          "Siguen practicando",
                                          evidence.en_proceso,
                                        ],
                                        ["Con ayuda", evidence.juntos],
                                        [
                                          "Por su cuenta",
                                          evidence.independiente,
                                        ],
                                        ["Sin observar", evidence.insufficient],
                                      ]}
                                    />
                                    {evidence.insufficient <
                                      activity.completed && (
                                      <Link
                                        prefetch={false}
                                        className={styles.focusLink}
                                        href={
                                          "/aula/grupo?" +
                                          new URLSearchParams({
                                            espacio,
                                            grupo,
                                            etapa: stage,
                                            practica: variant,
                                            criterio: evidence.skill,
                                          }) +
                                          "#refuerzo-taller"
                                        }
                                      >
                                        Preparar refuerzo de{" "}
                                        {workshopCriteria[
                                          evidence.skill
                                        ].toLowerCase()}
                                      </Link>
                                    )}
                                  </article>
                                ))}
                              </div>
                            </details>
                          ) : null}
                          {report.editable && (
                            <GroupAssignmentForm
                              {...formScope}
                              stage={stage}
                              kind="workshop"
                              choice={variant}
                              remaining={total - (activity?.assigned ?? 0)}
                            />
                          )}
                        </details>
                      );
                    })}
                  </div>
                </details>
              </section>
            ),
          )}
        </>
      )}
    </div>
  );
}

function OutcomeCounts({ rows }: { rows: [label: string, count: number][] }) {
  return (
    <dl className={styles.counts}>
      {rows.map(([label, count]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{count}</dd>
        </div>
      ))}
    </dl>
  );
}
