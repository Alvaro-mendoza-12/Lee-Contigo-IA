import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, BookOpen, ClipboardList } from "lucide-react";
import { ReadingWorkspace } from "@/components/reading-workspace";
import { stages, type Stage, type WorkshopAssignment } from "@/lib/learning";
import { workshopLesson } from "@/lib/literacy-workshop";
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
  }>;
}) {
  const { etapa, texto, tarea, resultado } = await searchParams;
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
  if (
    resultado === "guardado" &&
    assignment &&
    assignment.completedAt !== null
  ) {
    return (
      <ReadingWorkspace scope={scope} kind={kind}>
        <div className={styles.page}>
          <section className={styles.hero} aria-labelledby="practica-terminada">
            <BookOpen aria-hidden="true" />
            <div>
              <h1 id="practica-terminada">Práctica terminada</h1>
              <p>Tu acompañante ya puede ver tu avance.</p>
              <Link href="/aprender">Volver a mis lecturas</Link>
            </div>
          </section>
        </div>
      </ReadingWorkspace>
    );
  }
  const stage =
    assignment?.stage ??
    (etapa && Object.hasOwn(stages, etapa) ? (etapa as Stage) : "inicial");
  const newText = (assignment?.variant ?? texto) === "nuevo";
  const lesson = workshopLesson(stage, newText ? "nuevo" : "primera");
  const workshopUrl = "/taller-lectura?etapa=" + stage;
  return (
    <ReadingWorkspace scope={scope} kind={kind}>
      <div className={styles.page}>
        <Link
          className={styles.back}
          href={assignment ? "/aprender" : "/herramientas"}
        >
          <ArrowLeft aria-hidden="true" size={18} />{" "}
          {assignment ? "Mis lecturas" : "Herramientas de lectura"}
        </Link>
        <header className={styles.hero}>
          <BookOpen aria-hidden="true" />
          <div>
            <h1>Taller de lectura y escritura</h1>
            <p>Lee un texto, prueba tus ideas y escribe con tus palabras.</p>
          </div>
        </header>
        {!assignment && (
          <>
            <nav className={styles.stages} aria-label="Etapas del taller">
              {(Object.keys(stages) as Stage[]).map((key) => (
                <Link
                  key={key}
                  href={
                    "/taller-lectura?etapa=" +
                    key +
                    (newText ? "&texto=nuevo" : "")
                  }
                  aria-current={stage === key ? "page" : undefined}
                >
                  {stages[key].name}
                </Link>
              ))}
            </nav>
            <nav className={styles.texts} aria-label="Textos de la etapa">
              <Link
                href={workshopUrl}
                aria-current={!newText ? "page" : undefined}
              >
                Primera práctica
              </Link>
              <Link
                href={workshopUrl + "&texto=nuevo"}
                aria-current={newText ? "page" : undefined}
              >
                Prueba con otro texto
              </Link>
            </nav>
          </>
        )}
        <Workshop
          key={assignment?.id ?? lesson.title}
          lesson={lesson}
          assignment={assignment}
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
              <p>{lesson.observation}</p>
              <p>
                Invita a explicar la solución antes de comparar el borrador con
                el ejemplo. Si hace falta apoyo, lean la frase clave juntos y
                prueben después otro texto.
              </p>
              <p>
                Registra en el aula qué pudo hacer por su cuenta, con ayuda o
                qué sigue practicando. Los borradores del taller se quedan en la
                página.
              </p>
            </div>
          </section>
        )}
      </div>
    </ReadingWorkspace>
  );
}
