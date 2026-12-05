import Link from "next/link";
import { ArrowLeft, ClipboardList } from "lucide-react";
import { requireAdultReadingAccess } from "@/lib/reading-access";
import { stages, type Stage } from "@/lib/learning";
import {
  pilotReading,
  pilotSkills,
  type PilotForm,
  type PilotSkill,
} from "@/lib/pilot-reading";
import { PilotComparison, PrintPilotSheet } from "./comparison";
import styles from "./pilot.module.css";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Observar el aprendizaje lector",
  robots: { index: false, follow: false },
};

const skills = Object.keys(pilotSkills) as PilotSkill[];

export default async function ReadingPilot({
  searchParams,
}: {
  searchParams: Promise<{
    etapa?: string;
    ficha?: string;
    vista?: string;
    orden?: string;
    espacio?: string;
    grupo?: string;
  }>;
}) {
  await requireAdultReadingAccess();
  const { etapa, ficha, vista, orden, espacio, grupo } = await searchParams;
  const stage =
    typeof etapa === "string" && Object.hasOwn(stages, etapa)
      ? (etapa as Stage)
      : "inicial";
  const order = orden === "ba" ? "ba" : "ab";
  const first = order === "ab" ? "a" : "b";
  const second = first === "a" ? "b" : "a";
  const form = ficha === "a" || ficha === "b" ? ficha : first;
  const probe = pilotReading[stage][form];
  const learner = vista === "lector";
  const context =
    typeof espacio === "string" && typeof grupo === "string"
      ? { espacio, grupo }
      : null;
  const back = context
    ? "/aula/grupo?" + new URLSearchParams(context)
    : "/aula";
  const pilotUrl = (
    targetStage: Stage,
    targetForm: PilotForm,
    view = "docente",
    readingOrder = order,
  ) =>
    "/aula/piloto?" +
    new URLSearchParams({
      etapa: targetStage,
      ficha: targetForm,
      vista: view,
      orden: readingOrder,
      ...context,
    });
  return (
    <div className={styles.page} data-pilot-sheet={learner || undefined}>
      <nav className={styles.toolbar} aria-label="Navegación de la ficha">
        <Link href={learner ? pilotUrl(stage, form) : back}>
          <ArrowLeft size={17} aria-hidden="true" />
          {learner ? "Volver a la guía docente" : "Volver al aula"}
        </Link>
        {learner && <PrintPilotSheet />}
      </nav>
      {learner ? (
        <article className={styles.sheet}>
          <p className={styles.folio}>
            LeeContigo · Ficha {form.toUpperCase()}
          </p>
          <h1>{probe.title}</h1>
          <p>
            {stages[stage].name} · {probe.genre}
          </p>
          <div className={styles.passage}>
            {probe.passage.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
          </div>
          <h2>Lee, explica y escribe</h2>
          <p>
            Vuelve al texto cuando lo necesites. Puedes escribir o dibujar en
            esta hoja o en tu cuaderno.
          </p>
          <ol className={styles.prompts}>
            {skills.map((skill) => (
              <li key={skill}>{probe.tasks[skill].prompt}</li>
            ))}
          </ol>
        </article>
      ) : (
        <>
          <header className={styles.hero}>
            <ClipboardList size={28} aria-hidden="true" />
            <div>
              <h1>Observar el aprendizaje lector</h1>
              <p>
                Dos textos nuevos para observar cómo el lector aplica lo que
                practicó.
              </p>
            </div>
          </header>
          <nav className={styles.choices} aria-label="Etapa de las fichas">
            {(Object.keys(stages) as Stage[]).map((key) => (
              <Link
                key={key}
                href={pilotUrl(key, first)}
                aria-current={stage === key ? "page" : undefined}
              >
                {stages[key].name}
              </Link>
            ))}
          </nav>
          <section
            className={styles.panel}
            aria-labelledby="organizar-observacion"
          >
            <h2 id="organizar-observacion">Preparar las dos observaciones</h2>
            <ol className={styles.prompts}>
              <li>
                Muestra solo la primera ficha. Mantén los apoyos de acceso
                habituales, como letra grande o leer la consigna en voz alta.
              </li>
              <li>
                Deja que el lector intente cada actividad. Si necesita ayuda, da
                la pista indicada y vuelve a observar.
              </li>
              <li>
                Después de practicar con otros textos, presenta la segunda ficha
                en otro día con los mismos apoyos de acceso.
              </li>
            </ol>
            <p>
              En el ensayo del colegio, alternen el orden entre lectores.
              Comparen por habilidad y dejen en blanco lo que no pudieron
              observar. Registra como ayuda para resolver la actividad la pista
              del criterio que estás observando.
            </p>
            <Link
              className="button button-outline"
              href={
                "/aula/piloto/calibrar?" +
                new URLSearchParams({
                  etapa: stage,
                  ficha: form,
                  orden: order,
                  ...context,
                })
              }
            >
              Ensayar la pauta entre docentes
            </Link>
            <nav
              className={`${styles.choices} ${styles.sheetOrder}`}
              aria-label="Orden de las fichas"
            >
              <Link
                href={pilotUrl(stage, "a", "docente", "ab")}
                aria-current={order === "ab" ? "page" : undefined}
              >
                Primero A, luego B
              </Link>
              <Link
                href={pilotUrl(stage, "b", "docente", "ba")}
                aria-current={order === "ba" ? "page" : undefined}
              >
                Primero B, luego A
              </Link>
            </nav>
          </section>
          <section className={styles.panel} aria-labelledby="guia-ficha">
            <nav className={styles.choices} aria-label="Ficha para revisar">
              {([first, second] as const).map((key, index) => (
                <Link
                  key={key}
                  href={pilotUrl(stage, key)}
                  aria-current={form === key ? "page" : undefined}
                >
                  {index === 0 ? "Primera" : "Segunda"} · Ficha{" "}
                  {key.toUpperCase()}
                </Link>
              ))}
            </nav>
            <h2 id="guia-ficha">{probe.title}</h2>
            <p>
              {probe.genre} · {stages[stage].name}
            </p>
            <Link
              className="button button-outline"
              href={pilotUrl(stage, form, "lector")}
            >
              Abrir ficha del lector
            </Link>
            <div className={styles.rubric}>
              {skills.map((skill) => (
                <details key={skill} className={styles.criterion}>
                  <summary>{pilotSkills[skill]}</summary>
                  <p>
                    <strong>Consigna</strong> {probe.tasks[skill].prompt}
                  </p>
                  <p>
                    <strong>Qué observar</strong> {probe.tasks[skill].evidence}
                  </p>
                  <p>
                    <strong>Si necesita ayuda</strong> {probe.tasks[skill].cue}
                  </p>
                </details>
              ))}
            </div>
            <p>
              Si completa el criterio con la pista, marca «Lo hizo con ayuda».
              Si aún no lo completa, marca «Sigue practicando». Si lo completa
              por su cuenta, regístralo así.
            </p>
          </section>
          <PilotComparison
            key={stage + order}
            first={pilotReading[stage][first].title}
            second={pilotReading[stage][second].title}
          />
          <p className={styles.note}>
            Material de ensayo. La dificultad de las fichas y el impacto en el
            aprendizaje se comprobarán en un piloto autorizado.
          </p>
        </>
      )}
    </div>
  );
}
