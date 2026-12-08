import Image from "next/image";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  BookOpenText,
  CaseSensitive,
  ListOrdered,
  PencilLine,
  Repeat2,
} from "lucide-react";
import { ReadingWorkspace } from "@/components/reading-workspace";
import { requireReadingAccess } from "@/lib/reading-access";
import { getConversationMoment } from "@/lib/reading";
import { contextWords } from "@/lib/context-words";
import { spellingContrasts } from "@/lib/spelling-contrast";
import { stages, type Stage } from "@/lib/learning";
import { workshopLesson } from "@/lib/literacy-workshop";
import art from "@/public/images/portada-lectura-compartida.webp";
import { ReadingTools } from "./reading-tools";
import { PracticeCard } from "./practice-card";
import styles from "./tools.module.css";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Herramientas de lectura",
  robots: { index: false, follow: false },
};

const practices = [
  {
    id: "ordenar",
    href: "/herramientas/ordenar",
    title: "Ordena la historia",
    description: "Descubre qué pasó primero y qué pasó al final.",
    icon: ListOrdered,
  },
  {
    id: "fluidez",
    href: "/herramientas/fluidez",
    title: "Lee otra vez, más fluido",
    description: "Escucha el modelo, lee en voz alta y mira cuánto avanzas.",
    icon: Repeat2,
  },
  {
    id: "palabras",
    href: "/herramientas/palabras",
    title: "Palabras con pistas",
    description: "Usa lo que dice el cuento para entender una palabra.",
    icon: BookOpenText,
    lessons: Object.entries(contextWords).map(([key, lesson]) => ({
      id: `palabras-${key}`,
      title: lesson.word,
      href: `/herramientas/palabras?palabra=${key}`,
      finish: 2,
    })),
  },
  {
    id: "ortografia",
    href: "/herramientas/ortografia",
    title: "Palabras que suenan igual",
    description: "Elige la palabra que encaja en la escena.",
    icon: CaseSensitive,
    lessons: Object.entries(spellingContrasts).map(([key, lesson]) => ({
      id: `ortografia:${key}`,
      title: lesson.title,
      href: `/herramientas/ortografia?practica=${key}`,
      finish: lesson.sentences.length,
    })),
  },
  {
    id: "taller",
    href: "/taller-lectura",
    title: "Taller de lectura y escritura",
    description: "Lee, dibuja una pista y escribe con tus palabras.",
    icon: PencilLine,
    lessons: (Object.keys(stages) as Stage[]).flatMap((stage) =>
      (["primera", "nuevo"] as const).map((variant) => {
        const lesson = workshopLesson(stage, variant);
        return {
          id: `taller:${stage}:${variant}`,
          title: lesson.title,
          href: `/taller-lectura?etapa=${stage}&texto=${variant}`,
          finish: lesson.questions.length + 1,
        };
      }),
    ),
  },
];

export default async function ReadingToolsPage({
  searchParams,
}: {
  searchParams: Promise<{ momento?: string }>;
}) {
  const { scope, kind } = await requireReadingAccess();
  const { momento } = await searchParams;
  return (
    <ReadingWorkspace scope={scope} kind={kind}>
      <div className={styles.page}>
        <Link className={styles.back} href="/biblioteca">
          <ArrowLeft size={18} aria-hidden="true" /> Biblioteca
        </Link>
        <header className={styles.hero}>
          <div>
            <h1>Herramientas de lectura</h1>
            <p>Elige un tiempo para leer, una pregunta o un ejercicio.</p>
            <a className={styles.exerciseJump} href="#practicas">
              Ver ejercicios <ArrowRight aria-hidden="true" size={16} />
            </a>
          </div>
          <Image src={art} alt="" sizes="(max-width: 640px) 100vw, 390px" />
        </header>
        <ReadingTools initialMoment={getConversationMoment(momento)} />
        <section
          className={styles.practices}
          id="practicas"
          aria-labelledby="titulo-practicas"
          tabIndex={-1}
        >
          <h2 id="titulo-practicas">Practica con una historia</h2>
          <div className={styles.practiceLinks}>
            {practices.map(({ icon: Icon, ...practice }) => (
              <PracticeCard {...practice} key={practice.id} scope={scope}>
                <Icon aria-hidden="true" size={22} />
              </PracticeCard>
            ))}
          </div>
        </section>
      </div>
    </ReadingWorkspace>
  );
}
