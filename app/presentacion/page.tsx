import type { Metadata } from "next";
import { shareMetadata } from "@/lib/site";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Demo } from "./demo";
import { ReadingLanding } from "./landing";
import s from "./presentacion.module.css";

export const metadata: Metadata = shareMetadata({
  title: "Presentación para familias y colegios",
  description:
    "Prueba una lectura, sigue un aula de ejemplo y compara la propuesta de LeeContigo para familias y colegios.",
  path: "/presentacion",
});

export default async function Presentacion({
  searchParams,
}: {
  searchParams: Promise<{ paso?: string | string[] }>;
}) {
  const { paso } = await searchParams;
  const index =
    typeof paso === "string" && /^(?:[1-9]|1[0-2])$/.test(paso)
      ? Number(paso) - 1
      : 0;
  return (
    <ReadingLanding>
      <section
        id="demostracion"
        className={s.demo}
        aria-labelledby="demo-title"
      >
        <div className={s.heading}>
          <h2 id="demo-title">Del cuento al aula</h2>
          <p>
            Sigue un aula de ejemplo y prueba una decisión en cada paso. Río, el
            grupo Colibrí y sus resultados son ficticios.
          </p>
        </div>
        <Demo key={index} index={index} />
      </section>
      <section className={s.closing}>
        <div>
          <h2>Probarlo con tu familia o tu colegio</h2>
          <p>
            Compara las plazas, las herramientas y el seguimiento de cada plan.
          </p>
        </div>
        <Link className={s.primary} href="/planes">
          Consultar planes <ArrowRight size={16} aria-hidden="true" />
        </Link>
      </section>
    </ReadingLanding>
  );
}
