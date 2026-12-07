import Link from "next/link";
import Image from "next/image";
import { redirect } from "next/navigation";
import { ArrowRight, BookOpen, Compass, UsersRound } from "lucide-react";
import { CompanionPlanner } from "@/components/companion-planner";
import { ReadingWorkspace } from "@/components/reading-workspace";
import { requireAdultReadingAccess } from "@/lib/reading-access";
import { adultServiceRequest, workspaceRequest } from "@/lib/workspace-client";
import {
  allowsReaderProcessing,
  stages,
  type Dashboard,
  type TaskResult,
} from "@/lib/learning";
import {
  observedConversation,
  recentPractice,
  type WeeklyReport,
} from "@/lib/weekly-plan";
import { getLevel, stories } from "@/lib/stories";
import { getConversationMoment, getReadingGoal } from "@/lib/reading";
import { storyCatalogue } from "@/lib/story-catalogue";
import art from "@/public/images/portada-lectura-compartida.webp";
import s from "./guide.module.css";

export const metadata = {
  title: "Acompañar",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";
type Space = { id: string; name: string; kind: "family" | "school" };
type Query = {
  espacio?: string;
  perfil?: string;
  cuento?: string;
  nivel?: string;
  objetivo?: string;
  momento?: string;
};

export default async function Guide({
  searchParams,
}: {
  searchParams: Promise<Query>;
}) {
  const { scope } = await requireAdultReadingAccess();
  const query = await searchParams;
  const list = await workspaceRequest("list");
  if (list.status === 401) redirect("/cuenta");
  const spaces: Space[] = list.ok ? (await list.json()).workspaces : [];
  const space = query.espacio
    ? spaces.find((item) => item.id === query.espacio)
    : spaces.length === 1
      ? spaces[0]
      : undefined;
  const dash = space
    ? await adultServiceRequest("learning", {
        operation: "dashboard",
        input: { workspaceId: space.id },
      })
    : null;
  if (dash?.status === 401) redirect("/cuenta");
  const data: Dashboard | null = dash?.ok ? await dash.json() : null;
  const readers =
    data?.profiles.filter(
      (item) => !item.archived && allowsReaderProcessing(item),
    ) ?? [];
  const reader = query.perfil
    ? readers.find((item) => item.id === query.perfil)
    : readers.length === 1
      ? readers[0]
      : undefined;
  const args =
    space && reader ? { workspaceId: space.id, profileId: reader.id } : null;
  const [weeklyReply, historyReply] = args
    ? await Promise.all(
        ["weekly-report", "report"].map((operation) =>
          adultServiceRequest("learning", { operation, input: args }),
        ),
      )
    : [null, null];
  if (weeklyReply?.status === 401 || historyReply?.status === 401)
    redirect("/cuenta");
  const week: WeeklyReport | null = weeklyReply?.ok
    ? await weeklyReply.json()
    : null;
  const history: { tasks: TaskResult[] } | null = historyReply?.ok
    ? await historyReply.json()
    : null;
  const recent = history?.tasks
    .filter((t) => t.completedAt !== null)
    .sort((a, b) => b.completedAt! - a.completedAt!)
    .slice(0, 3);
  const practice = week && recentPractice(week);
  const current = week?.weeks[0];
  const note = week && observedConversation(week);
  const params = new URLSearchParams(space ? { espacio: space.id } : {});
  if (reader) params.set("perfil", reader.id);
  const aula = space ? "/aula?" + params : "/aula";
  const failed = !list.ok || (dash && !dash.ok);
  const chooseSpace = spaces.length > 1 || (spaces.length === 1 && !space);
  const chooseReader =
    space && (readers.length > 1 || (readers.length === 1 && !reader));
  const prepareReader =
    space?.kind === "family" && data?.active
      ? aula + "&accion=lector#alias-del-lector"
      : aula + "#lectores";
  const planStory = stories.find((story) => story.id === query.cuento)?.id;
  const planLevel = getLevel(query.nivel);
  const planGoal = getReadingGoal(query.objetivo);
  const planMoment = getConversationMoment(query.momento);
  return (
    <article className={s.page}>
      <header className={s.hero}>
        <div>
          <p className={s.kicker}>Guía de acompañamiento</p>
          <h1>
            {space?.kind === "school"
              ? "Acompañar al grupo"
              : "Acompañar una lectura"}
          </h1>
          <p>
            Elige un lector, revisa lo que consiguió y preparen juntos la
            siguiente lectura.
          </p>
          <div className={s.heroActions}>
            <a className={s.primary} href="#mis-lectores">
              <UsersRound aria-hidden="true" size={18} />
              Mis lectores
            </a>
            <a className={s.textLink} href="#leer-juntos">
              Preparar una actividad <ArrowRight aria-hidden="true" size={16} />
            </a>
            <Link className={s.textLink} href="/herramientas">
              Herramientas de lectura <ArrowRight aria-hidden="true" size={16} />
            </Link>
          </div>
        </div>
        <div className={s.art}>
          <Image src={art} alt="" sizes="(max-width:700px) 100vw, 32vw" />
        </div>
      </header>
      <section
        id="mis-lectores"
        className={s.workspace}
        aria-labelledby="workspace-title"
      >
        <div className={s.bar}>
          <div>
            <p className={s.kicker}>Seguimiento privado</p>
            <h2 id="workspace-title">Mis lectores</h2>
          </div>
          <Link href="/panel">Gestionar mis espacios</Link>
        </div>
        {failed ? (
          <p role="status">
            No se pudo consultar el seguimiento.{" "}
            <Link href="/acompanar">Volver a intentarlo</Link>
          </p>
        ) : (
          <>
            {(chooseSpace || chooseReader) && (
              <div className={s.selectors}>
                {chooseSpace && (
                  <form action="/acompanar" method="get">
                    <label>
                      Espacio de lectura
                      <select
                        name="espacio"
                        defaultValue={space?.id ?? ""}
                        required
                      >
                        <option value="" disabled>
                          Elegir espacio
                        </option>
                        {spaces.map((item) => (
                          <option key={item.id} value={item.id}>
                            {item.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <button>Cambiar espacio</button>
                  </form>
                )}
                {chooseReader && (
                  <form action="/acompanar" method="get">
                    <input type="hidden" name="espacio" value={space.id} />
                    <label>
                      Lector que acompañas
                      <select
                        name="perfil"
                        defaultValue={reader?.id ?? ""}
                        required
                      >
                        <option value="" disabled>
                          Elegir lector
                        </option>
                        {readers.map((item) => (
                          <option key={item.id} value={item.id}>
                            {item.alias}
                          </option>
                        ))}
                      </select>
                    </label>
                    <button>Ver seguimiento</button>
                  </form>
                )}
              </div>
            )}
            {!spaces.length ? (
              <p>
                Crea un espacio de lectura para organizar perfiles y
                actividades. <Link href="/panel">Configurar mi espacio</Link>
              </p>
            ) : !space ? (
              <p>Elige uno de tus espacios para ver sus lectores.</p>
            ) : !readers.length ? (
              <p>
                Prepara un perfil para consultar su progreso y acordar una meta.{" "}
                <Link href={prepareReader}>Preparar un perfil lector</Link>
              </p>
            ) : !reader ? (
              <p>
                Selecciona un lector de este espacio para ver sus actividades y
                metas.
              </p>
            ) : (
              <>
                <div className={s.readerHead}>
                  <div>
                    <p className={s.kicker}>
                      {space.name} · {stages[reader.level].name}
                    </p>
                    <h3>El recorrido de {reader.alias}</h3>
                  </div>
                  <Link href={aula}>Abrir su perfil</Link>
                </div>
                <div className={s.insights}>
                  <section>
                    <p className={s.kicker}>Esta semana</p>
                    <h4>Meta de lectura</h4>
                    {current ? (
                      <>
                        <p>
                          <strong>
                            {current.alone + current.hinted + current.review}
                          </strong>{" "}
                          actividades terminadas
                          {current.target
                            ? " de una meta de " + current.target
                            : ". Todavía no se ha fijado una meta"}
                          .
                        </p>
                        <p>
                          Al primer intento: {current.alone}. Con pista:{" "}
                          {current.hinted}. Para conversar: {current.review}.
                        </p>
                      </>
                    ) : (
                      <p>No se pudo consultar el avance semanal.</p>
                    )}
                    <Link href={"/aula/semana?" + params}>
                      Consultar y ajustar la meta
                    </Link>
                  </section>
                  <section>
                    <p className={s.kicker}>Próxima práctica</p>
                    <h4>{practice?.label ?? "Elegir una lectura"}</h4>
                    <p>
                      {practice?.activity ??
                        "Elige un texto de su etapa y acompaña con una pregunta abierta."}
                    </p>
                    {practice && <p>{practice.evidence}</p>}
                    <Link href={"/aula/ruta?" + params}>
                      Ver la ruta individual
                    </Link>
                  </section>
                </div>
                <section className={s.history}>
                  <h4>Últimas actividades terminadas</h4>
                  {!recent ? (
                    <p>No se pudo cargar el historial.</p>
                  ) : recent.length === 0 ? (
                    <p>
                      Aún no hay actividades terminadas. Las que completen
                      aparecerán aquí.
                    </p>
                  ) : (
                    <ul>
                      {recent.map((task, i) => (
                        <li key={i}>
                          <strong>{task.title}</strong>
                          <span>
                            {task.format === "book"
                              ? "Libro terminado"
                              : task.understood
                              ? task.attempts === 1
                                ? "Al primer intento"
                                : "Con pista"
                              : "Para conversar"}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                  {note && (
                    <p>
                      Observación de la semana del {note.week}: {note.label}.{" "}
                      {note.activity}
                    </p>
                  )}
                  <Link href={aula}>Ver actividades y asignaciones</Link>
                </section>
              </>
            )}
          </>
        )}
      </section>
      <div id="leer-juntos" className={s.planner}>
        <ReadingWorkspace scope={scope}>
          <CompanionPlanner
            key={`${space?.id}:${reader?.id}:${planStory}:${planLevel}:${planGoal}:${planMoment}`}
            stories={storyCatalogue(stories)}
            space={space?.id}
            reader={reader?.id}
            initialStory={planStory}
            initialLevel={planLevel}
            initialGoal={planGoal}
            initialMoment={planMoment}
          />
        </ReadingWorkspace>
      </div>
      <details className={s.notes}>
        <summary>
          <Compass size={19} aria-hidden="true" /> Orientaciones para leer en
          compañía
        </summary>
        <p>
          Antes de leer, miren la portada y hagan una predicción. Durante la
          lectura, pidan una frase que apoye la idea. Al terminar, escuchen cómo
          lo cuenta con sus palabras. Adapten la dificultad después de observar
          otra lectura.
        </p>
        <p>
          El planificador recupera los marcadores de lectura de esta cuenta en
          este navegador. El seguimiento por lector procede de su espacio
          autorizado. Para interpretar sus respuestas, consideren el texto, la
          ayuda recibida y la explicación del niño.
        </p>
        <p>
          <a href="https://ies.ed.gov/ncee/rel/reading-comprehension-k-3/family--caregiver-activities">
            Actividades de comprensión para familias del IES
          </a>{" "}
          ·{" "}
          <a href="https://educationendowmentfoundation.org.uk/education-evidence/guidance-reports/literacy-kS2">
            Guía de alfabetización de la EEF
          </a>
        </p>
      </details>
      <nav className={s.resources} aria-label="Recursos para personas adultas">
        <BookOpen aria-hidden="true" size={19} />
        <Link href="/recorrido">
          Ver cómo funciona en familia y en el colegio
        </Link>
        <Link href="/colegios">Consultar la propuesta para colegios</Link>
        <Link href="/ayuda">Centro de ayuda</Link>
      </nav>
    </article>
  );
}
