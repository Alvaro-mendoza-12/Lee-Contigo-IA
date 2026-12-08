import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { ReadingWorkspace } from "@/components/reading-workspace";
import { requireReadingAccess } from "@/lib/reading-access";
import { getLevel, getStory, stories } from "@/lib/stories";
import { FluencyPractice } from "./fluency-practice";
import styles from "./fluency.module.css";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "Lectura repetida y fluidez",
  robots: { index: false, follow: false },
};

const levels = { paso: "Paso a paso", reto: "Un nuevo reto" } as const;

export default async function FluencyPage({
  searchParams,
}: {
  searchParams: Promise<{ cuento?: string; nivel?: string }>;
}) {
  const { scope, kind } = await requireReadingAccess();
  const query = await searchParams;
  const story = getStory(query.cuento ?? "") ?? stories[0];
  const level = getLevel(query.nivel);
  // The first two scenes: about 64 words in «Paso a paso» and 100 in «Un
  // nuevo reto», one to two minutes of reading aloud.
  const passage = story.versions[level].paragraphs.slice(0, 2).join(" ");
  return (
    <ReadingWorkspace scope={scope} kind={kind}>
      <article className={styles.page}>
        <Link className={styles.back} href="/herramientas">
          <ArrowLeft size={18} aria-hidden="true" /> Herramientas de lectura
        </Link>
        <header className={styles.header}>
          <h1>Lectura repetida y fluidez</h1>
          <p>
            Escuchen un fragmento leído en voz alta, léanlo después y repitan
            hasta tres veces. Una persona adulta marca las palabras que se leen
            mal y LeeContigo calcula cuántas palabras correctas se leen por
            minuto.
          </p>
        </header>
        <form className={styles.picker} method="get">
          <label>
            Cuento
            <select name="cuento" defaultValue={story.id}>
              {stories.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.title}
                </option>
              ))}
            </select>
          </label>
          <label>
            Nivel
            <select name="nivel" defaultValue={level}>
              {Object.entries(levels).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <button type="submit" className="button button-outline">
            Cambiar texto
          </button>
        </form>
        <FluencyPractice
          key={story.id + ":" + level}
          storyId={story.id}
          title={story.title}
          level={level}
          passage={passage}
        />
        <details className={styles.guide}>
          <summary>Cómo hacerlo y por qué funciona</summary>
          <ol>
            <li>Escuchen el modelo: la voz marca un ritmo cómodo y una entonación natural.</li>
            <li>
              Al leer, no interrumpas. Toca una palabra si se leyó mal, se
              cambió o se saltó; una autocorrección cuenta como bien leída.
            </li>
            <li>Al terminar, repasen juntos las palabras marcadas.</li>
            <li>Lean otra vez el mismo texto, hasta tres veces, y cambien de texto otro día.</li>
          </ol>
          <p>
            La lectura repetida con un modelo es una de las prácticas con más
            evidencia para la fluidez entre los 6 y los 12 años, y en español la
            fluidez es la que más cuesta una vez aprendido a decodificar. El
            resultado compara al lector consigo mismo: no es un diagnóstico ni
            una nota. No se graba la voz y los resultados se guardan solo en
            este dispositivo.
          </p>
        </details>
      </article>
    </ReadingWorkspace>
  );
}
