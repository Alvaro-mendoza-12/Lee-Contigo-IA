import type { Metadata } from "next";
import { shareMetadata } from "@/lib/site";
import Link from "next/link";
import { ArrowRight, BookOpen, School } from "lucide-react";
import { Demo } from "./demo";
import { PresentationHero } from "./carousel";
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
    <article className={s.page}>
      <PresentationHero>
        <div className={s.heroCopy}>
          <p className={s.eyebrow}>Lectura acompañada de 6 a 12 años</p>
          <h1>¿Qué leer después?</h1>
          <p>
            Cuentos ilustrados, pistas de comprensión y seguimiento de la
            lectura en casa y en el aula.
          </p>
          <div className={s.actions}>
            <Link className={s.primary} href="/biblioteca">
              Comenzar <ArrowRight size={18} aria-hidden="true" />
            </Link>
            <Link className={s.secondary} href="/planes">
              Consultar planes
            </Link>
          </div>
        </div>
      </PresentationHero>
      <section aria-labelledby="family-school" className={s.people}>
        <h2 id="family-school">Lectura para familias y colegios</h2>
        <div className={s.paths}>
          <section>
            <span className={s.pathIcon}>
              <BookOpen size={22} aria-hidden="true" />
            </span>
            <div>
              <h3>En familia</h3>
              <p>
                Elijan un cuento por etapa, conversen sobre la lectura y sigan
                una meta semanal.
              </p>
              <Link href="/cuenta?accion=alta&tipo=familia">
                Crear una cuenta familiar{" "}
                <ArrowRight size={15} aria-hidden="true" />
              </Link>
            </div>
          </section>
          <section>
            <span className={s.pathIcon}>
              <School size={22} aria-hidden="true" />
            </span>
            <div>
              <h3>En el colegio</h3>
              <p>
                Organiza tus grupos, asigna lecturas y revisa quién ha terminado
                o necesita refuerzo.
              </p>
              <Link href="/colegios">
                Conocer LeeContigo para colegios{" "}
                <ArrowRight size={15} aria-hidden="true" />
              </Link>
            </div>
          </section>
        </div>
      </section>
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
    </article>
  );
}
