import Link from "next/link";
import { ArrowLeft, BookOpen, ClipboardList } from "lucide-react";
import { ReadingWorkspace } from "@/components/reading-workspace";
import { stages, type Stage } from "@/lib/learning";
import { literacyWorkshop, workshopTransfer } from "@/lib/literacy-workshop";
import { requireReadingAccess } from "@/lib/reading-access";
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
  searchParams: Promise<{ etapa?: string; texto?: string }>;
}) {
  const { scope, kind } = await requireReadingAccess();
  const { etapa, texto } = await searchParams;
  const stage =
    etapa && Object.hasOwn(stages, etapa) ? (etapa as Stage) : "inicial";
  const newText = texto === "nuevo";
  const lesson = (newText ? workshopTransfer : literacyWorkshop)[stage];
  const workshopUrl = "/taller-lectura?etapa=" + stage;
  return (
    <ReadingWorkspace scope={scope} kind={kind}>
      <div className={styles.page}>
        <Link className={styles.back} href="/herramientas">
          <ArrowLeft aria-hidden="true" size={18} /> Herramientas de lectura
        </Link>
        <header className={styles.hero}>
          <BookOpen aria-hidden="true" />
          <div>
            <h1>Taller de lectura y escritura</h1>
            <p>Lee un texto, prueba tus ideas y escribe con tus palabras.</p>
          </div>
        </header>
        <nav className={styles.stages} aria-label="Etapas del taller">
          {(Object.keys(stages) as Stage[]).map((key) => (
            <Link
              key={key}
              href={
                "/taller-lectura?etapa=" + key + (newText ? "&texto=nuevo" : "")
              }
              aria-current={stage === key ? "page" : undefined}
            >
              {stages[key].name}
            </Link>
          ))}
        </nav>
        <nav className={styles.texts} aria-label="Textos de la etapa">
          <Link href={workshopUrl} aria-current={!newText ? "page" : undefined}>
            Primera práctica
          </Link>
          <Link
            href={workshopUrl + "&texto=nuevo"}
            aria-current={newText ? "page" : undefined}
          >
            Prueba con otro texto
          </Link>
        </nav>
        <Workshop key={lesson.title} lesson={lesson} />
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
