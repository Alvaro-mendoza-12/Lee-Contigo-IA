import Link from "next/link";
import { shareMetadata } from "@/lib/site";
import type { Metadata } from "next";
import { ReadingSample } from "./reading-sample";
import styles from "./muestra.module.css";
import { requireReadingAccess } from "@/lib/reading-access";
import { ReadingWorkspace } from "@/components/reading-workspace";
export const dynamic = "force-dynamic";

export const metadata: Metadata = shareMetadata({
  title: "Prueba el acompañamiento lector",
  description:
    "Lee un fragmento, prueba una pista y descubre qué puede observar un adulto en tres etapas lectoras.",
  path: "/muestra",
});

export default async function SamplePage({
  searchParams,
}: {
  searchParams: Promise<{ etapa?: string | string[] }>;
}) {
  const { etapa } = await searchParams;
  const { scope, kind } = await requireReadingAccess();
  const initialLevel =
    etapa === "fluidez" || etapa === "interpretacion" ? etapa : "inicial";
  return (
    <ReadingWorkspace scope={scope} kind={kind}>
      <div className={styles.page}>
        <Link className="back-link" href="/planes" prefetch={false}>
          ← Planes de lectura
        </Link>
        <header className={styles.intro}>
          <div>
            <h1>Prueba el acompañamiento lector</h1>
            <p>
              Elige un lector ficticio. Responde como si estuvieras leyendo con
              él y descubre qué podrían practicar juntos después.
            </p>
          </div>
        </header>
        <ReadingSample key={initialLevel} initialLevel={initialLevel} />
        <Link className="inline-link" href="/muestra/ruta">
          Explorar la ruta individual de Río
        </Link>
        <p className={styles.privacy}>
          La muestra es gratuita. Las respuestas se usan en esta página y se
          borran al cambiar de lector o recargar.
        </p>
        <Link className="inline-link" href="/recorrido">
          Ver el recorrido de familias y colegios
        </Link>
      </div>
    </ReadingWorkspace>
  );
}
