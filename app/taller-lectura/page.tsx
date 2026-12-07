import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, BookOpen, ClipboardList } from "lucide-react";
import { ReadingWorkspace } from "@/components/reading-workspace";
import {
  stages,
  type Stage,
  type WorkshopAssignment,
  type WorkshopVariant,
} from "@/lib/learning";
import {
  workshopCriteria,
  workshopCriterionKeys,
  workshopLesson,
} from "@/lib/literacy-workshop";
import { readingAccess, requireReadingAccess } from "@/lib/reading-access";
import { learnerRequest } from "@/app/aprender/session";
import { Workshop } from "./workshop";
import styles from "./workshop.module.css";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Taller de lectura y escritura",
  robots: { index: false, follow: false },
};

export default async function WorkshopPage({
  searchParams,
}: {
  searchParams: Promise<{
    etapa?: string;
    texto?: string;
    tarea?: string;
    resultado?: string;
    espacio?: string;
    perfil?: string;
  }>;
}) {
  const { etapa, texto, tarea, resultado, espacio, perfil } =
    await searchParams;
  const reader = tarea ? await readingAccess() : await requireReadingAccess();
  if (!reader || (tarea && reader.kind !== "student")) redirect("/aprender");
  const { scope, kind } = reader;
  let assignment: WorkshopAssignment | undefined;
  if (tarea) {
    const response = await learnerRequest("workshop-open", {
      assignmentId: tarea,
    });
    if (!response.ok) {
      return (
        <ReadingWorkspace scope={scope} kind={kind}>
          <section className={styles.page}>
            <h1>
              {response.status >= 500
                ? "No pudimos abrir tu práctica"
                : "Esta práctica no está disponible"}
            </h1>
            <Link href="/aprender">Volver a mis lecturas</Link>
          </section>
        </ReadingWorkspace>
      );
    }
    assignment = (await response.json()) as WorkshopAssignment;
  }
  const stage =
    assignment?.stage ??
    (etapa && Object.hasOwn(stages, etapa) ? (etapa as Stage) : "inicial");
  const variant =
    (assignment?.variant ?? texto) === "nuevo" ? "nuevo" : "primera";
  const newText = variant === "nuevo";
  const lesson = workshopLesson(stage, variant);
  const completed = assignment && assignment.completedAt !== null;
  const savedUrl = assignment
    ? "/taller-lectura?" +
      new URLSearchParams({ tarea: assignment.id, resultado: "guardado" })
    : "/taller-lectura";
  if (assignment && completed && resultado !== "repetir") {
    return (
      <ReadingWorkspace scope={scope} kind={kind}>
        <div className={styles.page}>
          <section className={styles.hero} aria-labelledby="practica-terminada">
            <BookOpen aria-hidden="true" />
            <div>
              <h1 id="practica-terminada">Práctica terminada</h1>
              <p>
                <strong>{lesson.title}</strong>
              </p>
              <p>Tu acompañante ya puede ver tu avance.</p>
              <div className={styles.actions}>
                {assignment.stage === "fluidez" && (
                  <Link
                    className={styles.textLink}
                    href={
                      "/herramientas/ortografia?" +
                      new URLSearchParams({
                        practica: "agua",
                        taller: assignment.id,
                      })
                    }
                  >
                    Practicar «tubo» y «tuvo»
                  </Link>
                )}
                <Link
                  className={styles.textLink}
                  href={
                    "/taller-lectura?" +
                    new URLSearchParams({
                      tarea: assignment.id,
                      resultado: "repetir",
                    })
                  }
                >
                  Volver a practicar
                </Link>
                <Link className={styles.textLink} href="/aprender">
                  Volver a mis lecturas
                </Link>
              </div>
            </div>
          </section>
        </div>
      </ReadingWorkspace>
    );
  }
  const weeklyContext =
    kind === "adult" && espacio && perfil ? { espacio, perfil } : null;
  const weeklyUrl = weeklyContext
    ? "/aula/semana?" + new URLSearchParams(weeklyContext)
    : "/aula";
  const workshopUrl = (key: Stage, variant: WorkshopVariant) =>
    "/taller-lectura?" +
    new URLSearchParams({ etapa: key, texto: variant, ...weeklyContext });
  const returnHref = assignment
    ? completed
      ? savedUrl
      : "/aprender"
    : weeklyContext
      ? weeklyUrl
      : "/herramientas";
  const returnLabel = assignment
    ? completed
      ? "Resultado de mi práctica"
      : "Mis lecturas"
    : weeklyContext
      ? "Plan semanal"
      : "Herramientas de lectura";
  return (
    <ReadingWorkspace scope={scope} kind={kind}>
      <div className={styles.page}>
        <Link className={styles.back} href={returnHref}>
          <ArrowLeft aria-hidden="true" size={18} /> {returnLabel}
        </Link>
        <header className={styles.hero}>
          <BookOpen aria-hidden="true" />
          <div>
            <h1>Taller de lectura y escritura</h1>
            <p>Lee un texto, prueba tus ideas y escribe con tus palabras.</p>
            <p>
              {completed
                ? "Estás repasando una práctica que ya terminaste. Tu avance anterior sigue guardado."
                : assignment
                  ? "Puedes retomar esta práctica en el mismo navegador. Tu acompañante verá el resultado cuando pulses «Terminar práctica»."
                  : "Al volver en este navegador, puedes continuar desde la siguiente actividad que te falta."}
            </p>
          </div>
        </header>
        {!assignment && (
          <>
            <nav className={styles.stages} aria-label="Etapas del taller">
              {(Object.keys(stages) as Stage[]).map((key) => (
                <Link
                  key={key}
                  href={workshopUrl(key, variant)}
                  aria-current={stage === key ? "page" : undefined}
                >
                  {stages[key].name}
                </Link>
              ))}
            </nav>
            <nav className={styles.texts} aria-label="Textos de la etapa">
              <Link
                href={workshopUrl(stage, "primera")}
                aria-current={!newText ? "page" : undefined}
              >
                Primera práctica
              </Link>
              <Link
                href={workshopUrl(stage, "nuevo")}
                aria-current={newText ? "page" : undefined}
              >
                Prueba con otro texto
              </Link>
            </nav>
          </>
        )}
        <Workshop
          key={`${scope}:${assignment?.id ?? lesson.title}`}
          lesson={lesson}
          assignmentId={completed ? undefined : assignment?.id}
          progress={
            completed
              ? undefined
              : {
                  scope,
                  id: assignment
                    ? `taller-asignado:${assignment.id}`
                    : `taller:${stage}:${variant}`,
                }
          }
          next={
            completed
              ? { href: savedUrl, label: "Volver a mi resultado" }
              : newText
                ? {
                    href: returnHref,
                    label: weeklyContext
                      ? "Volver al plan semanal"
                      : "Volver a herramientas",
                  }
                : {
                    href: workshopUrl(stage, "nuevo"),
                    label: "Leer el siguiente texto",
                  }
          }
        />
        {kind === "adult" && (
          <section
            id="guia-taller"
            className={styles.guide}
            aria-labelledby="taller-docente"
          >
            <ClipboardList aria-hidden="true" />
            <div>
              <h2 id="taller-docente">Qué observar al acompañar</h2>
              <dl>
                {workshopCriterionKeys.map((skill) => (
                  <div key={skill}>
                    <dt>{workshopCriteria[skill]}</dt>
                    <dd>{lesson.criteria[skill]}</dd>
                  </div>
                ))}
              </dl>
              <p>
                Pídele que lo intente antes de mostrarle el ejemplo. Registra en
                el plan semanal cuánto apoyo necesitó en esta práctica.
              </p>
              <details>
                <summary className={styles.textLink}>
                  Cómo acompañar la resolución
                </summary>
                <p>
                  Pídele que diga qué quiere averiguar y explique por qué eligió
                  esos datos. En «Dibujar los datos» puede mostrar cómo los
                  organizó. Después, pídele comprobar el resultado con sus
                  propias palabras antes de consultar el ejemplo.
                </p>
              </details>
              {stage === "fluidez" && (
                <details>
                  <summary className={styles.textLink}>
                    Cómo observar «tubo» y «tuvo»
                  </summary>
                  <p>
                    Después de terminar el taller, la práctica opcional ofrece
                    dos frases nuevas. Pídele que escriba la palabra que falta y
                    explique qué parte de la frase le ayudó a elegir. Observa si
                    distingue un objeto de una forma del verbo tener.
                  </p>
                </details>
              )}
              <Link
                className={`${styles.textLink} ${styles.guideLink}`}
                href={weeklyUrl}
              >
                {weeklyContext ? "Volver al plan semanal" : "Ir a mi aula"}
              </Link>
            </div>
          </section>
        )}
      </div>
    </ReadingWorkspace>
  );
}
