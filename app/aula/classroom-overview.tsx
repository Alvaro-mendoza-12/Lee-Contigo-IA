import Link from "next/link";
import { BookMarked, CalendarDays, HeartHandshake } from "lucide-react";
import type { Dashboard } from "@/lib/learning";
import styles from "./learning.module.css";

export function ClassroomOverview({
  data,
  space,
}: {
  data: Dashboard;
  space: string;
}) {
  const readers = data.profiles.filter((p) => !p.archived);
  if (data.kind === "family") {
    return (
      <section className={styles.familyBrief} aria-labelledby="family-focus">
        <div>
          <HeartHandshake aria-hidden="true" size={30} />
          <h2 id="family-focus">Para leer juntos hoy</h2>
          <p>
            {readers.length
              ? "Elijan un lector para ver qué practicó y preparar la próxima lectura en casa."
              : "Empiecen con un alias de ejemplo. Después podrán escoger una lectura y acordar una meta pequeña."}
          </p>
        </div>
        {readers.length ? (
          <ul>
            {readers.map((p) => (
              <li key={p.id}>
                <Link
                  href={
                    "/aula/ruta?" +
                    new URLSearchParams({ espacio: space, perfil: p.id })
                  }
                >
                  <strong>{p.alias}</strong>
                  <span>Ver próxima lectura →</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <a href="#lectores">Preparar el primer perfil →</a>
        )}
      </section>
    );
  }
  const pending = readers.reduce((sum, p) => sum + p.assigned - p.finished, 0);
  const review = readers.filter((p) => p.finished > p.understood).length;
  return (
    <section className={styles.teacherBrief} aria-labelledby="teacher-focus">
      <div>
        <CalendarDays size={26} aria-hidden="true" />
        <h2 id="teacher-focus">Mesa docente</h2>
      </div>
      <dl className={styles.metrics}>
        <div>
          <dt>Grupos a cargo</dt>
          <dd>{data.groups.length}</dd>
        </div>
        <div>
          <dt>Tareas pendientes</dt>
          <dd>{pending}</dd>
        </div>
        <div>
          <dt>Lectores con respuestas para conversar</dt>
          <dd>{review}</dd>
        </div>
      </dl>
      <nav aria-label="Herramientas docentes">
        <a href="#lectores">Revisar grupos</a>
        <a href="#materiales">
          <BookMarked size={18} aria-hidden="true" /> Mis materiales
        </a>
        {data.active && <a href="#preparar">Asignar una lectura</a>}
      </nav>
    </section>
  );
}
