import Image from "next/image";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  BookOpenText,
  CaseSensitive,
  PencilLine,
} from "lucide-react";
import { ReadingWorkspace } from "@/components/reading-workspace";
import { requireReadingAccess } from "@/lib/reading-access";
import { getConversationMoment } from "@/lib/reading";
import art from "@/public/images/portada-lectura-compartida.webp";
import { ReadingTools } from "./reading-tools";
import styles from "./tools.module.css";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Herramientas de lectura",
  robots: { index: false, follow: false },
};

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
            <p>Marca tu ritmo y conversa sobre lo que lees.</p>
          </div>
          <Image src={art} alt="" sizes="(max-width: 640px) 100vw, 390px" />
        </header>
        <ReadingTools initialMoment={getConversationMoment(momento)} />
        <nav className={styles.practiceLinks} aria-label="Prácticas de lectura">
          <Link className={styles.workshop} href="/taller-lectura">
            <PencilLine aria-hidden="true" size={22} />
            <span>Taller de lectura y escritura</span>
            <ArrowRight aria-hidden="true" size={18} />
          </Link>
          <Link className={styles.workshop} href="/herramientas/palabras">
            <BookOpenText aria-hidden="true" size={22} />
            <span>Palabras con pistas</span>
            <ArrowRight aria-hidden="true" size={18} />
          </Link>
          <Link className={styles.workshop} href="/herramientas/ortografia">
            <CaseSensitive aria-hidden="true" size={22} />
            <span>Palabras que suenan igual</span>
            <ArrowRight aria-hidden="true" size={18} />
          </Link>
        </nav>
      </div>
    </ReadingWorkspace>
  );
}
