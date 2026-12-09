import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { allowsReaderProcessing, type Dashboard } from "@/lib/learning";
import styles from "./panel.module.css";

const setupSteps = ["Grupo", "Lector ficticio", "Primera lectura"];

export function InstitutionSetup({
  data,
  space,
  hasSeats,
}: {
  data: Dashboard;
  space: string;
  hasSeats: boolean;
}) {
  const readers = data.profiles.filter(
    (profile) => !profile.archived && allowsReaderProcessing(profile),
  );
  if (readers.some((profile) => profile.assigned > 0)) return null;

  const classroom = "/aula?" + new URLSearchParams({ espacio: space });
  const next = !data.groups.length ? 0 : !readers.length ? 1 : 2;
  const actions = [
    {
      href: classroom + "&accion=grupo#crear-grupo",
      label: "Crear primer grupo",
      description:
        "Dale al grupo un nombre y un curso. Puedes incorporar al equipo docente más adelante.",
    },
    hasSeats
      ? {
          href: classroom + "&accion=lector#crear-lector",
          label: "Añadir lector ficticio",
          description:
            "Agrega un alias de ejemplo al grupo y elige su etapa de lectura.",
        }
      : {
          href: classroom + "#lectores",
          label: "Revisar lectores del grupo",
          description:
            "Revisa los perfiles del grupo para usar un lector ficticio o liberar una plaza.",
        },
    {
      href: classroom + "&vista=actividades#preparar",
      label: "Preparar primera lectura",
      description:
        "Escoge una lectura de ejemplo o prepara un fragmento para el grupo.",
    },
  ];
  const action = actions[next];

  return (
    <section className={styles.setup} aria-labelledby="school-setup-title">
      <div>
        <h2 id="school-setup-title">Prepara la primera lectura</h2>
        <p>{action.description}</p>
      </div>
      <ol
        className={styles.setupSteps}
        role="list"
        aria-label="Pasos para comenzar"
      >
        {setupSteps.map((step, index) => (
          <li key={step} aria-current={index === next ? "step" : undefined}>
            {index < next ? (
              <>
                <Check size={16} aria-hidden="true" />
                <span className="sr-only">Completado </span>
              </>
            ) : null}
            {step}
          </li>
        ))}
      </ol>
      <Link className={styles.primary} href={action.href}>
        {action.label} <ArrowRight size={18} aria-hidden="true" />
      </Link>
    </section>
  );
}

export function InstitutionOverview({
  data,
  space,
  teachers,
  course,
  used,
  capacity,
}: {
  data: Dashboard | null;
  space: string;
  teachers: number;
  course: string;
  used: number;
  capacity: number;
}) {
  const classroom = "/aula?" + new URLSearchParams({ espacio: space });
  const active = data?.profiles.filter((p) => !p.archived) ?? [];
  const groups = data?.groups.map((g) => {
    const readers = active.filter((p) => p.groupId === g.id);
    return {
      ...g,
      readers: readers.length,
      assigned: readers.reduce((n, p) => n + p.assigned, 0),
      finished: readers.reduce((n, p) => n + p.finished, 0),
    };
  });
  const courses = [...new Set(groups?.map((g) => g.course) ?? [])].sort(
    (a, b) => a.localeCompare(b, "es"),
  );
  const filteredGroups =
    groups?.filter((g) => !course || g.course === course) ?? [];
  return (
    <section
      className={styles.institution}
      aria-labelledby="institution-overview"
    >
      <h2 id="institution-overview">Actividad del colegio</h2>
      <dl className={styles.indicators}>
        <div>
          <dt>Plazas ocupadas</dt>
          <dd>
            {used} / {capacity}
            {capacity > 0 && (
              <meter
                min={0}
                max={capacity}
                value={Math.min(used, capacity)}
                aria-label="Ocupación de plazas"
              />
            )}
          </dd>
        </div>
        <div>
          <dt>Docentes invitados que ya aceptaron</dt>
          <dd>{teachers}</dd>
          <dd>
            <a href="#equipo">Gestionar equipo</a>
          </dd>
        </div>
        <div>
          <dt>Grupos organizados</dt>
          <dd>{groups?.length ?? "—"}</dd>
          <dd>
            <Link href={classroom + "#lectores"}>Organizar grupos</Link>
          </dd>
        </div>
      </dl>
      <h3 id="seguimiento">Seguimiento por grupo</h3>
      {!groups ? (
        <p role="status">
          El resumen de aulas no está disponible. Vuelve a cargar la página para
          consultarlo.
        </p>
      ) : groups.length ? (
        <>
          <form action="/panel#seguimiento" className={styles.courseFilter}>
            <input type="hidden" name="espacio" value={space} />
            <label>
              Curso del informe
              <select
                name="curso"
                defaultValue={courses.includes(course) ? course : ""}
              >
                <option value="">Todos los cursos</option>
                {courses.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
            <button type="submit" className={styles.secondary}>
              Filtrar informe
            </button>
          </form>
          {filteredGroups.length === 0 && (
            <p role="status">
              Ningún grupo coincide con el curso seleccionado. Elige todos los
              cursos para ver el colegio.
            </p>
          )}
          <div className={styles.groupTable}>
            <table>
              <caption>Actividad de los lectores activos por aula</caption>
              <thead>
                <tr>
                  <th scope="col">Grupo y curso</th>
                  <th scope="col">Lectores</th>
                  <th scope="col">Terminadas / asignadas</th>
                </tr>
              </thead>
              <tbody>
                {filteredGroups.map((g) => (
                  <tr key={g.id}>
                    <th scope="row">
                      {g.name}
                      <small>{g.course}</small>
                    </th>
                    <td>{g.readers}</td>
                    <td>
                      {g.finished} / {g.assigned}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p>
            Las tareas terminadas miden participación. El informe individual
            permite revisar cómo respondió cada lector.
          </p>
        </>
      ) : (
        <p>
          Para empezar el seguimiento, crea un grupo y asígnale un lector desde
          el aula.
        </p>
      )}
      <nav aria-label="Informes del colegio">
        <a href={"/aula/informe?" + new URLSearchParams({ espacio: space })}>
          Descargar participación por lector (CSV)
        </a>
        <a href="#licencias">Revisar vigencia de la licencia</a>
      </nav>
    </section>
  );
}
