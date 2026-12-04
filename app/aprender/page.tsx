import Link from "next/link";
import Image from "next/image";
import { ReadingTools } from "./reading-tools";
import readerStyles from "./lector.module.css";
import { learnerRequest } from "./session";
import { StudentForm } from "./student-form";
import { LiveLibrary } from "./live-library";
import { ReaderTrail } from "./trail";
import { stages, type ChildWork } from "@/lib/learning";
import styles from "../aula/learning.module.css";
export const metadata = {
  title: "Mis lecturas",
  robots: { index: false, follow: false },
};

export default async function LearningRoom({
  searchParams,
}: {
  searchParams: Promise<{ actividad?: string }>;
}) {
  const { actividad } = await searchParams;
  const response = await learnerRequest(
    "student-work",
    actividad ? { taskId: actividad } : {},
  );
  const work: ChildWork | null = response.ok ? await response.json() : null;
  const current = work?.activity;
  return (
    <div
      className={styles.shell}
      data-reading-kind={work ? "student" : undefined}
    >
      <header className={readerStyles.hero}>
        <div>
          <h1>
            {work ? "Las lecturas de " + work.alias : "Mi espacio de lectura"}
          </h1>
          <p>
            {work
              ? stages[work.level].name
              : "Escribe el código que te dio tu acompañante para abrir tu lectura."}
          </p>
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
          {response.status === 403 || response.status >= 500 ? (
            <>
              <h2>Tu aula está en pausa</h2>
              <p>
                Pide ayuda a tu acompañante. Mientras tanto, puedes elegir un
                cuento de la biblioteca.
              </p>
              <Link href="/">Volver a LeeContigo</Link>
            </>
          ) : response.status === 404 ? (
            <>
              <h2>Esta lectura no está disponible</h2>
              <Link href="/aprender">Volver a mis lecturas</Link>
            </>
          ) : (
            <>
              <h2>Entrar con mi código</h2>
              <StudentForm action="enter" button="Abrir mis lecturas">
                <label>
                  Código de estudiante
                  <input
                    name="code"
                    required
                    maxLength={24}
                    autoCapitalize="characters"
                    autoComplete="one-time-code"
                    spellCheck={false}
                    placeholder="Cuatro grupos de cuatro"
                  />
                </label>
              </StudentForm>
              <p>
                Si comparten el dispositivo, entrar aquí cierra la sesión
                adulta.
              </p>
              <Link href="/">Volver a LeeContigo</Link>
            </>
          )}
        </section>
      ) : (
        <>
          <LiveLibrary
            key={work.scope + work.revision}
            revision={work.revision}
          >
            <ReaderTrail
              alias={work.alias}
              scope={work.scope}
              tasks={work.tasks}
              current={current?.id}
              goal={work.weekGoal}
            />
            {current && (
              <section
                className={styles.card}
                aria-labelledby="titulo-actividad"
              >
                <h2 id="titulo-actividad">{current.title}</h2>
                {current.guide && (
                  <p>
                    {current.guide.genre} · {current.guide.skill}
                  </p>
                )}
                <ReadingTools key={current.id} text={current.passage} />
                {current.completedAt ? (
                  <>
                    <div role="status" className={styles.notice}>
                      <strong>
                        {current.understood
                          ? "¡Lo descubriste!"
                          : "Lectura terminada"}
                      </strong>
                      <p>
                        {current.understood
                          ? "Cuenta en voz alta qué parte del texto te ayudó."
                          : "Puedes volver a leerlo con tu acompañante y contarle qué parte te hizo pensar."}
                      </p>
                    </div>
                    {current.guide && (
                      <aside className={readerStyles.extension}>
                        <h3>Ahora te toca crear</h3>
                        <p>{current.guide.extension}</p>
                        <details>
                          <summary>
                            Una palabra para llevar · {current.guide.word}
                          </summary>
                          <p>{current.guide.meaning}</p>
                        </details>
                      </aside>
                    )}
                  </>
                ) : (
                  <>
                    {current.hint && (
                      <p className={styles.notice} role="status">
                        <strong>Una pista para ti. </strong>
                        {current.hint}
                      </p>
                    )}
                    <StudentForm
                      key={current.id + ":" + current.attempts}
                      action="submit"
                      button="Comprobar mi respuesta"
                    >
                      <input type="hidden" name="taskId" value={current.id} />
                      <input
                        type="hidden"
                        name="revision"
                        value={current.attempts}
                      />
                      <fieldset className={styles.options}>
                        <legend>{current.question}</legend>
                        {current.choices.map((label, i) => (
                          <label className={styles.choice} key={i}>
                            <input
                              name="choice"
                              type="radio"
                              value={i}
                              required
                            />
                            {label}
                          </label>
                        ))}
                      </fieldset>
                    </StudentForm>
                  </>
                )}
              </section>
            )}
          </LiveLibrary>
          <StudentForm action="logout" button="Salir de mi espacio" />
        </>
      )}
    </div>
  );
}
