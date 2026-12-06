import Image from "next/image";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  BookOpenText,
  CaseSensitive,
  ListOrdered,
  PencilLine,
} from "lucide-react";
import { ReadingWorkspace } from "@/components/reading-workspace";
import { requireReadingAccess } from "@/lib/reading-access";
import { getConversationMoment } from "@/lib/reading";
import art from "@/public/images/portada-lectura-compartida.webp";
import { ReadingTools } from "./reading-tools";
import { SequenceProgressLabel } from "./ordenar/progress-label";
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
    id: "palabras",
    href: "/herramientas/palabras",
    title: "Palabras con pistas",
    description: "Usa lo que dice el cuento para entender una palabra.",
    icon: BookOpenText,
  },
  {
    id: "ortografia",
    href: "/herramientas/ortografia",
    title: "Palabras que suenan igual",
    description: "Elige la palabra que encaja en la escena.",
    icon: CaseSensitive,
  },
  {
    id: "taller",
    href: "/taller-lectura",
    title: "Taller de lectura y escritura",
    description: "Lee, dibuja una pista y escribe con tus palabras.",
    icon: PencilLine,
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
            {practices.map(({ id, href, title, description, icon: Icon }) => (
              <Link
                className={styles.workshop}
                href={href}
                key={id}
                aria-labelledby={`practica-${id}`}
                aria-describedby={`descripcion-${id}`}
              >
                <span className={styles.icon}>
                  <Icon aria-hidden="true" size={22} />
                </span>
                <span className={styles.workshopCopy}>
                  <strong id={`practica-${id}`}>{title}</strong>
                  <span id={`descripcion-${id}`}>{description}</span>
                  {id === "ordenar" && <SequenceProgressLabel scope={scope} />}
                </span>
                <ArrowRight aria-hidden="true" size={18} />
              </Link>
            ))}
          </div>
        </section>
      </div>
    </ReadingWorkspace>
  );
}
