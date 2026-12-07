"use client";
import type { CSSProperties } from "react";
import { Flag, Star } from "lucide-react";
import { LumaSprite } from "@/components/luma-sprite";
import { usePageAnimation } from "@/components/use-page-animation";
import styles from "./goal-journey.module.css";

type Vars = CSSProperties & Record<`--${string}`, number | string>;

/**
 * The weekly goal agreed by the adult, drawn as a short path of stars. Each
 * finished activity lights a star and Luma flies to the latest one. It only
 * celebrates effort already made: no streaks, no countdowns, no prices.
 */
export function GoalJourney({
  target,
  finished,
}: {
  target: number;
  finished: number;
}) {
  const [animate] = usePageAnimation();
  const steps = Math.max(1, Math.min(5, Math.trunc(target)));
  const lit = Math.max(0, Math.min(finished, steps));
  const done = finished >= target;
  const message = done
    ? "¡Cumpliste tu meta! Completaste " +
      finished +
      (finished === 1 ? " actividad." : " actividades.")
    : "Completaste " +
      finished +
      " de " +
      target +
      (target === 1 ? " actividad acordada." : " actividades acordadas.");
  // Position 0 is the start flag; Luma rests on the latest lit star.
  const stops = Array.from({ length: steps + 1 }, (_, i) => i);
  return (
    <section
      className={styles.journey}
      data-done={done || undefined}
      data-animate={animate || undefined}
      aria-labelledby="mi-meta-semanal"
      style={{ "--count": steps + 1 } as Vars}
    >
      <p id="mi-meta-semanal">
        <strong>Mi meta semanal.</strong> {message}
      </p>
      <ol
        className={styles.path}
        aria-hidden="true"
        style={{ "--fill": lit / steps } as Vars}
      >
        {stops.map((stop) => (
          <li
            key={stop}
            className={stop === 0 ? styles.start : styles.stone}
            data-lit={(stop > 0 && stop <= lit) || undefined}
            style={{ "--i": stop } as Vars}
          >
            {stop === 0 ? <Flag /> : <Star />}
            {stop === lit && (
              <span className={styles.luma} data-testid="goal-luma">
                <LumaSprite
                  clip={done ? "celebrar" : "volar"}
                  animate={animate}
                />
              </span>
            )}
          </li>
        ))}
      </ol>
      {done && (
        <span className={styles.sparkles} aria-hidden="true">
          {Array.from({ length: 10 }, (_, i) => (
            <i key={i} style={{ "--i": i } as Vars} />
          ))}
        </span>
      )}
    </section>
  );
}
