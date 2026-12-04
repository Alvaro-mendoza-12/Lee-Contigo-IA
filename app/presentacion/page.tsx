import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, BookOpen, School } from "lucide-react";
import { Demo } from "./demo";
import { CoverCarousel } from "./carousel";
import s from "./presentacion.module.css";

export const metadata: Metadata = {
  title: "Presentación para familias y colegios",
  description:
    "Prueba una lectura, sigue un aula de ejemplo y compara la propuesta de LeeContigo para familias y colegios.",
};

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
      <header className={s.hero}>
        <div className={s.heroCopy}>
          <p className={s.eyebrow}>LeeContigo para familias y colegios</p>
          <h1>¿Qué leer después?</h1>
          <p>
            Acompaña a lectores de 6 a 12 años con cuentos ilustrados, pistas
            para volver al texto y un seguimiento que ayuda a elegir la
            siguiente actividad.
          </p>
          <div className={s.actions}>
            <Link className={s.primary} href="/acceso">
              Comenzar <ArrowRight size={18} aria-hidden="true" />
            </Link>
            <Link className={s.secondary} href="/planes">
              Consultar planes
            </Link>
          </div>
        </div>
        <CoverCarousel />
      </header>
      <section aria-labelledby="family-school" className={s.people}>
        <h2 id="family-school">Lectura para familias y colegios</h2>
        <div className={s.paths}>
          <section>
            <BookOpen aria-hidden="true" />
            <div>
              <h2>En familia</h2>
              <p>
                Ve qué pregunta resolvió cada lector, conversa sobre la pista y
                acuerda una meta para la semana.
              </p>
              <Link href="/cuenta?accion=alta">
                Crear una cuenta familiar{" "}
                <ArrowRight size={15} aria-hidden="true" />
              </Link>
            </div>
          </section>
          <section>
            <School aria-hidden="true" />
            <div>
              <h2>En el colegio</h2>
              <p>
                Asigna una lectura a un grupo, reutiliza material autorizado y
                consulta qué estudiantes necesitan otra práctica.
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
            Elige un momento y prueba una decisión. Río, el grupo Colibrí y las
            cifras son ficticios. Los enlaces a espacios privados requieren un
            acceso propio.
          </p>
        </div>
        <Demo key={index} index={index} />
      </section>
      <section className={s.closing}>
        <div>
          <h2>Probarlo con tu familia o tu colegio</h2>
          <p>
            Empieza con una cuenta adulta y un espacio familiar gratuito. Si
            representas a un colegio, crea tu espacio institucional, organiza un
            aula e invita a tu equipo.
          </p>
        </div>
        <Link className={s.primary} href="/planes">
          Consultar planes <ArrowRight size={16} aria-hidden="true" />
        </Link>
      </section>
    </article>
  );
}
