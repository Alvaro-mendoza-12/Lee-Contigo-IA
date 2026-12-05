import Link from "next/link";
import { stages, type Stage } from "@/lib/learning";
import {
  workshopCriteria,
  workshopCriterionKeys,
  workshopGuideUrl,
  workshopLesson,
  type WorkshopCriterion,
} from "@/lib/literacy-workshop";
import {
  observationLabels,
  weeklySkills,
  type Support,
  type WeeklyReport,
} from "@/lib/weekly-plan";
import { WorkshopAssignmentForm } from "./forms";
import { WorkshopReview } from "./workshop-review";
import styles from "../learning.module.css";
import reportStyles from "./semana.module.css";

const relatedSkill = {
  reading: "evidencia",
  writing: "escritura",
  spelling: "ortografia",
  problem: "problemas",
} as const;
const formatDate = new Intl.DateTimeFormat("es-PE", {
  dateStyle: "medium",
  timeZone: "America/Lima",
});

export function WorkshopPractices({
  report,
  workspaceId,
  profileId,
}: {
  report: WeeklyReport;
  workspaceId: string;
  profileId: string;
}) {
  const reviewAvailable = report.workshopEvidence !== undefined;
  const practices = (report.workshopAssignments ?? []).map((assignment) => {
    const evidence = (report.workshopEvidence ?? []).filter(
      ({ assignmentId }) => assignmentId === assignment.id,
    );
    const observed: Partial<Record<WorkshopCriterion, Support>> =
      Object.fromEntries(
        evidence.map(({ skill, support }) => [skill, support]),
      );
    return {
      ...assignment,
      lesson: workshopLesson(assignment.stage, assignment.variant),
      observed,
      observedCount: evidence.length,
    };
  });
  const completed = practices
    .filter(
      (practice): practice is typeof practice & { completedAt: number } =>
        practice.completedAt !== null,
    )
    .sort((first, second) => second.completedAt - first.completedAt);
  const latest = completed.find(
    (practice) => practice.stage === report.level && practice.observedCount > 0,
  );
  const focus =
    latest &&
    (["en_proceso", "juntos", "independiente"] as const)
      .map((support) =>
        workshopCriterionKeys.find(
          (skill) => latest.observed[skill] === support,
        ),
      )
      .find((skill) => skill !== undefined);
  const nextActivity =
    latest &&
    focus &&
    (latest.observed[focus] === "independiente"
      ? weeklySkills[relatedSkill[focus]].independent
      : weeklySkills[relatedSkill[focus]].together);

  return (
    <section className={styles.card} aria-labelledby="practicas-taller">
      <h2 id="practicas-taller">Prácticas del taller</h2>
      <p>
        {reviewAvailable
          ? "Cuando el lector termine una práctica, registra cuánto apoyo observaste en cada habilidad."
          : "El lector encuentra las prácticas en Mis lecturas y marca cuándo las termina."}
      </p>
      {practices.length ? (
        <ul className={reportStyles.reviewList} role="list">
          {practices.map(
            ({
              id,
              stage,
              variant,
              completedAt,
              observed,
              observedCount,
              lesson,
            }) => (
              <li key={id}>
                <div className={reportStyles.reviewHeading}>
                  <Link
                    href={workshopGuideUrl(stage, variant, {
                      espacio: workspaceId,
                      perfil: profileId,
                    })}
                    aria-label={`Abrir guía de ${lesson.title}`}
                  >
                    {lesson.title}
                  </Link>
                  <span>
                    {completedAt === null
                      ? "Pendiente"
                      : "Marcada como terminada"}
                  </span>
                </div>
                {reviewAvailable &&
                  completedAt !== null &&
                  (report.editable || observedCount > 0) && (
                    <details className={styles.disclosure}>
                      <summary>
                        {report.editable
                          ? "Registrar apoyo"
                          : "Ver apoyo observado"}{" "}
                        · {observedCount} de {workshopCriterionKeys.length}{" "}
                        habilidades
                      </summary>
                      {report.editable ? (
                        <WorkshopReview
                          context={{ workspaceId, profileId, assignmentId: id }}
                          criteria={lesson.criteria}
                          saved={observed}
                        />
                      ) : (
                        <dl className={reportStyles.reviewResults}>
                          {workshopCriterionKeys.map((skill) => (
                            <div key={skill}>
                              <dt>{workshopCriteria[skill]}</dt>
                              <dd>
                                {observed[skill]
                                  ? observationLabels[observed[skill]]
                                  : "Sin observar"}
                              </dd>
                            </div>
                          ))}
                        </dl>
                      )}
                    </details>
                  )}
              </li>
            ),
          )}
        </ul>
      ) : (
        <p>Este lector aún no tiene prácticas del taller asignadas.</p>
      )}
      {latest && focus && nextActivity && (
        <aside
          className={reportStyles.workshopNext}
          aria-label="Próximo paso del taller"
        >
          <p>
            <strong>
              Próximo paso en {workshopCriteria[focus].toLowerCase()}
            </strong>
          </p>
          <p>{nextActivity}</p>
          <p>Observación de «{latest.lesson.title}».</p>
        </aside>
      )}
      {(Object.keys(stages) as Stage[]).map((stage) => {
        const texts = completed
          .filter((practice) => practice.stage === stage)
          .reverse();
        if (
          texts.length !== 2 ||
          !texts.some((practice) => practice.observedCount)
        )
          return null;
        return (
          <details key={stage} className={styles.disclosure}>
            <summary>Comparar dos textos · {stages[stage].name}</summary>
            <div className={reportStyles.observations}>
              {workshopCriterionKeys.map((skill) => (
                <article className={reportStyles.observation} key={skill}>
                  <h3>{workshopCriteria[skill]}</h3>
                  <dl>
                    {texts.map((practice) => {
                      const support = practice.observed[skill];
                      return (
                        <div key={practice.id}>
                          <dt>
                            {practice.lesson.title} ·{" "}
                            {formatDate.format(practice.completedAt)}
                          </dt>
                          <dd>
                            {support
                              ? observationLabels[support]
                              : "Sin observar"}
                          </dd>
                        </div>
                      );
                    })}
                  </dl>
                </article>
              ))}
            </div>
          </details>
        );
      })}
      {!!report.workshopGroup?.progress.length && (
        <details className={styles.disclosure}>
          <summary>Avance del grupo {report.workshopGroup.name}</summary>
          <ul className={reportStyles.assignments}>
            {report.workshopGroup.progress.map(
              ({ stage, variant, assigned, completed }) => (
                <li key={stage + variant}>
                  <strong>{workshopLesson(stage, variant).title}</strong>
                  <span>
                    {completed} de {assigned} marcaron la práctica como
                    terminada
                  </span>
                </li>
              ),
            )}
          </ul>
        </details>
      )}
      {report.editable && (
        <details className={styles.disclosure}>
          <summary>Asignar una práctica del taller</summary>
          <WorkshopAssignmentForm
            workspaceId={workspaceId}
            profileId={profileId}
            level={report.level}
            titles={{
              primera: workshopLesson(report.level, "primera").title,
              nuevo: workshopLesson(report.level, "nuevo").title,
            }}
            initialVariant={
              practices.some(
                ({ stage, variant }) =>
                  stage === report.level && variant === "primera",
              ) &&
              !practices.some(
                ({ stage, variant }) =>
                  stage === report.level && variant === "nuevo",
              )
                ? "nuevo"
                : "primera"
            }
            group={report.workshopGroup}
          />
        </details>
      )}
    </section>
  );
}
