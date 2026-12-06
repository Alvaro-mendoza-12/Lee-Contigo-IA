import Link from "next/link";
import { ArrowLeft, PencilLine } from "lucide-react";
import { ReadingWorkspace } from "@/components/reading-workspace";
import { requireReadingAccess } from "@/lib/reading-access";
import { stages, type Stage } from "@/lib/learning";
import {
  isSpellingContrastKey,
  spellingContrasts,
  type SpellingContrastKey,
} from "@/lib/spelling-contrast";
import { SpellingPractice } from "./spelling-practice";
import styles from "../palabras/words.module.css";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Palabras que suenan igual",
  robots: { index: false, follow: false },
};

const firstContrast: Record<Stage, SpellingContrastKey> = {
  inicial: "playa",
  fluidez: "agua",
  interpretacion: "feria",
};

export default async function SpellingPage({
  searchParams,
}: {
  searchParams: Promise<{ practica?: string; taller?: string }>;
}) {
  const { scope, kind } = await requireReadingAccess();
  const { practica, taller } = await searchParams;
  const key = isSpellingContrastKey(practica)
    ? practica
    : firstContrast.inicial;
  const lesson = spellingContrasts[key];
  const fromWorkshop =
    kind === "student" &&
    typeof taller === "string" &&
    /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(taller);
  const back = fromWorkshop
    ? "/taller-lectura?" +
      new URLSearchParams({ tarea: taller, resultado: "guardado" })
    : "/herramientas";
  const href = (example: SpellingContrastKey) =>
    "/herramientas/ortografia?" + new URLSearchParams({ practica: example });
  const examples = (
    Object.keys(spellingContrasts) as SpellingContrastKey[]
  ).filter((example) => spellingContrasts[example].stage === lesson.stage);
  const nextExample = fromWorkshop
    ? undefined
    : examples[examples.indexOf(key) + 1];
  const progressId = fromWorkshop
    ? `ortografia:${key}:${taller}`
    : `ortografia:${key}`;

  return (
    <ReadingWorkspace scope={scope} kind={kind}>
      <div className={styles.page}>
        <Link href={back} className={styles.back}>
          <ArrowLeft size={18} aria-hidden="true" />
          {fromWorkshop ? "Volver a mi taller" : "Herramientas de lectura"}
        </Link>
        <header className={styles.hero}>
          <PencilLine size={27} aria-hidden="true" />
          <div>
            <h1>Palabras que suenan igual</h1>
            <p>Lee la escena y elige la palabra que completa la frase.</p>
            <p>Este navegador recuerda las frases que ya practicaste.</p>
          </div>
        </header>
        {!fromWorkshop && (
          <nav className={styles.picks} aria-label="Etapas de ortografía">
            {(Object.keys(firstContrast) as Stage[]).map((stage) => (
              <Link
                key={stage}
                href={href(firstContrast[stage])}
                aria-current={stage === lesson.stage ? "page" : undefined}
              >
                {stages[stage].name}
              </Link>
            ))}
          </nav>
        )}
        <SpellingPractice
          key={`${scope}:${progressId}`}
          scope={scope}
          progressId={progressId}
          lesson={lesson}
          next={
            nextExample
              ? {
                  href: href(nextExample),
                  label: `Siguiente escena · ${spellingContrasts[nextExample].title}`,
                }
              : {
                  href: back,
                  label: fromWorkshop
                    ? "Volver a mi taller"
                    : "Volver a herramientas",
                }
          }
        />
        {!fromWorkshop && (
          <nav className={styles.picks} aria-label="Prácticas de esta etapa">
            {examples.map((example) => (
              <Link
                key={example}
                href={href(example)}
                aria-current={example === key ? "page" : undefined}
              >
                {spellingContrasts[example].title}
              </Link>
            ))}
          </nav>
        )}
      </div>
    </ReadingWorkspace>
  );
}
