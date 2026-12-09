import Link from "next/link";
import { BookMarked, CalendarDays, ArrowRight, Sprout } from "lucide-react";
import { allowsReaderProcessing, readingsForReview, stages, type Dashboard } from "@/lib/learning";
import styles from "./learning.module.css";

export function ClassroomOverview({
  data,
  space,
  creating = false,
  selectedMaterial,
}: {
  data: Dashboard;
  space: string;
  creating?: boolean;
  selectedMaterial?: string;
}) {
  const readers = data.profiles.filter((p) => !p.archived);
  if (data.kind === "family") {
    const personal = data.personal === true;
    const archived = data.profiles.filter((p) => p.archived);
    if (creating && data.profiles.length === 0) return null;
    const addParams = new URLSearchParams({ espacio: space, accion: "lector" });
    if (selectedMaterial) addParams.set("material", selectedMaterial);
    const addLink = "/aula?" + addParams.toString() + "#alias-del-lector";
    addParams.set("accion", "lector-real");
    const realReaderLink = "/aula?" + addParams.toString() + "#nuevo-perfil";
    const canAdd =
      data.active && !creating && (!personal || readers.length === 0);
    return (
      <section
        id="lectores"
        className={styles.familyBrief}
        aria-labelledby="family-focus"
      >
        <div>
          <h2 id="family-focus">
            {readers.length
              ? personal
                ? "Mi perfil lector"
                : "Lectores de la familia"
              : personal
                ? "Prepara tu primera lectura"
                : "Preparen su primera lectura"}
          </h2>
          {!readers.length && !creating && (
            <p>
              {data.active
                ? data.realReadersEnabled
                  ? "Para empezar, elige un perfil de ejemplo o registra a un menor a tu cargo con autorización."
                  : personal
                    ? "Elige un alias ficticio y la etapa que quieres practicar. Después podrás escoger tu primera actividad."
                    : "Empiecen con un alias ficticio y elijan la etapa de lectura. Después podrán preparar la primera actividad para ese lector."
                : "No hay perfiles activos en este espacio."}
            </p>
          )}
        </div>
        {readers.length > 0 && (
          <ul className={styles.familyCards}>
            {readers.map((p) => {
              const params = new URLSearchParams({
                espacio: space,
                perfil: p.id,
              });
              const pending = p.assigned - p.finished;
              const restricted = Boolean(
                p.parentConsent && !allowsReaderProcessing(p),
              );
              return (
                <li id={"lector-" + p.id} tabIndex={-1} key={p.id}>
                  <div className={styles.readerCardTitle}>
                    <Sprout aria-hidden="true" />
                    <h3>{p.alias}</h3>
                  </div>
                  {restricted ? (
                    <p>
                      {p.parentConsent?.revokedAt != null
                        ? "Consentimiento retirado"
                        : "Acceso en pausa"}
                    </p>
                  ) : (
                    <>
                      <p>{stages[p.level].name}</p>
                      <p>
                        {p.assigned
                          ? `${p.finished} de ${p.assigned} actividades terminadas`
                          : "Primera actividad por preparar"}
                      </p>
                      {pending > 0 && (
                        <span>
                          {pending === 1
                            ? "1 actividad pendiente"
                            : pending + " actividades pendientes"}
                        </span>
                      )}
                      <Link
                        className={styles.familyAction}
                        href={"/aula/ruta?" + params}
                      >
                        {personal ? "Mi próxima lectura" : "Próxima lectura"}
                        <span className="sr-only"> de {p.alias}</span>
                        <ArrowRight size={17} aria-hidden="true" />
                      </Link>
                    </>
                  )}
                  <Link
                    className={styles.familyTextLink}
                    prefetch={false}
                    href={"/aula?" + params + "#perfil"}
                  >
                    {restricted ? "Ver ficha" : "Ver progreso"}
                    <span className="sr-only"> de {p.alias}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
        {canAdd && (
          <a
            className={
              readers.length ? styles.familyTextLink : styles.familyAction
            }
            href={addLink}
          >
            {readers.length
              ? "Añadir lector"
              : personal
                ? "Crear mi perfil ficticio"
                : "Crear el primer lector ficticio"}
            <ArrowRight size={17} aria-hidden="true" />
          </a>
        )}
        {canAdd && data.realReadersEnabled && (
          <Link
            className={`${styles.familyTextLink} ${styles.parentRegisterLink}`}
            href={realReaderLink}
          >
            Registrar a un menor con autorización
          </Link>
        )}
        {archived.length > 0 && (
          <details className={styles.disclosure}>
            <summary>Perfiles archivados ({archived.length})</summary>
            <ul>
              {archived.map((p) => (
                <li key={p.id}>
                  <Link
                    className={styles.familyTextLink}
                    href={
                      "/aula?" +
                      new URLSearchParams({ espacio: space, perfil: p.id }) +
                      "#perfil"
                    }
                  >
                    {p.parentConsent && !allowsReaderProcessing(p)
                      ? "Ver ficha"
                      : "Ver progreso"}{" "}
                    de {p.alias}
                  </Link>
                </li>
              ))}
            </ul>
          </details>
        )}
      </section>
    );
  }
  const trackable = readers.filter(allowsReaderProcessing);
  const completed = trackable.reduce((sum, p) => sum + p.finished, 0);
  const pending = trackable.reduce((sum, p) => sum + p.assigned - p.finished, 0);
  const review = trackable.filter((p) => readingsForReview(p) > 0).length;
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
          <dt>Lectores habilitados</dt>
          <dd>{data.active ? trackable.length : 0}</dd>
        </div>
        <div>
          <dt>Lecturas con pregunta terminadas</dt>
          <dd>{completed}</dd>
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
        <a href={"?espacio=" + encodeURIComponent(space) + "&vista=actividades#materiales"}>
          <BookMarked size={18} aria-hidden="true" /> Mis materiales
        </a>
        {data.active && (
          <a href={"?espacio=" + encodeURIComponent(space) + "&vista=actividades#preparar"}>
            Asignar una lectura
          </a>
        )}
        {data.role === "owner" && (
          <Link href="/privacidad/colegios">
            {data.schoolReadersEnabled ? "Cómo autoriza un tutor" : "Requisitos para lectores reales"}
          </Link>
        )}
      </nav>
    </section>
  );
}
