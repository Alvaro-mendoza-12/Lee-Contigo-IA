import Link from "next/link";
import { ArrowLeft, ListOrdered } from "lucide-react";
import { ReadingWorkspace } from "@/components/reading-workspace";
import { requireReadingAccess } from "@/lib/reading-access";
import { SequencePractice } from "./sequence-practice";
import styles from "../palabras/words.module.css";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Ordena la historia",
  robots: { index: false, follow: false },
};

export default async function StoryOrderPage() {
  const { scope, kind } = await requireReadingAccess();
  return (
    <ReadingWorkspace scope={scope} kind={kind}>
      <div className={styles.page}>
        <Link href="/herramientas" className={styles.back}>
          <ArrowLeft size={18} aria-hidden="true" /> Herramientas de lectura
        </Link>
        <header className={styles.hero}>
          <ListOrdered size={27} aria-hidden="true" />
          <div>
            <h1>Ordena la historia</h1>
            <p>Lee y descubre qué pasó primero, después y al final.</p>
            <p>Las historias completadas se recuerdan en este navegador.</p>
          </div>
        </header>
        <SequencePractice scope={scope} />
      </div>
    </ReadingWorkspace>
  );
}
