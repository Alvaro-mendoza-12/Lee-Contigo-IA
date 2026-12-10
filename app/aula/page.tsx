import Link from "next/link";
import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { BackToReaderDirectory, ReaderDirectory } from "./reader-directory";
import { ReaderAliasInput } from "./reader-alias-input";
import { ClassroomOverview } from "./classroom-overview";
import { randomUUID } from "node:crypto";
import {
  ArrowRight,
  BookOpen,
  Download,
  UsersRound,
  NotebookPen,
} from "lucide-react";
import { adultServiceRequest, listAdultWorkspaces } from "@/lib/workspace-client";
import {
  allowsReaderProcessing,
  readingGroupProgress,
  stages,
  type Dashboard,
  type LibraryMaterial,
  type TaskResult,
} from "@/lib/learning";
import { recentPractice, type WeeklyReport } from "@/lib/weekly-plan";
import {
  AssignmentForm,
  ReaderCredentialFields,
  SchoolForm,
  StageChoice,
} from "./forms";
import { MaterialLibrary } from "./material-library";
import { RefreshClassroom } from "./refresh-classroom";
import { ParentConsentFields, ParentConsentStatus } from "./parent-consent";
import styles from "./learning.module.css";

export const metadata = {
  title: "Aula de lectura",
  robots: { index: false, follow: false },
};
function route(space: string, profile?: string) {
  return (
    "/aula?" +
    new URLSearchParams(
      profile ? { espacio: space, perfil: profile } : { espacio: space },
    )
  );
}
function FamilyTools({
  family,
  title,
  initiallyOpen = false,
  children,
}: {
  family: boolean;
  title: string;
  initiallyOpen?: boolean;
  children: ReactNode;
}) {
  if (!family) return children;
  return (
    <details className={styles.familyTools} open={initiallyOpen || undefined}>
      <summary>{title}</summary>
      {children}
    </details>
  );
}
function ReaderForm({
  family,
  initiallyOpen,
  children,
}: {
  family: boolean;
  initiallyOpen: boolean;
  children: ReactNode;
}) {
  if (family) return children;
  return (
    <details
      className={styles.disclosure}
      id="crear-lector"
      open={initiallyOpen || undefined}
    >
      <summary>Añadir lector</summary>
      {children}
    </details>
  );
}
export default async function Classroom({
  searchParams,
}: {
  searchParams: Promise<{
    espacio?: string;
    perfil?: string;
    material?: string;
    accion?: string;
    vista?: string;
  }>;
}) {
  const query = await searchParams;
  // Without «vista» the classroom shows everything, so links and multi-step
  // flows keep working. The side menu opens a focused view with only readers
  // and groups, or only activities and materials.
  const showReaders = query.vista !== "actividades";
  const showActivities = query.vista !== "lectores";
  const list = await listAdultWorkspaces();
  if (list.status === 401) redirect("/cuenta");
  const spaces = list.workspaces;
  const space = query.espacio
    ? spaces.find((s) => s.id === query.espacio)
    : spaces[0];
  const reply = space
    ? await adultServiceRequest("learning", {
        operation: "dashboard",
        input: { workspaceId: space.id },
      })
    : null;
  if (reply?.status === 401) redirect("/cuenta");
  const data: Dashboard | null = reply?.ok ? await reply.json() : null;
  const materialReply =
    space && data && query.material
      ? await adultServiceRequest("learning", {
          operation: "material",
          input: { workspaceId: space.id, materialId: query.material },
        })
      : null;
  const material: LibraryMaterial | null = materialReply?.ok
    ? (await materialReply.json()).material
    : null;
  const profile = data?.profiles.find((p) => p.id === query.perfil);
  const processingAllowed = profile ? allowsReaderProcessing(profile) : false;
  const restrictedRealReader = Boolean(
    (profile?.parentConsent || profile?.schoolReader) && !processingAllowed,
  );
  const [reportResponse, weeklyResponse] =
    profile && space && !restrictedRealReader
      ? await Promise.all(
          ["report", "weekly-report"].map((operation) =>
            adultServiceRequest("learning", {
              operation,
              input: { workspaceId: space.id, profileId: profile.id },
            }),
          ),
        )
      : [null, null];
  const report: { tasks: TaskResult[] } | null = reportResponse?.ok
    ? await reportResponse.json()
    : null;
  const practice = weeklyResponse?.ok
    ? recentPractice((await weeklyResponse.json()) as WeeklyReport)
    : null;
  const family = data?.kind === "family";
  const active = data?.profiles.filter((p) => !p.archived) ?? [];
  const personal = data?.personal === true;
  const creatingReal =
    family &&
    data.role === "owner" &&
    data.realReadersEnabled === true &&
    query.accion === "lector-real";
  const creating =
    family &&
    data.active &&
    (query.accion === "lector" || creatingReal) &&
    (!personal || active.length === 0);
  const schoolSetup =
    data?.kind === "school" && data.active && data.role === "owner";
  const openingGroup = schoolSetup && query.accion === "grupo";
  const openingReader = schoolSetup && query.accion === "lector";
  const finished = data?.profiles.reduce((sum, p) => sum + p.finished, 0) ?? 0;
  const workspaceTools = space && (
    <nav aria-label="Espacios de lectura" className={styles.nav}>
      <Link href={"/panel?espacio=" + encodeURIComponent(space.id)}>
        Mi panel
      </Link>
      <Link href="/ayuda">Ayuda de lectura</Link>
      {spaces.length > 1 &&
        spaces.map((s) => (
          <Link
            key={s.id}
            href={route(s.id)}
            aria-current={s.id === space.id ? "page" : undefined}
          >
            {s.name}
          </Link>
        ))}
      <Link href={"/panel?espacio=" + encodeURIComponent(space.id) + "&seccion=plan"}>
        Revisar uso del plan
      </Link>
      <Link href="/aprender">Entrada de estudiantes</Link>
      <RefreshClassroom />
      <a href={"/aula/informe?espacio=" + encodeURIComponent(space.id)}>
        Descargar resumen de lectores (CSV)
      </a>
    </nav>
  );
  return (
    <div className={`${styles.shell} ${styles.classroom}`}>
      <header
        className={`${styles.header} ${data ? (family ? styles.familyHeader : styles.teacherHeader) : ""}`}
      >
        <BookOpen aria-hidden="true" size={30} />
        <h1>
          {personal
            ? "Mi lectura"
            : family
              ? "Lecturas en familia"
              : "Aula de lectura"}
        </h1>
        <p>
          {data
            ? space?.name
            : "Prepara lecturas y acompaña los descubrimientos de cada lector."}
        </p>
      </header>
      {!data || !space ? (
        <section className={styles.card}>
          <h2>
            {!list.ok || (reply && !reply.ok)
              ? "El aula no está disponible"
              : "Elige un espacio de lectura"}
          </h2>
          <p>
            {!list.ok || (reply && !reply.ok)
              ? "Comprueba tu acceso y vuelve a intentarlo."
              : "Puedes abrir un espacio autorizado desde tu panel."}
          </p>
          <Link className="button" href="/panel">
            Ir a mi panel
          </Link>
        </section>
      ) : (
        <>
          {!family && workspaceTools}
          {showReaders && (
            <ClassroomOverview
              data={data}
              space={space.id}
              creating={creating}
              selectedMaterial={query.material}
            />
          )}
          {!data.active && (
            <p className={styles.notice}>
              El piloto está inactivo. Puedes consultar el avance guardado,
              archivar perfiles y retirar materiales.
            </p>
          )}
          {showReaders && (!family || creating) && (
            <section
              id={family ? "nuevo-perfil" : "lectores"}
              className={styles.card}
            >
              <div className={styles.heading}>
                <UsersRound aria-hidden="true" />
                <h2>
                  {creatingReal
                    ? "Registrar a un menor con autorización"
                    : family
                      ? personal
                        ? "Crear mi perfil ficticio"
                        : "Nuevo lector ficticio"
                      : "Lectores y grupos"}
                </h2>
              </div>
              {!family && (
                <p>
                  {active.length}{" "}
                  {active.length === 1 ? "lector activo" : "lectores activos"} ·{" "}
                  {finished}{" "}
                  {finished === 1
                    ? "actividad terminada"
                    : "actividades terminadas"}
                </p>
              )}
              {data.groups.length > 0 && (
                <ul className={styles.groups} aria-label="Avance por grupo">
                  {data.groups.map((g) => {
                    const progress = readingGroupProgress(active, g.id);
                    const groupParams = new URLSearchParams({
                      espacio: space.id,
                      grupo: g.id,
                    });
                    return (
                      <li key={g.id}>
                        <h3>{g.name}</h3>
                        <p className={styles.groupCourse}>{g.course}</p>
                        <dl className={styles.groupNumbers}>
                          <div>
                            <dt>Lectores habilitados</dt>
                            <dd>{progress.readers}</dd>
                          </div>
                          <div>
                            <dt>Actividades terminadas</dt>
                            <dd>
                              {progress.finished} de {progress.assigned}
                            </dd>
                          </div>
                          <div>
                            <dt>Actividades para conversar</dt>
                            <dd>{progress.review}</dd>
                          </div>
                        </dl>
                        {progress.assigned > 0 && (
                          <meter
                            className={styles.groupMeter}
                            min={0}
                            max={progress.assigned}
                            value={progress.finished}
                            aria-label={`Avance de ${g.name}`}
                          />
                        )}
                        <div className={styles.groupActions}>
                          <Link href={`/aula/grupo?${groupParams}`} prefetch={false}>
                            Ver habilidades<span className="sr-only"> de {g.name}</span>
                          </Link>
                          {data.profiles.length > 0 && (
                            <Link
                              href={`/aula?${groupParams}#directorio-lectores`}
                            >
                              Ver lectores{" "}
                              <span className="sr-only">de {g.name}</span>
                              <ArrowRight size={16} aria-hidden="true" />
                            </Link>
                          )}
                          <a href={`/aula/informe?${groupParams}`}>
                            <Download size={16} aria-hidden="true" /> Descargar
                            avance
                            <span className="sr-only"> de {g.name} (CSV)</span>
                          </a>
                        </div>
                        {data.active && (
                          <details className={styles.disclosure}>
                            <summary>Editar grupo {g.name}</summary>
                            <SchoolForm
                              operation="update-group"
                              space={space.id}
                              button="Guardar cambios del grupo"
                            >
                              <input
                                type="hidden"
                                name="groupId"
                                value={g.id}
                              />
                              <label>
                                Nombre del aula que editas
                                <input
                                  name="name"
                                  required
                                  maxLength={64}
                                  defaultValue={g.name}
                                />
                              </label>
                              <label>
                                Curso del aula que editas
                                <input
                                  name="course"
                                  required
                                  maxLength={80}
                                  defaultValue={g.course}
                                />
                              </label>
                              {data.role === "owner" && (
                                <label>
                                  Persona a cargo del grupo
                                  <select
                                    name="responsible"
                                    defaultValue={
                                      data.team.some(
                                        (m) => m.subject === g.teacher,
                                      )
                                        ? (g.teacher ?? "")
                                        : ""
                                    }
                                  >
                                    <option value="">
                                      Titular del espacio
                                    </option>
                                    {data.team.map((m) => (
                                      <option key={m.subject} value={m.subject}>
                                        {m.email}
                                      </option>
                                    ))}
                                  </select>
                                </label>
                              )}
                              {data.role === "owner" && (
                                <p>
                                  Cambiar de docente conserva las actividades y
                                  los resultados. Los lectores del grupo
                                  necesitarán un código nuevo.
                                </p>
                              )}
                            </SchoolForm>
                          </details>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
              {!family && !data.profiles.length && (
                <p>
                  Crea un grupo, añade un lector con un alias y asígnale su
                  primera actividad.
                </p>
              )}
              {!family && data.profiles.length > 0 && (
                <ReaderDirectory
                  key={space.id}
                  profiles={data.profiles.map(
                    ({
                      id,
                      alias,
                      level,
                      groupId,
                      archived,
                      assigned,
                      finished,
                      understood,
                      booksFinished,
                    }) => ({
                      id,
                      alias,
                      level,
                      groupId,
                      archived,
                      assigned,
                      finished,
                      understood,
                      booksFinished,
                    }),
                  )}
                  groups={data.groups.map(({ id, name, course }) => ({
                    id,
                    name,
                    course,
                  }))}
                  space={space.id}
                />
              )}
              {data.active && !family && data.groupsFull && (
                <p id="crear-grupo">
                  El plan alcanzó su cupo de grupos. Los grupos existentes
                  siguen disponibles. <Link href="/colegios#estimate-title">Cotizar plan escolar</Link>
                </p>
              )}
              {data.active && !family && !data.groupsFull && (
                <details
                  className={styles.disclosure}
                  id="crear-grupo"
                  open={openingGroup || undefined}
                >
                  <summary>Crear grupo o curso</summary>
                  <SchoolForm
                    space={space.id}
                    operation="group"
                    button="Guardar grupo"
                  >
                    <input
                      type="hidden"
                      name="creationId"
                      value={randomUUID()}
                    />
                    <label>
                      Nombre del grupo
                      <input name="name" required maxLength={64} />
                    </label>
                    <label>
                      Curso
                      <input name="course" required maxLength={80} />
                    </label>
                    {data.team.length > 0 && (
                      <label>
                        Docente responsable
                        <select name="responsible">
                          <option value="">Yo</option>
                          {data.team.map((m) => (
                            <option value={m.subject} key={m.subject}>
                              {m.email}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                  </SchoolForm>
                </details>
              )}
              {data.active && (family || data.groups.length > 0) && (
                <ReaderForm family={family} initiallyOpen={openingReader}>
                  <SchoolForm
                    space={space.id}
                    operation="profile"
                    button={
                      creatingReal
                        ? "Autorizar y crear perfil"
                        : "Guardar lector"
                    }
                  >
                    {family && (
                      <input type="hidden" name="showReaderCard" value="yes" />
                    )}
                    {family && material && (
                      <input
                        type="hidden"
                        name="returnMaterial"
                        value={material.id}
                      />
                    )}
                    <input
                      type="hidden"
                      name="creationId"
                      value={randomUUID()}
                    />
                    <label>
                      Alias del lector
                      <ReaderAliasInput
                        focusOnOpen={
                          !creatingReal && (creating || openingReader)
                        }
                      />
                    </label>
                    {creatingReal ? (
                      <p>
                        Usa un apodo, sin nombre completo, fecha de nacimiento
                        ni datos de contacto.
                      </p>
                    ) : (
                      <>
                        <label className={styles.check}>
                          <input required type="checkbox" name="synthetic" />
                          Este lector es ficticio. Usaré datos de ejemplo y no
                          asociaré el perfil a un menor real.
                        </label>
                        <p>
                          Elige un apodo. Cada etapa puede cambiarse según cómo
                          lee hoy.
                        </p>
                      </>
                    )}
                    <StageChoice />
                    {creatingReal && <ParentConsentFields />}
                    {!family && (
                      <label>
                        Grupo
                        <select name="groupId" required>
                          {data.groups.map((g) => (
                            <option value={g.id} key={g.id}>
                              {g.name} · {g.course}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                    {family &&
                      !creatingReal &&
                      !personal &&
                      data.team.length > 0 && (
                        <label>
                          Adulto que acompaña
                          <select name="responsible">
                            <option value="">Yo</option>
                            {data.team.map((m) => (
                              <option value={m.subject} key={m.subject}>
                                {m.email}
                              </option>
                            ))}
                          </select>
                        </label>
                      )}
                    <ReaderCredentialFields optional />
                  </SchoolForm>
                  {family && (
                    <Link href={route(space.id) + "#lectores"}>
                      Volver a mis lecturas
                    </Link>
                  )}
                </ReaderForm>
              )}
            </section>
          )}
          {showReaders && profile && (
            <section
              key={profile.id}
              id="perfil"
              className={styles.card}
              tabIndex={-1}
            >
              <h2>
                {restrictedRealReader ? "Ficha de" : "Progreso de"}{" "}
                {profile.alias}
              </h2>
              {!family && (
                <p>
                  <BackToReaderDirectory
                    groups={data.groups.map(({ id }) => ({ id }))}
                    space={space.id}
                  />
                </p>
              )}
              {profile.parentConsent && data.role === "owner" && (
                <ParentConsentStatus
                  space={space.id}
                  profile={profile.id}
                  consent={profile.parentConsent}
                  processingAllowed={processingAllowed}
                />
              )}
              {profile.schoolConsent && (
                <section className={styles.parentStatus} aria-label="Autorización escolar">
                  <h3>Autorización escolar</h3>
                  <p>{profile.schoolConsent.revokedAt !== null ? "Autorización retirada o cerrada." : processingAllowed ? "Autorización vigente confirmada por su tutor." : "Acceso en pausa."}</p>
                  <Link href="/privacidad/colegios">Consultar el aviso escolar</Link>
                </section>
              )}
              {!restrictedRealReader && (
                <>
                  <Link
                    href={
                      "/aula/semana?" +
                      new URLSearchParams({
                        espacio: space.id,
                        perfil: profile.id,
                      })
                    }
                  >
                    Plan y avance semanal
                  </Link>
                  {" · "}
                  <Link
                    href={
                      "/aula/ruta?" +
                      new URLSearchParams({
                        espacio: space.id,
                        perfil: profile.id,
                      })
                    }
                  >
                    Ruta individual y próxima lectura
                  </Link>
                  {" · "}
                  <a
                    href={
                      "/aula/informe?" +
                      new URLSearchParams({
                        espacio: space.id,
                        perfil: profile.id,
                      })
                    }
                  >
                    Descargar informe de este lector (CSV)
                  </a>
                </>
              )}
              {data.role === "owner" && (
                <details className={styles.disclosure}>
                  <summary>Privacidad y corrección del perfil</summary>
                  <a
                    href={
                      "/aula/expediente?" +
                      new URLSearchParams({
                        espacio: space.id,
                        perfil: profile.id,
                      })
                    }
                  >
                    Descargar expediente con actividades, metas y observaciones
                    (JSON)
                  </a>
                  <SchoolForm
                    space={space.id}
                    profile={profile.id}
                    operation="rectify-alias"
                    button="Guardar alias corregido"
                  >
                    <label>
                      Alias corregido
                      <input
                        name="alias"
                        required
                        minLength={2}
                        maxLength={32}
                        defaultValue={profile.alias}
                      />
                    </label>
                  </SchoolForm>
                  {profile.syntheticDeclaredAt == null &&
                    !profile.parentConsent && !profile.schoolReader && (
                      <SchoolForm
                        space={space.id}
                        profile={profile.id}
                        operation="confirm-synthetic"
                        button="Confirmar perfil de ejemplo"
                      >
                        <p>
                          Este perfil es anterior a la declaración de datos
                          ficticios. Las actividades quedan bloqueadas hasta su
                          revisión. Si corresponde a una persona real, solicita
                          la retirada por el canal de privacidad.
                        </p>
                        <label className={styles.check}>
                          <input required type="checkbox" name="synthetic" />
                          He revisado el perfil. Su historial y sus asignaciones
                          son ficticios.
                        </label>
                      </SchoolForm>
                    )}
                </details>
              )}
              {!restrictedRealReader && (
                <>
                  <p>
                    <strong>{stages[profile.level].name}</strong> ·{" "}
                    {stages[profile.level].ages}. El nivel se elige por las
                    habilidades que está practicando.
                  </p>
                  {practice && (
                    <p>
                      {practice.evidence} {practice.activity}
                    </p>
                  )}
                  {report ? (
                    report.tasks.length > 0 ? (
                      <ul className={styles.roster}>
                        {report.tasks.map((t, i) => (
                          <li key={i}>
                            <span>{t.title}</span>
                            <small>
                              {t.completedAt
                                ? t.format === "book"
                                  ? "Libro terminado"
                                  : t.understood
                                  ? "Resolvió la pregunta" +
                                    (t.attempts === 2
                                      ? " con pista"
                                      : " al primer intento")
                                  : "Para conversar juntos"
                                : t.attempts
                                  ? "En práctica con pista"
                                  : "Pendiente"}
                            </small>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p>Aún no tiene actividades asignadas.</p>
                    )
                  ) : (
                    <p>
                      No se pudo recuperar el detalle. Vuelve a abrir el perfil.
                    </p>
                  )}
                </>
              )}
              {!restrictedRealReader && (
                <section
                  className={styles.readerAccess}
                  aria-labelledby="acceso-del-lector"
                >
                  <h3 id="acceso-del-lector">Acceso del lector</h3>
                  {profile.username ? (
                    <p>
                      Usuario para entrar: <strong>{profile.username}</strong>
                    </p>
                  ) : (
                    <p>
                      Aún no tiene usuario. Puedes crearlo o darle un código de
                      estudiante.
                    </p>
                  )}
                </section>
              )}
              {!profile.archived && data.active && processingAllowed && (
                <>
                  <details className={styles.disclosure}>
                    <summary>
                      {profile.username
                        ? "Restablecer contraseña"
                        : "Crear usuario y contraseña"}
                    </summary>
                    <SchoolForm
                      space={space.id}
                      profile={profile.id}
                      operation="reader-credentials"
                      button={
                        profile.username
                          ? "Guardar nueva contraseña"
                          : "Guardar usuario y contraseña"
                      }
                    >
                      <ReaderCredentialFields username={profile.username} />
                    </SchoolForm>
                  </details>
                  <SchoolForm
                    space={space.id}
                    profile={profile.id}
                    operation="entry"
                    button="Crear código de estudiante"
                  />
                  <p>
                    El lector escribe su usuario y su contraseña, o su código,
                    en la <Link href="/aprender">entrada de estudiantes</Link>.
                    Crear otro código cierra el acceso anterior.
                  </p>
                  <details className={styles.disclosure}>
                    <summary>Ajustar etapa</summary>
                    <SchoolForm
                      space={space.id}
                      profile={profile.id}
                      operation="level"
                      button="Guardar etapa"
                    >
                      <StageChoice initial={profile.level} />
                    </SchoolForm>
                  </details>
                </>
              )}
              <details className={styles.disclosure}>
                <summary>Gestionar perfil</summary>
                {data.active &&
                  data.role === "owner" &&
                  !profile.parentConsent && !profile.schoolReader &&
                  (family ? data.team.length > 0 : data.groups.length > 1) && (
                    <SchoolForm
                      operation="transfer"
                      space={space.id}
                      profile={profile.id}
                      button="Actualizar responsable"
                    >
                      <p>
                        El cambio conserva sus actividades y cierra sus accesos
                        anteriores.
                      </p>
                      {family ? (
                        <label>
                          Adulto responsable
                          <select
                            name="responsible"
                            defaultValue={
                              data.team.some(
                                (m) => m.subject === profile.guardianId,
                              )
                                ? (profile.guardianId ?? "")
                                : ""
                            }
                          >
                            <option value="">Yo</option>
                            {data.team.map((m) => (
                              <option key={m.subject} value={m.subject}>
                                {m.email}
                              </option>
                            ))}
                          </select>
                        </label>
                      ) : (
                        <label>
                          Mover al grupo
                          <select
                            name="groupId"
                            defaultValue={profile.groupId ?? ""}
                          >
                            {data.groups.map((g) => (
                              <option key={g.id} value={g.id}>
                                {g.name} · {g.course}
                              </option>
                            ))}
                          </select>
                        </label>
                      )}
                    </SchoolForm>
                  )}
                {(!profile.schoolReader || data.role === "owner") && (!restrictedRealReader || !profile.archived) && (
                  <SchoolForm
                    operation={profile.archived ? "restore" : "archive"}
                    space={space.id}
                    profile={profile.id}
                    button={
                      profile.archived ? "Reactivar lector" : "Archivar lector"
                    }
                  >
                    <p>
                      Archivar libera su plaza, cierra el acceso de estudiante y
                      conserva su avance.
                    </p>
                  </SchoolForm>
                )}
                {Boolean(profile.archived) && data.role === "owner" && (
                  <SchoolForm
                    operation="delete-profile"
                    space={space.id}
                    profile={profile.id}
                    button="Eliminar perfil y progreso"
                  >
                    <label className={styles.check}>
                      <input type="checkbox" required name="confirm" /> Confirmo
                      que quiero eliminar definitivamente este perfil y su
                      progreso.
                    </label>
                  </SchoolForm>
                )}
              </details>
            </section>
          )}
          {showActivities && (
          <FamilyTools
            family={family}
            title="Preparar y reutilizar materiales"
            initiallyOpen={Boolean(query.material) || query.vista === "actividades"}
          >
            <MaterialLibrary
              key={space.id}
              space={space.id}
              data={data}
              material={material}
              missing={Boolean(query.material && !material)}
            />
            {data.active && (
              <section className={styles.card} id="preparar">
                <div className={styles.heading}>
                  <NotebookPen aria-hidden="true" />
                  <h2>Preparar una actividad</h2>
                </div>
                <p>
                  Elige una actividad con pregunta o comparte un cuento como un
                  libro de aula.
                </p>
                <AssignmentForm key={space.id} space={space.id} data={data} />
              </section>
            )}
          </FamilyTools>
          )}
          {family && showReaders && (
            <FamilyTools family title="Herramientas del espacio">
              {workspaceTools}
            </FamilyTools>
          )}
        </>
      )}
    </div>
  );
}
