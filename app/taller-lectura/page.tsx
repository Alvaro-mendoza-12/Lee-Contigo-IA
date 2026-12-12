import Link from "next/link";

import { ArrowLeft, BookOpen, ClipboardList } from "lucide-react";
import { ReadingWorkspace } from "@/components/reading-workspace";
import { stages, type Stage, type WorkshopVariant } from "@/lib/learning";
import {
  workshopCriteria,
  workshopCriterionKeys,
  workshopLesson,
} from "@/lib/literacy-workshop";
import { localScope as scope } from "@/lib/reading-storage";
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
  }>;
}) {
  const { etapa, texto } = await searchParams;
  const stage =
    etapa && Object.hasOwn(stages, etapa) ? (etapa as Stage) : "inicial";
  const variant = texto === "nuevo" ? "nuevo" : "primera";
  const newText = variant === "nuevo";
  const lesson = workshopLesson(stage, variant);
  const workshopUrl = (key: Stage, variant: WorkshopVariant) =>
    "/taller-lectura?" + new URLSearchParams({ etapa: key, texto: variant });
  const returnHref = "/herramientas";
  const returnLabel = "Herramientas de lectura";
  return (
    <ReadingWorkspace scope={scope}>
      <div className={styles.page}>
        <Link className={styles.back} href={returnHref}>
          <ArrowLeft aria-hidden="true" size={18} /> {returnLabel}
        </Link>
        <header className={styles.hero}>
          <BookOpen aria-hidden="true" />
          <div>
            <h1>Taller de lectura y escritura</h1>
            <p>Lee un texto, prueba tus ideas y escribe con tus palabras.</p>
            <p>Tu avance queda guardado en este navegador.</p>
          </div>
        </header>
        {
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
        }
        <Workshop
          key={lesson.title}
          lesson={lesson}
          progress={{ scope, id: "taller:" + stage + ":" + variant }}
          next={
            newText
              ? { href: returnHref, label: "Volver a herramientas" }
              : {
                  href: workshopUrl(stage, "nuevo"),
                  label: "Leer el siguiente texto",
                }
          }
        />
        {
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
                el aula cuánto apoyo necesitó en esta práctica.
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
                href="/aula"
              >
                Ir a mi aula
              </Link>
            </div>
          </section>
        }
      </div>
    </ReadingWorkspace>
  );
}
