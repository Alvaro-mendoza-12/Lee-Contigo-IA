import Link from "next/link";
import Image from "next/image";
import { ReadingTools } from "./reading-tools";
import { ClassroomBook } from "./classroom-book";
import { paginateClassroomBook } from "@/servidor-cuentas/classroom-book.mjs";
import readerStyles from "./lector.module.css";
import { learnerRequest } from "./session";
import {
  ReaderLoginForm,
  StudentAnswerForm,
  StudentBookForm,
  StudentCodeForm,
  StudentLogoutForm,
} from "./student-form";
import { LiveLibrary } from "./live-library";
import { ReaderTrail } from "./trail";
import { stages, type ChildWork } from "@/lib/learning";
import { workshopLesson } from "@/lib/literacy-workshop";
import { contextWords, isContextWordKey } from "@/lib/context-words";
import { readingDate } from "@/lib/reader-path";
import { skillNames } from "@/servidor-cuentas/pathway-catalog.mjs";
import styles from "../aula/learning.module.css";
export const metadata = {
  title: "Mis lecturas",
  robots: { index: false, follow: false },
};

export default async function LearningRoom({
  searchParams,
}: {
  searchParams: Promise<{ actividad?: string; filtro?: string }>;
}) {
  const { actividad, filtro } = await searchParams;
  const showCompleted = filtro === "terminadas";
  const response = await learnerRequest(
    "student-work",
    actividad ? { taskId: actividad } : {},
  );
  const work: ChildWork | null = response.ok ? await response.json() : null;
  const current = showCompleted && !actividad ? undefined : work?.activity;
  const nextReading = current?.completedAt
    ? work?.tasks.find((task) => task.completedAt === null)
    : undefined;
  const wordKey =
    current?.format === "book" ? undefined : current?.reviewedEditorialKey;
  const unavailable = response.status === 403 || response.status >= 500;
  const missingActivity = response.status === 404;

  if (!work && !unavailable && !missingActivity) {
    return (
      <div className={styles.shell} data-student-area="">
        <section
          className={readerStyles.entry}
          aria-labelledby="student-entry-title"
        >
          <header className={readerStyles.entryHero}>
            <div>
              <h1 id="student-entry-title">Mi espacio de lectura</h1>
              <p>Entra con tu usuario y tu contraseña.</p>
            </div>
            <Image
              src="/characters/luma/poster-v3.webp"
              width={112}
              height={112}
              alt=""
              loading="eager"
            />
          </header>
          <ReaderLoginForm />
          <section
            className={readerStyles.altEntry}
            aria-labelledby="student-code-title"
          >
            <h2 id="student-code-title">¿Tienes un código?</h2>
            <StudentCodeForm />
          </section>
          <footer className={readerStyles.entryFooter}>
            <p>
              Si comparten el dispositivo, entrar aquí cierra la sesión adulta.
            </p>
            <Link href="/">Volver a LeeContigo</Link>
          </footer>
        </section>
      </div>
    );
  }

  return (
    <div
      className={styles.shell}
      data-student-area=""
      data-reading-kind={work ? "student" : undefined}
    >
      <header className={readerStyles.hero}>
        <div>
          <h1>
            {work ? "Las lecturas de " + work.alias : "Mi espacio de lectura"}
          </h1>
          {work && <p>{stages[work.level].name}</p>}
        </div>
        <Image
          src="/characters/luma/poster-v3.webp"
          width={160}
          height={160}
          alt="Luma, tu compañera de lectura"
        />
      </header>
      {!work ? (
        <section className={styles.card}>
          {unavailable ? (
            <>
              <h2>
                {response.status === 403
                  ? "Tu aula está en pausa"
                  : "Tus lecturas no cargaron"}
              </h2>
              <p>
                Pide ayuda a tu acompañante o vuelve a intentarlo en un momento.
              </p>
              <Link href="/">Volver a LeeContigo</Link>
            </>
          ) : (
            <>
              <h2>Esta lectura no está disponible</h2>
              <Link href="/aprender">Volver a mis lecturas</Link>
            </>
          )}
        </section>
      ) : (
        <>
          <LiveLibrary key={work.scope} revision={work.revision}>
            {!!work.upcoming?.length && (
              <section
                className={styles.card}
                aria-labelledby="proximas-lecturas"
              >
                <h2 id="proximas-lecturas">Próximas lecturas</h2>
                <ul>
                  {work.upcoming.map(({ title, opensAt }) => (
                    <li key={`${title}-${opensAt}`}>
                      <strong>{title}</strong>
                      {" · Se abre el "}
                      <time dateTime={new Date(opensAt).toISOString()}>
                        {readingDate(opensAt)}
                      </time>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {!!work.workshopAssignments?.length && (
              <section
                className={readerStyles.workshop}
                aria-labelledby="practicas-para-mi"
              >
                <h2 id="practicas-para-mi">Mi taller de lectura</h2>
                <ul>
                  {[...work.workshopAssignments]
                    .sort(
                      (a, b) =>
                        Number(a.completedAt !== null) -
                        Number(b.completedAt !== null),
                    )
                    .map(({ id, stage, variant, completedAt }) => (
                      <li key={id}>
                        <Link
                          href={
                            "/taller-lectura?tarea=" + encodeURIComponent(id)
                          }
                        >
                          <strong>
                            {workshopLesson(stage, variant).title}
                          </strong>
                          <span>
                            {completedAt === null
                              ? "Abrir práctica"
                              : "Terminada · Ver resultado"}
                          </span>
                        </Link>
                      </li>
                    ))}
                </ul>
              </section>
            )}
            <ReaderTrail
              key={showCompleted ? "terminadas" : "todas"}
              scope={work.scope}
              tasks={work.tasks}
              level={work.level}
              current={current?.id}
              goal={work.weekGoal}
              showCompleted={showCompleted}
            />
            {current && (
              <section
                className={styles.card}
                aria-labelledby="titulo-actividad"
              >
                <h2 id="titulo-actividad">{current.title}</h2>
                {current.format !== "book" && current.guide && (
                  <p>
                    {current.guide.genre} · {current.guide.skill}
                  </p>
                )}
                {current.completedAt && (
                  <>
                    <div role="status" className={styles.notice}>
                      <strong>
                        {current.understood
                          ? "¡Lo descubriste!"
                          : "Lectura terminada"}
                      </strong>
                      <p>Tu avance quedó guardado.</p>
                      {!nextReading && (
                        <p>Tus lecturas asignadas están al día.</p>
                      )}
                    </div>
                    <nav
                      className={readerStyles.completionActions}
                      aria-label="Después de leer"
                    >
                      {nextReading && (
                        <Link
                          className="button"
                          href={
                            "/aprender?" +
                            new URLSearchParams({ actividad: nextReading.id }) +
                            "#titulo-actividad"
                          }
                        >
                          Leer «{nextReading.title}»
                        </Link>
                      )}
                      <Link
                        className="button button-outline"
                        href="/aprender?filtro=terminadas#mis-actividades"
                      >
                        Ver mis lecturas terminadas
                      </Link>
                    </nav>
                  </>
                )}
                {current.format === "book" ? (
                  <ClassroomBook
                    key={current.id}
                    title={current.title}
                    pages={paginateClassroomBook(current.passage)}
                    resumeKey={`${work.scope}:${current.id}`}
                  >
                    {!current.completedAt && (
                      <StudentBookForm taskId={current.id} />
                    )}
                  </ClassroomBook>
                ) : (
                  <>
                    <ReadingTools
                      key={current.id}
                      text={current.passage}
                      review={
                        current.completedAt
                          ? {
                              question: current.question,
                              kind:
                                current.guide?.skill === skillNames.sonidos
                                  ? "sounds"
                                  : "sentences",
                              example: current.review,
                            }
                          : undefined
                      }
                    />
                    {current.completedAt ? (
                      <>
                        {current.format !== "book" && current.guide && (
                          <aside className={readerStyles.extension}>
                            <h3>Ahora te toca crear</h3>
                            <p>{current.guide.extension}</p>
                            <details>
                              <summary>
                                Una palabra para llevar · {current.guide.word}
                              </summary>
                              <p>{current.guide.meaning}</p>
                            </details>
                            {isContextWordKey(wordKey) && (
                              <Link
                                className="button button-outline"
                                href={
                                  "/herramientas/palabras?" +
                                  new URLSearchParams({
                                    palabra: wordKey,
                                    desde: current.id,
                                  })
                                }
                              >
                                Practicar «{contextWords[wordKey].word}»
                              </Link>
                            )}
                          </aside>
                        )}
                      </>
                    ) : (
                      <>
                        {current.isFollowUp && (
                          <p>
                            Antes de comprobar tu respuesta, señala qué parte
                            del texto te ayudó y cuenta por qué.
                          </p>
                        )}
                        {current.hint && (
                          <div className={styles.notice} role="status">
                            <p>
                              <strong>Una pista para ti. </strong>
                              {current.hint}
                            </p>
                            {current.retryPrompt && (
                              <p>{current.retryPrompt}</p>
                            )}
                          </div>
                        )}
                        <StudentAnswerForm
                          key={current.id + ":" + current.attempts}
                          taskId={current.id}
                          revision={current.attempts}
                          question={current.question}
                          choices={current.choices}
                        />
                      </>
                    )}
                  </>
                )}
              </section>
            )}
          </LiveLibrary>
          <StudentLogoutForm />
        </>
      )}
    </div>
  );
}
