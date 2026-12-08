import Link from "next/link";
import { redirect } from "next/navigation";
import { adultServiceRequest } from "@/lib/workspace-client";
import {
  recentPractice,
  observedConversation,
  observationLabels,
  readingSkills,
  weekLabel,
  weeklySkills,
  workshopObservations,
  type WeeklyReport,
  type Skill,
  type Support,
} from "@/lib/weekly-plan";
import { stages } from "@/lib/learning";
import { workshopGuideUrl } from "@/lib/literacy-workshop";
import { WeeklyForm } from "./forms";
import { WorkshopPractices } from "./workshop-practices";
import { PrintSummary } from "./print-summary";
import { WeeklyTrend } from "./weekly-trend";
import styles from "../learning.module.css";
import reportStyles from "./semana.module.css";

export const metadata = {
  title: "Plan y avance semanal",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

export default async function WeekPage({
  searchParams,
}: {
  searchParams: Promise<{ espacio?: string; perfil?: string }>;
}) {
  const { espacio, perfil } = await searchParams;
  const reply =
    espacio && perfil
      ? await adultServiceRequest("learning", {
          operation: "weekly-report",
          input: { workspaceId: espacio, profileId: perfil },
        })
      : null;
  if (reply?.status === 401) redirect("/cuenta");
  if (!reply?.ok || !espacio || !perfil)
    return (
      <article className={styles.shell}>
        <h1>Plan y avance semanal</h1>
        <p>
          {reply && reply.status >= 500
            ? "No se pudo cargar el plan. Inténtalo de nuevo en unos minutos."
            : "Elige un lector de tu aula para consultar su plan."}
        </p>
        <Link href="/aula">Volver al aula</Link>
      </article>
    );
  const report: WeeklyReport = await reply.json();
  const current = report.weeks[0];
  const practice = recentPractice(report);
  const observed = observedConversation(report);
  const context = {
    workspaceId: espacio,
    profileId: perfil,
    weekId: current.id,
  };
  const prefix = "Semana del " + weekLabel(current.id);
  const count = current.alone + current.hinted + current.review + (current.books ?? 0);
  const printable = Boolean(report.summary?.printable);
  const span = report.weeks.length;
  return (
    <article
      className={styles.shell + " " + reportStyles.summarySheet}
      data-printable={printable || undefined}
    >
      <nav className={styles.nav}>
        <Link href={"/aula?" + new URLSearchParams({ espacio, perfil })}>
          ← Volver al perfil
        </Link>
        <Link href={"/aula/ruta?" + new URLSearchParams({ espacio, perfil })}>
          Ruta individual y próxima lectura
        </Link>
      </nav>
      <header className={styles.header}>
        <h1>La semana de {report.alias}</h1>
        <p>
          {prefix} · {stages[report.level].name}
        </p>
        {printable && <PrintSummary />}
      </header>
      <section className={styles.card}>
        <h2>Lo que practicó</h2>
        <p>
          {count === 0
            ? "Todavía no hay actividades terminadas esta semana."
            : count === 1
              ? "Terminó una actividad esta semana."
              : "Terminó " + count + " actividades esta semana."}
          {current.target
            ? " La meta acordada es " +
              current.target +
              (current.target === 1 ? " actividad." : " actividades.")
            : ""}
        </p>
        <p>
          La meta cuenta los libros y las actividades de lectura terminados.
          Las prácticas del taller y tus observaciones aparecen más abajo.
        </p>
        {report.editable && (
          <details className={styles.disclosure}>
            <summary>
              {current.target
                ? "Cambiar la meta semanal"
                : "Elegir una meta semanal"}
            </summary>
            <WeeklyForm {...context} part="target" label="Guardar meta">
              <label>
                Actividades para esta semana
                <select name="target" defaultValue={current.target ?? ""}>
                  <option value="">Sin meta</option>
                  {[1, 2, 3, 4, 5].map((x) => (
                    <option key={x} value={x}>
                      {x}
                    </option>
                  ))}
                </select>
              </label>
            </WeeklyForm>
          </details>
        )}
      </section>
      <section className={styles.card}>
        <h2>Una conversación para la próxima lectura</h2>
        <p>{practice.evidence}</p>
        <p>
          <strong>{practice.label}</strong>
        </p>
        <blockquote className={reportStyles.question}>
          {practice.question}
        </blockquote>
        <p>{practice.activity}</p>
        {observed && (
          <section>
            <h3>A partir de la observación del adulto</h3>
            <p>
              Semana del {observed.week} · {observed.label} ·{" "}
              {observationLabels[observed.support]}.
            </p>
            <p>{observed.activity}</p>
          </section>
        )}
        {report.editable && (
          <details className={styles.disclosure}>
            <summary>Registrar lo observado al leer juntos</summary>
            <p>
              Escoge una habilidad que hayan practicado. Puedes corregir o
              quitar tu observación durante esta semana.
            </p>
            {readingSkills.map((skill) => {
              const existing = current.observations.find(
                (o) => o.skill === skill,
              );
              return (
                <details key={skill} className={styles.disclosure}>
                  <summary>{weeklySkills[skill].label}</summary>
                  <ObservationForm
                    context={context}
                    skill={skill}
                    current={existing?.support}
                  />
                </details>
              );
            })}
          </details>
        )}
      </section>
      {report.workshopAssignments && (
        <WorkshopPractices
          report={report}
          workspaceId={espacio}
          profileId={perfil}
        />
      )}
      <section
        id="observaciones-del-taller"
        className={styles.card}
        aria-labelledby="taller-del-lector"
      >
        <h2 id="taller-del-lector">Observaciones de otras actividades</h2>
        <p>
          Anota lo que observaste durante la semana al escribir, revisar la
          ortografía o resolver un problema, por ejemplo en el cuaderno.
        </p>
        <Link
          href={workshopGuideUrl(report.level, "primera", { espacio, perfil })}
        >
          Abrir el taller y su guía
        </Link>
        <p>
          <Link
            href={workshopGuideUrl(report.level, "nuevo", { espacio, perfil })}
          >
            Usar otro texto de la misma etapa
          </Link>
        </p>
        <div className={reportStyles.observations}>
          {workshopObservations(report).map(
            ({ skill, latest, previous, next }) => (
              <article
                className={reportStyles.observation}
                key={skill}
                aria-labelledby={"observacion-" + skill}
              >
                <h3 id={"observacion-" + skill}>{weeklySkills[skill].label}</h3>
                {latest ? (
                  <dl>
                    <div>
                      <dt>Última · {weekLabel(latest.weekId)}</dt>
                      <dd>{observationLabels[latest.support]}</dd>
                    </div>
                    {previous && (
                      <div>
                        <dt>Anterior · {weekLabel(previous.weekId)}</dt>
                        <dd>{observationLabels[previous.support]}</dd>
                      </div>
                    )}
                  </dl>
                ) : (
                  <p>Sin observaciones recientes.</p>
                )}
                <p>
                  <strong>Para la próxima práctica.</strong> {next}
                </p>
                {report.editable && (
                  <details className={styles.disclosure}>
                    <summary>Registrar esta semana</summary>
                    <p>{weeklySkills[skill].question}</p>
                    <ObservationForm
                      context={context}
                      skill={skill}
                      current={
                        latest?.weekId === current.id
                          ? latest.support
                          : undefined
                      }
                    />
                  </details>
                )}
              </article>
            ),
          )}
        </div>
      </section>
      <section className={styles.card}>
        <h2>
          {span === 4 ? "Últimas cuatro semanas" : "Últimas " + span + " semanas"}
        </h2>
        <p>
          Las semanas empiezan el lunes, según la hora de Perú. Los libros
          terminados se muestran aparte de las respuestas.
        </p>
        {report.summary && !printable && (
          <p className={reportStyles.planNote} data-testid="history-plan-note">
            Este espacio conserva las últimas {span} semanas. Individual,
            Familia y Colegio conservan 12 e incluyen este resumen para
            imprimir o guardar en PDF y llevarlo a una reunión.{" "}
            <Link href="/planes#funciones">Comparar planes</Link>
          </p>
        )}
        <WeeklyTrend weeks={report.weeks} />
        <div className={reportStyles.history}>
          {report.weeks.map((row) => (
            <section key={row.id} className={reportStyles.week}>
              <h3>Semana del {weekLabel(row.id)}</h3>
              <dl>
                <div>
                  <dt>Al primer intento</dt>
                  <dd>{row.alone}</dd>
                </div>
                <div>
                  <dt>Después de una pista</dt>
                  <dd>{row.hinted}</dd>
                </div>
                <div>
                  <dt>Para volver a conversar</dt>
                  <dd>{row.review}</dd>
                </div>
                {!!row.books && <div><dt>Libros terminados</dt><dd>{row.books}</dd></div>}
              </dl>
              {row.target && <p>Meta acordada: {row.target}</p>}
              {row.minutes !== undefined && (
                <p>
                  Tiempo de lectura observado por el adulto: {row.minutes} min.
                </p>
              )}
              {row.observations.length > 0 && (
                <ul>
                  {row.observations.map((o) => (
                    <li key={o.skill}>
                      {weeklySkills[o.skill].label} ·{" "}
                      {observationLabels[o.support]}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}
        </div>
      </section>
    </article>
  );
}

function ObservationForm({
  context,
  skill,
  current,
}: {
  context: { workspaceId: string; profileId: string; weekId: string };
  skill: Skill;
  current?: Support;
}) {
  return (
    <WeeklyForm {...context} part="observation" label="Guardar observación">
      <input type="hidden" name="skill" value={skill} />
      <label>
        Qué observaste
        <select name="support" defaultValue={current ?? ""}>
          <option value="">Sin observación</option>
          {Object.entries(observationLabels).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </label>
    </WeeklyForm>
  );
}
