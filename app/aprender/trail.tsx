"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  Compass,
  Flag,
  Leaf,
  Mountain,
  Shell,
  Sprout,
  Star,
} from "lucide-react";
import type { ChildTask, Stage } from "@/lib/learning";
import styles from "./trail.module.css";

const avatars = {
  brote: { name: "Brote", Icon: Sprout },
  estrella: { name: "Estrella", Icon: Star },
  concha: { name: "Concha", Icon: Shell },
};
type Avatar = keyof typeof avatars;
type Collection = "todas" | "pendientes" | "terminadas" | "libros";
const labels: Record<Collection, string> = {
  todas: "Todas",
  pendientes: "Pendientes",
  terminadas: "Terminadas",
  libros: "Libros de mi aula",
};
export function ReaderTrail({
  alias,
  tasks,
  current,
  level,
  scope,
  goal,
  showCompleted,
}: {
  alias: string;
  tasks: ChildTask[];
  current?: string;
  level: Stage;
  scope: string;
  goal?: { target: number; finished: number } | null;
  showCompleted?: boolean;
}) {
  const [filter, setFilter] = useState<Collection>(
    showCompleted ? "terminadas" : "todas",
  );
  const [offset, setOffset] = useState(0);
  const [avatar, setAvatar] = useState<Avatar>("brote");
  const avatarKey = /^[a-f0-9]{64}$/.test(scope)
    ? "lee-contigo-avatar:" + scope
    : null;
  useEffect(() => {
    if (!avatarKey) return;
    const restore = () => {
      try {
        const saved = localStorage.getItem(avatarKey);
        setAvatar(
          saved && Object.hasOwn(avatars, saved) ? (saved as Avatar) : "brote",
        );
      } catch {}
    };
    const frame = requestAnimationFrame(restore);
    window.addEventListener("storage", restore);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("storage", restore);
    };
  }, [avatarKey]);
  const finished = tasks.filter((task) => task.completedAt !== null);
  const skills = new Map<string, number>();
  const vocabulary = new Map<string, string>();
  for (const task of finished) {
    if (task.skill) skills.set(task.skill, (skills.get(task.skill) ?? 0) + 1);
    if (task.vocabulary)
      vocabulary.set(task.vocabulary.word, task.vocabulary.meaning);
  }
  const begun = tasks.find(
    (task) => task.completedAt === null && task.attempts > 0,
  );
  const next = begun ?? tasks.find((task) => task.completedAt === null);
  const hasBooks = tasks.some((task) => task.format === "book");
  const activeFilter = filter === "libros" && !hasBooks ? "todas" : filter;
  const filtered = tasks.filter((task) => {
    if (activeFilter === "todas") return true;
    if (activeFilter === "libros") return task.format === "book";
    return (activeFilter === "terminadas") === (task.completedAt !== null);
  });
  const last = Math.max(0, Math.floor((filtered.length - 1) / 4) * 4),
    start = Math.min(offset, last);
  const Icon = avatars[avatar].Icon;
  function choose(key: Avatar) {
    setAvatar(key);
    if (avatarKey)
      try {
        localStorage.setItem(avatarKey, key);
      } catch {}
  }
  return (
    <section className={styles.camp} aria-labelledby="mi-camino">
      <div className={styles.intro}>
        <span className={styles.avatar} aria-hidden="true">
          <Icon />
        </span>
        <div>
          <h2 id="mi-camino">Mi camino de lectura</h2>
          <p>
            {alias} · Avatar {avatars[avatar].name}
          </p>
        </div>
      </div>
      <details className={styles.choose}>
        <summary>Elegir mi avatar</summary>
        <div role="group" aria-label="Avatares de lectura">
          {(Object.keys(avatars) as Avatar[]).map((key) => {
            const Option = avatars[key].Icon;
            return (
              <button
                type="button"
                key={key}
                aria-pressed={avatar === key}
                onClick={() => choose(key)}
              >
                <Option aria-hidden="true" />
                {avatars[key].name}
              </button>
            );
          })}
        </div>
      </details>
      {tasks.length ? (
        <>
          <div className={styles.progress}>
            <progress
              aria-label="Lecturas terminadas"
              value={finished.length}
              max={tasks.length}
            />
            <p>
              {finished.length} de {tasks.length}{" "}
              {tasks.length === 1 ? "lectura terminada" : "lecturas terminadas"}
              .
            </p>
          </div>
          {next ? (
            <div className={styles.next}>
              <Compass aria-hidden="true" />
              <div>
                <strong>
                  {next.attempts ? "Retoma tu lectura" : "Tu próxima lectura"}
                </strong>
                <span>{next.title}</span>
              </div>
              <Link
                href={
                  "/aprender?actividad=" +
                  encodeURIComponent(next.id) +
                  "#titulo-actividad"
                }
                aria-label={"Leer mi próxima lectura, " + next.title}
              >
                Leer <ArrowRight aria-hidden="true" />
              </Link>
            </div>
          ) : (
            <p className={styles.next}>
              <Flag aria-hidden="true" /> Terminaste tus lecturas. Puedes volver
              a una y contar qué descubriste.
            </p>
          )}
          {goal && (
            <p>
              <strong>Mi meta semanal.</strong>{" "}
              {goal.finished >= goal.target
                ? "¡Cumpliste tu meta! Completaste " +
                  goal.finished +
                  (goal.finished === 1 ? " actividad." : " actividades.")
                : "Completaste " +
                  goal.finished +
                  " de " +
                  goal.target +
                  (goal.target === 1
                    ? " actividad acordada."
                    : " actividades acordadas.")}
            </p>
          )}
          {skills.size > 0 && (
            <details className={styles.choose}>
              <summary>Habilidades que practiqué</summary>
              <ul>
                {[...skills].map(([skill, n]) => (
                  <li key={skill}>
                    {skill} · {n} {n === 1 ? "lectura" : "lecturas"}
                  </li>
                ))}
              </ul>
            </details>
          )}
          {vocabulary.size > 0 && (
            <details className={`${styles.choose} ${styles.words}`}>
              <summary>Palabras que descubrí</summary>
              <dl>
                {[...vocabulary].map(([word, meaning]) => (
                  <div key={word}>
                    <dt>{word}</dt>
                    <dd>{meaning}</dd>
                  </div>
                ))}
              </dl>
            </details>
          )}
          {next?.skill && (
            <p>
              Al terminar esta lectura descubrirás una palabra y una idea para
              crear.
            </p>
          )}
          <h3 id="mis-actividades" tabIndex={-1}>
            Mis actividades
          </h3>
          <div
            className={styles.tabs}
            role="group"
            aria-label="Filtrar mi camino"
          >
            {(Object.keys(labels) as Collection[])
              .filter((key) => key !== "libros" || hasBooks)
              .map((key) => (
                <button
                  type="button"
                  key={key}
                  aria-pressed={activeFilter === key}
                  onClick={() => {
                    setFilter(key);
                    setOffset(0);
                  }}
                >
                  {labels[key]}
                </button>
              ))}
          </div>
          {filtered.length ? (
            <ol className={styles.trail} start={start + 1}>
              {filtered.slice(start, start + 4).map((task) => (
                <li key={task.id}>
                  <span
                    className={styles.stop}
                    data-done={task.completedAt !== null}
                    aria-hidden="true"
                  >
                    {task.completedAt !== null ? (
                      <Check />
                    ) : task.attempts ? (
                      <Mountain />
                    ) : (
                      <Leaf />
                    )}
                  </span>
                  <div>
                    <Link
                      prefetch={false}
                      href={
                        "/aprender?actividad=" +
                        encodeURIComponent(task.id) +
                        "#titulo-actividad"
                      }
                      aria-current={task.id === current ? "page" : undefined}
                    >
                      {task.title}
                    </Link>
                    <small>
                      {task.format === "book"
                        ? task.completedAt !== null
                          ? "Libro terminado"
                          : "Libro de aula · Por leer"
                        : task.completedAt !== null
                          ? task.understood
                            ? task.attempts === 1
                              ? "Resuelta al primer intento"
                              : "Resuelta con una pista"
                            : "Para releer juntos"
                          : task.attempts
                            ? "En práctica con pista"
                            : "Por descubrir"}
                    </small>
                  </div>
                </li>
              ))}
            </ol>
          ) : (
            <p role="status">
              {filter === "terminadas"
                ? "Tu primera lectura terminada aparecerá aquí."
                : "Terminaste todas tus actividades."}
            </p>
          )}
          {filtered.length > 4 && (
            <div className={styles.pager}>
              <button
                type="button"
                disabled={start === 0}
                onClick={() => setOffset(start - 4)}
              >
                Anteriores
              </button>
              <span aria-live="polite">
                {start + 1}–{Math.min(filtered.length, start + 4)} de{" "}
                {filtered.length}
              </span>
              <button
                type="button"
                disabled={start === last}
                onClick={() => setOffset(start + 4)}
              >
                Siguientes
              </button>
            </div>
          )}
        </>
      ) : (
        <p>
          Aquí aparecerá la primera actividad que prepare tu acompañante.
          Mientras tanto, puedes descubrir un cuento en tu biblioteca.
        </p>
      )}
      <div className={styles.tabs}>
        <Link className={styles.explore} href="/biblioteca">
          Escoger una portada de la biblioteca <ArrowRight aria-hidden="true" />
        </Link>
        <Link className={styles.explore} href="/crear">
          Inventar un cuento en tres escenas <ArrowRight aria-hidden="true" />
        </Link>
        <Link className={styles.explore} href="/herramientas">
          Herramientas de lectura <ArrowRight aria-hidden="true" />
        </Link>
        <Link
          className={styles.explore}
          href={"/taller-lectura?etapa=" + level}
        >
          Taller de lectura y escritura <ArrowRight aria-hidden="true" />
        </Link>
      </div>
    </section>
  );
}
