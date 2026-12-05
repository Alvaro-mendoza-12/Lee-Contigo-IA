import Link from "next/link";
import { redirect } from "next/navigation";
import { adultServiceRequest } from "@/lib/workspace-client";
import { stages, type Stage } from "@/lib/learning";
import {
  interests,
  modeNames,
  pathwayCatalog,
  stageSkills,
} from "@/servidor-cuentas/pathway-catalog.mjs";
import {
  skillTitle,
  type PathReport,
  type PathHistoryRow,
  type CatalogItem,
} from "@/lib/reader-path";
import {
  companionText,
  followUpDays,
} from "@/servidor-cuentas/reading-follow-up.mjs";
import { evidenceWindow } from "@/servidor-cuentas/pathway-evidence.mjs";
import { PathOverview, ActivityPreview } from "./overview";
import { PathForm } from "./form";
import { DraftWorkshop } from "./draft-workshop";
import styles from "./ruta.module.css";

export const metadata = {
  title: "Ruta individual de lectura",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";
type Query = {
  espacio?: string;
  perfil?: string;
  etapa?: string;
  tema?: string;
  genero?: string;
};
export default async function PathPage({
  searchParams,
}: {
  searchParams: Promise<Query>;
}) {
  const q = await searchParams;
  const space = q.espacio,
    profile = q.perfil;
  if (!space || !profile) redirect("/aula");
  const reply = await adultServiceRequest("learning", {
    operation: "path-report",
    input: { workspaceId: space, profileId: profile },
  });
  if (reply.status === 401) redirect("/cuenta");
  if (!reply.ok)
    return (
      <article className={styles.page}>
        <h1>Ruta individual de lectura</h1>
        <p>
          {reply.status >= 500
            ? "No se pudo cargar la ruta. Prueba en unos minutos."
            : "Elige un lector a tu cargo para abrir su ruta."}
        </p>
        <Link href="/aula">Volver al aula</Link>
      </article>
    );
  const report: PathReport = await reply.json();
  const scope = { space, profile };
  const query = new URLSearchParams({
    espacio: space,
    perfil: profile,
  }).toString();
  const stage = q.etapa ?? report.level;
  const items = pathwayCatalog.filter(
    (a) =>
      (stage === "todas" || a.level === stage) &&
      (!q.tema || a.topic === q.tema) &&
      (!q.genero || a.genre === q.genero) &&
      !report.withdrawn.includes(a.key),
  );
  function assign(item: CatalogItem) {
    const assigned = report.assigned.includes(item.key);
    if (!report.editable || (assigned && !report.groupName))
      return (
        <p>
          {assigned
            ? "Este lector ya tiene la actividad."
            : "Disponible solo para consulta."}
        </p>
      );
    return (
      <PathForm {...scope} part="assign" button="Confirmar asignación">
        <input type="hidden" name="activityKey" value={item.key} />
        {report.groupName ? (
          <label>
            Destinatario
            <select name="target" defaultValue={assigned ? "group" : "profile"}>
              <option value="profile">{report.alias}</option>
              <option value="group">Grupo completo · {report.groupName}</option>
            </select>
          </label>
        ) : (
          <input type="hidden" name="target" value="profile" />
        )}
        <label>
          <span>
            <input required type="checkbox" name="reviewed" /> He revisado la
            lectura original, su pregunta y su pista para estos lectores.
          </span>
        </label>
      </PathForm>
    );
  }
  function schedule(row: PathHistoryRow) {
    if (
      !report.editable ||
      row.completedAt === null ||
      report.readAt === undefined ||
      row.completedAt < report.readAt - evidenceWindow
    )
      return null;
    const key = companionText(row.key);
    if (!key || report.assigned.includes(key) || report.withdrawn.includes(key))
      return null;
    const item = pathwayCatalog.find(
      (entry) => entry.key === key && entry.level === report.level,
    );
    if (!item) return null;
    return (
      <div className={styles.answers}>
        <ActivityPreview
          item={item}
          label={`Programar seguimiento con «${item.title}»`}
        >
          <PathForm {...scope} part="follow-up" button="Programar lectura">
            <input type="hidden" name="baselineId" value={row.id} />
            <label>
              Cuándo podrá abrirla
              <select name="days" defaultValue="3" required>
                {followUpDays.map((days) => (
                  <option key={days} value={days}>
                    En {days} días
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>
                <input type="checkbox" name="reviewed" required /> Revisé el
                texto y la pregunta.
              </span>
            </label>
          </PathForm>
        </ActivityPreview>
      </div>
    );
  }
  return (
    <article className={styles.page}>
      <nav className={styles.nav} aria-label="Navegación del perfil">
        <Link href={"/aula?" + query + "#perfil"}>← Perfil del lector</Link>
        <Link href={"/aula/semana?" + query}>
          Metas y observaciones semanales
        </Link>
        <Link href={"/aula/semana?" + query + "#observaciones-del-taller"}>
          Seguimiento de escritura y resolución
        </Link>
        <a href="#biblioteca">Colección de actividades</a>
        <Link href={"/taller-lectura?etapa=" + report.level + "#guia-taller"}>
          Guía del taller de lectura y escritura
        </Link>
      </nav>
      <PathOverview
        report={report}
        assign={assign}
        schedule={schedule}
        observationScope={report.editable ? scope : undefined}
      />
      {report.editable && (
        <section className={styles.panel}>
          <h2>Lo que acuerdan al leer juntos</h2>
          <details className={styles.preview}>
            <summary>Cambiar interés, objetivo y edad orientativa</summary>
            <PathForm
              {...scope}
              part="preferences"
              button="Guardar preferencias"
            >
              <label>
                Tema que despierta curiosidad
                <select
                  name="interest"
                  defaultValue={report.preferences.interest ?? ""}
                >
                  <option value="">Por elegir</option>
                  {interests.map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </label>
              <label>
                Objetivo acordado con la familia o el docente
                <select
                  name="focus"
                  defaultValue={
                    stageSkills[report.level].includes(
                      report.preferences.focus ?? "",
                    )
                      ? (report.preferences.focus ?? "")
                      : ""
                  }
                >
                  <option value="">Orientarme por las respuestas</option>
                  {stageSkills[report.level].map((s) => (
                    <option key={s} value={s}>
                      {skillTitle(s)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Edad orientativa del lector
                <select
                  name="ageBand"
                  defaultValue={report.preferences.ageBand ?? ""}
                >
                  <option value="">Sin indicar</option>
                  <option value="6-7">6 a 7 años</option>
                  <option value="8-9">8 a 9 años</option>
                  <option value="10-12">10 a 12 años</option>
                </select>
              </label>
              <p>
                El interés ayuda a elegir el tema entre opciones adecuadas. La
                edad orienta la conversación. La etapa lectora se ajusta desde
                el perfil.
              </p>
            </PathForm>
          </details>
          <details className={styles.preview}>
            <summary>Anotar minutos de lectura compartida</summary>
            <PathForm
              {...scope}
              part="minutes"
              button="Guardar tiempo observado"
            >
              <input type="hidden" name="weekId" value={report.weekId} />
              <label>
                Total observado esta semana en minutos
                <input
                  type="number"
                  name="minutes"
                  min={1}
                  max={600}
                  defaultValue={report.minutes ?? ""}
                />
              </label>
              <p>
                Anota solo el tiempo que observaste leer. Puedes corregir el
                total o dejarlo vacío. El sitio no cronometra la pantalla ni usa
                los minutos para elegir la dificultad.
              </p>
            </PathForm>
          </details>
        </section>
      )}
      <section className={styles.panel} id="biblioteca">
        <h2>Colección de actividades originales</h2>
        <p>
          Filtra por etapa, género o tema. Abre una lectura para revisar el
          texto, la pregunta, las tres respuestas y la actividad de
          conversación.
        </p>
        {report.editable && <DraftWorkshop {...scope} stage={report.level} />}
        <form action="/aula/ruta#biblioteca" className={styles.filters}>
          <input type="hidden" name="espacio" value={space} />
          <input type="hidden" name="perfil" value={profile} />
          <label>
            Etapa del catálogo
            <select name="etapa" defaultValue={stage}>
              <option value="todas">Todas las etapas</option>
              {Object.keys(stages).map((l) => (
                <option key={l} value={l}>
                  {stages[l as Stage].name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Tema
            <select name="tema" defaultValue={q.tema ?? ""}>
              <option value="">Todos los temas</option>
              {interests.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          <label>
            Género o formato
            <select name="genero" defaultValue={q.genero ?? ""}>
              <option value="">Todos los formatos</option>
              {[...new Set(pathwayCatalog.map((a) => a.genre))]
                .sort()
                .map((x) => (
                  <option key={x}>{x}</option>
                ))}
            </select>
          </label>
          <button className="button">Filtrar actividades</button>
        </form>
        {items.length ? (
          <div className={styles.cards}>
            {items.map((a) => (
              <article key={a.key}>
                <h3>{a.title}</h3>
                <p>
                  {a.genre} · {a.topic}
                </p>
                <p>
                  {skillTitle(a.skill)} ·{" "}
                  {modeNames[a.mode as keyof typeof modeNames]}
                </p>
                <ActivityPreview item={a}>{assign(a)}</ActivityPreview>
              </article>
            ))}
          </div>
        ) : (
          <p>No hay lecturas con estos filtros. Prueba otro tema o etapa.</p>
        )}
      </section>
    </article>
  );
}
