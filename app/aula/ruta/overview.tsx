import { BookOpen, Clock3, Flag, Sprout } from "lucide-react";
import { stages } from "@/lib/learning";
import { observationLabels, weekLabel, weeklySkills } from "@/lib/weekly-plan";
import {
  individualPath,
  outcome,
  readingDate,
  skillTitle,
  type PathReport,
  type CatalogItem,
  type ReadingAnswerTrace,
  type PathHistoryRow,
} from "@/lib/reader-path";
import {
  modeNames,
  pathwayCatalog,
} from "@/servidor-cuentas/pathway-catalog.mjs";
import type { ReactNode } from "react";
import styles from "./ruta.module.css";

export function ActivityPreview({
  item,
  label,
  children,
}: {
  item: CatalogItem;
  label?: string;
  children?: ReactNode;
}) {
  return (
    <details className={styles.preview}>
      <summary>{label ?? `Revisar «${item.title}»`}</summary>
      <p>{item.passage}</p>
      <strong>{item.question}</strong>
      <ol>
        {item.choices.map((choice: string, i: number) => (
          <li key={choice}>
            {choice}
            {i === item.correct ? " · respuesta esperada" : ""}
          </li>
        ))}
      </ol>
      <p>
        <b>Pista para el segundo intento.</b> {item.hint}
      </p>
      <p>
        <b>Después de leer.</b> {item.extension}
      </p>
      {children}
    </details>
  );
}
export function PathOverview({
  report,
  assign,
  schedule,
}: {
  report: PathReport;
  assign?: (item: CatalogItem) => ReactNode;
  schedule?: (row: PathHistoryRow) => ReactNode;
}) {
  const { signal, signals, next, basis, support, teaching } =
    individualPath(report);
  const observation = report.observation;
  return (
    <>
      <header className={styles.header}>
        <div>
          <Sprout aria-hidden="true" />
          <h1>La ruta de {report.alias}</h1>
          <p>
            {stages[report.level].name} ·{" "}
            {report.preferences.interest
              ? "Interés elegido: " + report.preferences.interest
              : "Interés por elegir"}
          </p>
        </div>
      </header>
      <div className={styles.metrics}>
        <div>
          <Flag aria-hidden="true" />
          <strong>{report.target ?? "Sin meta"}</strong>
          <span>Actividades previstas esta semana</span>
        </div>
        <div>
          <Clock3 aria-hidden="true" />
          <strong>
            {report.minutes === null ? "Sin registro" : report.minutes + " min"}
          </strong>
          <span>Lectura observada por el adulto esta semana</span>
        </div>
        <div>
          <BookOpen aria-hidden="true" />
          <strong>
            {report.preferences.focus === signal.skill
              ? skillTitle(signal.skill)
              : "Según las respuestas"}
          </strong>
          <span>Objetivo de práctica acordado</span>
        </div>
      </div>
      <section className={styles.recommend}>
        <h2>Próxima práctica</h2>
        <p className={styles.subtitle}>
          {skillTitle(signal.skill)} · {modeNames[signal.mode]}
        </p>
        <p>{basis}</p>
        {signal.repeatedChoice && (
          <p>
            <strong>
              Lo que se repitió en {signal.repeatedChoice.count} lecturas.
            </strong>{" "}
            {signal.repeatedChoice.finding}
          </p>
        )}
        {next ? (
          <>
            <h3>{next.title}</h3>
            <p>
              {next.genre} · {next.topic} ·{" "}
              {modeNames[next.mode as keyof typeof modeNames]}
            </p>
            <ActivityPreview item={next}>{assign?.(next)}</ActivityPreview>
          </>
        ) : (
          <p>
            Ya se asignaron o retiraron las lecturas disponibles para esta
            práctica. Revisa una lectura anterior con otra pregunta o prepara un
            fragmento nuevo para esta habilidad en el aula.
          </p>
        )}
        <dl className={styles.teaching}>
          <div>
            <dt>Qué hacer juntos</dt>
            <dd>
              {signal.repeatedChoice?.cue ?? teaching.cue} {support}
            </dd>
          </div>
          <div>
            <dt>Qué observar en otro texto</dt>
            <dd>{teaching.check}</dd>
          </div>
        </dl>
        {assign && <a href="#biblioteca">Elegir otro texto de la colección</a>}
      </section>
      <section className={styles.panel}>
        <h2>Lo que muestran las respuestas</h2>
        <p>
          Se consideran hasta tres textos originales distintos por habilidad de
          los últimos 28 días. Las pistas y las conversaciones orientan la
          próxima práctica. El adulto decide el nivel.
        </p>
        <div className={styles.signals}>
          {signals.map((s) => (
            <div key={s.skill}>
              <h3>{skillTitle(s.skill)}</h3>
              <p>
                {s.recent.length
                  ? s.alone +
                    " al primer intento · " +
                    s.withHint +
                    " con pista · " +
                    s.review +
                    " para conversar"
                  : "Aún sin respuestas recientes"}
              </p>
              {!!s.recent.length && (
                <details className={styles.preview}>
                  <summary>Ver preguntas y resultados</summary>
                  <ol className={styles.evidence}>
                    {s.recent.map(({ item, result, day }) => (
                      <li key={item.key}>
                        <strong>{item.title}</strong>
                        <span>
                          {day} · {outcome(result)}
                        </span>
                        <span>{item.question}</span>
                        {result.answers ? (
                          <AnswerLines trace={result.answers} />
                        ) : (
                          <span>
                            Este resultado tiene registro de intentos.
                          </span>
                        )}
                      </li>
                    ))}
                  </ol>
                </details>
              )}
              {s.followUp && (
                <p>
                  <strong>
                    En dos días, con textos del mismo tipo de práctica.
                  </strong>{" "}
                  {outcome(s.followUp.earlier.result)} →{" "}
                  {outcome(s.followUp.latest.result)}. Pídele que explique qué
                  parte del texto le ayudó.
                </p>
              )}
            </div>
          ))}
        </div>
        {observation && (
          <p>
            <b>Observación del adulto.</b>{" "}
            {weeklySkills[observation.skill].label}, semana del{" "}
            {weekLabel(observation.week)}.{" "}
            {observationLabels[observation.support]}.
          </p>
        )}
      </section>
      {!!report.followUps?.length && (
        <section
          className={styles.panel}
          aria-labelledby="lecturas-seguimiento"
        >
          <h2 id="lecturas-seguimiento">Lecturas de seguimiento</h2>
          <p>
            Compara cómo respondió el lector al practicar la misma habilidad con
            un texto distinto. Puedes pedirle que señale la frase que le ayudó.
          </p>
          <ul className={styles.followUps}>
            {report.followUps.map((row) => (
              <li key={row.id}>
                <div>
                  <strong>{row.baselineTitle}</strong>
                  <span>
                    {readingDate(row.baselineCompletedAt)} ·{" "}
                    {outcome({
                      key: null,
                      completedAt: row.baselineCompletedAt,
                      attempts: row.baselineAttempts,
                      understood: row.baselineUnderstood,
                    })}
                  </span>
                </div>
                <div>
                  <strong>{row.title}</strong>
                  <span>
                    {row.completedAt !== null
                      ? `${readingDate(row.completedAt)} · ${outcome(row)}`
                      : `${row.available ? "Disponible desde el" : "Programada para el"} ${readingDate(row.opensAt)}`}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className={styles.panel}>
        <h2>Historial del lector</h2>
        {report.history.length ? (
          <>
            <p>
              Hasta 20 actividades vigentes del aula. Los textos propios del
              adulto conservan el resultado de su pregunta y se muestran sin una
              habilidad editorial atribuida.
            </p>
            <ul className={styles.list}>
              {report.history.map((row) => (
                <li key={row.id}>
                  <div>
                    <strong>{row.title}</strong>
                    <small>
                      {row.key
                        ? skillTitle(
                            pathwayCatalog.find((a) => a.key === row.key)
                              ?.skill ?? "",
                          )
                        : "Material del adulto"}
                      {row.completedAt
                        ? " · " +
                          new Intl.DateTimeFormat("es-PE", {
                            day: "numeric",
                            month: "short",
                            timeZone: "America/Lima",
                          }).format(row.completedAt)
                        : ""}
                    </small>
                  </div>
                  <span>
                    {row.opensAt && row.opensAt > (report.readAt ?? 0)
                      ? `Programada para el ${readingDate(row.opensAt)}`
                      : outcome(row)}
                  </span>
                  {row.answers && (
                    <details className={`${styles.preview} ${styles.answers}`}>
                      <summary>Revisar respuestas</summary>
                      <p>{row.answers.question}</p>
                      <AnswerLines trace={row.answers} />
                    </details>
                  )}
                  {schedule?.(row)}
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p>
            Todavía no hay actividades en este perfil. Revisa una lectura y
            asígnala para empezar.
          </p>
        )}
      </section>
    </>
  );
}

function AnswerLines({ trace }: { trace: ReadingAnswerTrace }) {
  return (
    <>
      <dl className={styles.answerLines}>
        <div>
          <dt>Primer intento</dt>
          <dd>{trace.first ?? "Opción sin registro"}</dd>
        </div>
        {trace.retry && (
          <div>
            <dt>Después de la pista</dt>
            <dd>{trace.retry}</dd>
          </div>
        )}
        <div>
          <dt>Respuesta esperada</dt>
          <dd>{trace.expected}</dd>
        </div>
      </dl>
      {trace.coach && (
        <p>
          <b>Para conversar.</b> {trace.coach}
        </p>
      )}
    </>
  );
}
