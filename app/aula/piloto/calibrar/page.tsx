import Link from "next/link";
import { ArrowLeft, ListChecks } from "lucide-react";
import { requireAdultReadingAccess } from "@/lib/reading-access";
import styles from "../pilot.module.css";
import { Calibration } from "./calibration";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Ensayar la pauta docente",
  robots: { index: false, follow: false },
};

export default async function PilotCalibration({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdultReadingAccess();
  const params = await searchParams;
  const query = new URLSearchParams();
  for (const key of ["etapa", "ficha", "orden", "espacio", "grupo"]) {
    if (typeof params[key] === "string") query.set(key, params[key]);
  }
  const back = query.size ? "/aula/piloto?" + query : "/aula/piloto";

  return (
    <div className={styles.page}>
      <nav className={styles.toolbar} aria-label="Navegación del ensayo">
        <Link href={back}>
          <ArrowLeft size={17} aria-hidden="true" />
          Volver a las fichas
        </Link>
      </nav>
      <header className={styles.hero}>
        <ListChecks size={28} aria-hidden="true" />
        <div>
          <h1>Ensayar la pauta docente</h1>
          <p>
            Dos docentes revisan los mismos casos ficticios por turnos. Al
            terminar, comparan qué apoyo observó cada uno.
          </p>
        </div>
      </header>
      <Calibration />
    </div>
  );
}
