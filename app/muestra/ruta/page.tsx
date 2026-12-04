import Link from "next/link";
import { requireReadingAccess } from "@/lib/reading-access";
import { PathOverview } from "@/app/aula/ruta/overview";
import { pathwayCatalog } from "@/servidor-cuentas/pathway-catalog.mjs";
import { type Evidence, type PathReport } from "@/lib/reader-path";
import styles from "@/app/aula/ruta/ruta.module.css";

export const dynamic = "force-dynamic";

export const metadata = { title: "Una ruta individual de ejemplo" };
const labels = {
  inicio: "Primera lectura",
  apoyo: "Dos lecturas con apoyo",
  desafio: "Dos respuestas al primer intento",
  seguimiento: "La misma habilidad en dos días",
};
type Case = keyof typeof labels;
function example(selected: Case): PathReport {
  const base = Date.UTC(2026, 5, 11, 14);
  const keys: Record<Case, string[]> = {
    inicio: [],
    apoyo: ["tinta-grabado", "sensor-puerta"],
    desafio: ["tinta-grabado", "surco-huerto"],
    seguimiento: ["papel-con-tiza", "tinta-grabado"],
  };
  const entries: Evidence[] = keys[selected].map((key, i) => ({
    key,
    completedAt: base - i * 86400000,
    understood: selected === "apoyo" && i === 0 ? 0 : 1,
    attempts:
      selected === "apoyo" || (selected === "seguimiento" && i === 1) ? 2 : 1,
  }));
  return {
    alias: "Río",
    level: "fluidez",
    editable: false,
    weekId: "2026-06-08",
    target: 3,
    preferences: {
      interest: "Naturaleza",
      focus: "vocabulario",
      ageBand: "8-9",
    },
    minutes: selected === "inicio" ? null : 16,
    observation: null,
    history: entries.map((e, i) => ({
      ...e,
      title: pathwayCatalog.find((a) => a.key === e.key)!.title,
      id: String(i),
    })),
    evidence: entries,
    assigned: entries.map((e) => e.key!),
    withdrawn: [],
  };
}
export default async function PathSample({
  searchParams,
}: {
  searchParams: Promise<{ caso?: string }>;
}) {
  const { kind } = await requireReadingAccess();
  const { caso } = await searchParams;
  const selected: Case =
    caso === "apoyo" || caso === "desafio" || caso === "seguimiento"
      ? caso
      : "inicio";
  return (
    <article className={styles.page} data-reading-kind={kind}>
      <Link href="/muestra?etapa=fluidez">← Probar la lectura de Río</Link>
      <section className={styles.panel}>
        <h2>Explora una ruta ficticia</h2>
        <p>
          Río practica vocabulario. Cambia su historial de ejemplo para ver qué
          actividad se propone y por qué. Los escenarios usan las mismas reglas
          que el aula privada.
        </p>
        <nav aria-label="Escenarios de ejemplo" className={styles.nav}>
          {(Object.keys(labels) as Case[]).map((k) => (
            <Link
              key={k}
              aria-current={k === selected ? "page" : undefined}
              href={"/muestra/ruta?caso=" + k}
            >
              {labels[k]}
            </Link>
          ))}
        </nav>
      </section>
      <PathOverview report={example(selected)} />
      <nav className={styles.nav}>
        <Link href="/recorrido">Ver la beta para familias y colegios</Link>
        {kind === "adult" ? (
          <Link href="/cuenta">Abrir mi cuenta adulta</Link>
        ) : (
          <Link href="/aprender">Volver a mis lecturas</Link>
        )}
      </nav>
    </article>
  );
}
