import Link from "next/link";
import { ArrowLeft, BookOpenText } from "lucide-react";
import { ReadingWorkspace } from "@/components/reading-workspace";
import { stages, type Stage } from "@/lib/learning";
import {
  contextWordPassage,
  contextWords,
  isContextWordKey,
  type ContextWordKey,
} from "@/lib/context-words";
import { requireReadingAccess } from "@/lib/reading-access";
import { WordPractice } from "./word-practice";
import styles from "./words.module.css";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Palabras con pistas",
  robots: { index: false, follow: false },
};

const firstWord: Record<Stage, ContextWordKey> = {
  inicial: "sol-salto",
  fluidez: "surco-huerto",
  interpretacion: "el-cartel-doblado",
};

export default async function ContextWordsPage({
  searchParams,
}: {
  searchParams: Promise<{ palabra?: string; desde?: string }>;
}) {
  const { scope, kind } = await requireReadingAccess();
  const { palabra, desde } = await searchParams;
  const key = isContextWordKey(palabra) ? palabra : firstWord.inicial;
  const lesson = contextWords[key];
  const text = contextWordPassage(key);
  if (!text) return null;
  const fromAssignment =
    kind === "student" &&
    typeof desde === "string" &&
    /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(desde);
  const practiceId = `palabras-${key}${fromAssignment ? `-${desde}` : ""}`;
  const returnUrl = fromAssignment
    ? "/aprender?" +
      new URLSearchParams({ actividad: desde }) +
      "#titulo-actividad"
    : "/herramientas";
  const href = (word: ContextWordKey) =>
    "/herramientas/palabras?palabra=" + word;
  const words = (Object.keys(contextWords) as ContextWordKey[]).filter(
    (word) => contextWords[word].stage === lesson.stage,
  );
  const nextWord = fromAssignment ? undefined : words[words.indexOf(key) + 1];
  const returnLabel = fromAssignment
    ? "Volver a mi lectura"
    : "Herramientas de lectura";
  return (
    <ReadingWorkspace scope={scope} kind={kind}>
      <div className={styles.page}>
        <Link href={returnUrl} className={styles.back}>
          <ArrowLeft size={18} aria-hidden="true" />
          {returnLabel}
        </Link>
        <header className={styles.hero}>
          <BookOpenText size={27} aria-hidden="true" />
          <div>
            <h1>Palabras con pistas</h1>
            <p>
              Busca cómo entender «{lesson.word}» en {text.title}.
            </p>
          </div>
        </header>
        {!fromAssignment && (
          <nav className={styles.picks} aria-label="Etapa de vocabulario">
            {(Object.keys(firstWord) as Stage[]).map((stage) => (
              <Link
                key={stage}
                href={href(firstWord[stage])}
                aria-current={stage === lesson.stage ? "page" : undefined}
              >
                {stages[stage].name}
              </Link>
            ))}
          </nav>
        )}
        <WordPractice
          key={practiceId}
          scope={scope}
          practiceId={practiceId}
          lesson={lesson}
          passage={text.passage}
          next={
            nextWord
              ? {
                  href: href(nextWord),
                  label: `Practicar «${contextWords[nextWord].word}»`,
                }
              : {
                  href: returnUrl,
                  label: fromAssignment ? returnLabel : "Volver a herramientas",
                }
          }
        />
        {!fromAssignment && words.length > 1 && (
          <nav className={styles.picks} aria-label="Palabras de esta etapa">
            {words.map((word) => (
              <Link
                key={word}
                href={href(word)}
                aria-current={word === key ? "page" : undefined}
              >
                {contextWords[word].word}
              </Link>
            ))}
          </nav>
        )}
      </div>
    </ReadingWorkspace>
  );
}
