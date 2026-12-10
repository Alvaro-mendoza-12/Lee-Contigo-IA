import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, School } from "lucide-react";
import { PresentationHero } from "./carousel";
import s from "./presentacion.module.css";

export function ReadingLanding({ children }: { children: ReactNode }) {
  return (
    <article className={s.page}>
      <PresentationHero>
        <div className={s.heroCopy}>
          <p className={s.age}>Para lectores de 6 a 12 años</p>
          <h1>¿Qué leer después?</h1>
          <p>
            Cuentos ilustrados y actividades para comprender lo que lees, en
            casa y en el colegio.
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
          <Link
            className={s.path}
            href="/cuenta?accion=alta&tipo=familia"
            aria-labelledby="family-action"
          >
            <span className={s.pathIcon}>
              <BookOpen size={21} aria-hidden="true" />
            </span>
            <div>
              <h3>En familia</h3>
              <p>Elijan un cuento y sigan una meta semanal.</p>
              <strong id="family-action">Crear una cuenta familiar</strong>
            </div>
            <ArrowRight size={18} aria-hidden="true" />
          </Link>
          <Link
            className={s.path}
            href="/colegios"
            aria-labelledby="school-action"
          >
            <span className={s.pathIcon}>
              <School size={21} aria-hidden="true" />
            </span>
            <div>
              <h3>En el colegio</h3>
              <p>Asigna lecturas y sigue a cada grupo.</p>
              <strong id="school-action">Ver opciones para colegios</strong>
            </div>
            <ArrowRight size={18} aria-hidden="true" />
          </Link>
        </div>
      </section>
      {children}
    </article>
  );
}
