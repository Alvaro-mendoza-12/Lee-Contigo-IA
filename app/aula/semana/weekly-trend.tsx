import type { CSSProperties } from "react";
import { weekLabel, type ReadingWeek } from "@/lib/weekly-plan";
import styles from "./weekly-trend.module.css";

type Vars = CSSProperties & Record<`--${string}`, number>;

// Ordered support levels, drawn as one-hue ordinal steps: the more
// independent the answer, the darker the segment (validated with the dataviz
// palette script, light surface, --ordinal).
const parts = [
  { key: "alone", label: "Al primer intento", className: styles.alone },
  { key: "hinted", label: "Después de una pista", className: styles.hinted },
  { key: "review", label: "Para volver a conversar", className: styles.review },
] as const;

const dayMonth = new Intl.DateTimeFormat("es-PE", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});
const dayOnly = new Intl.DateTimeFormat("es-PE", {
  day: "numeric",
  timeZone: "UTC",
});

function axisLabel(id: string, previous?: string) {
  const date = new Date(id + "T00:00:00Z");
  const sameMonth =
    previous && new Date(previous + "T00:00:00Z").getUTCMonth() === date.getUTCMonth();
  return (sameMonth ? dayOnly : dayMonth).format(date).replace(".", "");
}

/**
 * Week-by-week trend of how the reader solved the activities with a question.
 * Books are counted apart, as in the cards below, which double as the table view.
 */
export function WeeklyTrend({ weeks }: { weeks: ReadingWeek[] }) {
  const ordered = [...weeks].reverse(); // oldest on the left, time flows right
  const totals = ordered.map((w) => w.alone + w.hinted + w.review);
  const peak = Math.max(0, ...totals);
  if (peak === 0)
    return (
      <p className={styles.empty}>
        La tendencia aparecerá cuando termine actividades con pregunta.
      </p>
    );
  const top = Math.max(4, Math.ceil(peak / 2) * 2);
  // Narrow screens with many weeks label one week in three, counting back from
  // the newest; each sparse label carries its month relative to the previous one.
  const dense = ordered.length > 6;
  const sparse = ordered.map((week, i) => {
    if ((ordered.length - 1 - i) % 3 !== 0) return null;
    return axisLabel(week.id, i >= 3 ? ordered[i - 3].id : undefined);
  });
  return (
    <figure className={styles.trend} data-testid="weekly-trend">
      <figcaption>
        <strong>Cómo resolvió sus actividades, semana a semana</strong>
        <ul className={styles.legend}>
          {parts.map((part) => (
            <li key={part.key}>
              <span
                className={styles.swatch + " " + part.className}
                aria-hidden="true"
              />
              {part.label}
            </li>
          ))}
        </ul>
      </figcaption>
      <div className={styles.plot} style={{ "--top": top } as Vars}>
        <div className={styles.axis} aria-hidden="true">
          <span>{top}</span>
          <span>{top / 2}</span>
          <span>0</span>
        </div>
        <div
          className={styles.columns}
          data-dense={dense || undefined}
        >
          {ordered.map((week, i) => (
            <div
              key={week.id}
              className={styles.column}
              role="img"
              tabIndex={0}
              aria-label={
                "Semana del " +
                weekLabel(week.id) +
                ": " +
                week.alone +
                " al primer intento, " +
                week.hinted +
                " después de una pista y " +
                week.review +
                " para volver a conversar."
              }
            >
              <div className={styles.stack}>
                {parts.map((part) =>
                  week[part.key] > 0 ? (
                    <span
                      key={part.key}
                      className={part.className}
                      style={{ "--value": week[part.key] } as Vars}
                    />
                  ) : null,
                )}
              </div>
              <span className={styles.tip} aria-hidden="true">
                <strong>Semana del {weekLabel(week.id)}</strong>
                {parts.map((part) => (
                  <span key={part.key}>
                    <i className={styles.swatch + " " + part.className} />
                    {part.label}: {week[part.key]}
                  </span>
                ))}
              </span>
              <span className={styles.label} aria-hidden="true">
                {axisLabel(week.id, ordered[i - 1]?.id)}
              </span>
              {dense && (
                <span className={styles.sparseLabel} aria-hidden="true">
                  {sparse[i] ?? ""}
                </span>
              )}
            </div>
          ))}
        </div>
      </div>
    </figure>
  );
}
