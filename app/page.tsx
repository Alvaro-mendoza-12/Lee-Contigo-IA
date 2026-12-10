import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { ReadingLanding } from "./presentacion/landing";
import s from "./presentacion/presentacion.module.css";

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ paso?: string | string[] }>;
}) {
  const { paso } = await searchParams;
  if (typeof paso === "string" && paso) {
    redirect(`/presentacion?paso=${encodeURIComponent(paso)}#demostracion`);
  }

  return (
    <ReadingLanding>
      <section
        className={s.sample}
        id="demostracion"
        aria-labelledby="sample-title"
      >
        <div>
          <h2 id="sample-title">Un aula de ejemplo</h2>
          <p>
            Explora una actividad de lectura y cómo ve el avance un docente.
          </p>
        </div>
        <Link className={s.secondary} href="/presentacion#demostracion">
          Ver la demostración <ArrowRight size={16} aria-hidden="true" />
        </Link>
      </section>
    </ReadingLanding>
  );
}
