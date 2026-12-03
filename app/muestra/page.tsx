import Link from "next/link";
import type { Metadata } from "next";
import { ReadingSample } from "./reading-sample";
import styles from "./muestra.module.css";

export const metadata: Metadata = {
  title: "Prueba el acompañamiento lector",
  description:
    "Lee un fragmento, prueba una pista y descubre qué puede observar un adulto en tres etapas lectoras.",
};

export default function SamplePage() {
  return (
    <div className={styles.page}>
      <Link className="back-link" href="/planes" prefetch={false}>
        ← Planes de lectura
      </Link>
      <header className={styles.intro}>
        <div>
          <h1>Prueba el acompañamiento lector</h1>
          <p>
            Elige un lector ficticio. Responde como si estuvieras leyendo con él
            y descubre qué podrían practicar juntos después.
          </p>
        </div>
      </header>
      <ReadingSample />
      <p className={styles.privacy}>
        La muestra es gratuita. Las respuestas se usan en esta página y se
        borran al cambiar de lector o recargar.
      </p>
    </div>
  );
}
