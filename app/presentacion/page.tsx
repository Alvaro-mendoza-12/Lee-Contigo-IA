import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, BookOpen, School } from "lucide-react";
import seed from "@/public/images/semilla-ventana.png";
import { Demo, PrintButton } from "./demo";
import { escenas } from "./escenas";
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
            <a className={s.primary} href="#demostracion">
              Explorar la demostración{" "}
              <ArrowRight size={18} aria-hidden="true" />
            </a>
            <PrintButton />
          </div>
        </div>
        <figure className={s.book}>
          <Image
            src={seed}
            alt="Una semilla brota en una maceta junto a una regadera y una ventana iluminada."
            sizes="(max-width: 700px) 100vw, 45vw"
            priority
          />
          <figcaption>
            <BookOpen size={18} aria-hidden="true" />{" "}
            <span>
              De nuestra biblioteca <strong>La semilla viajera</strong>
            </span>
          </figcaption>
        </figure>
      </header>
      <div className={s.paths}>
        <section>
          <BookOpen aria-hidden="true" />
          <div>
            <h2>En familia</h2>
            <p>
              Ve qué pregunta resolvió cada lector, conversa sobre la pista y
              acuerda una meta para la semana.
            </p>
            <Link href="/muestra">
              Probar una lectura en familia{" "}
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
              Ver el piloto para colegios{" "}
              <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </div>
        </section>
      </div>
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
        <ol className={s.printScenes}>
          {escenas.map((scene) => (
            <li key={scene.menu}>
              <h3>{scene.title}</h3>
              <p>{scene.evidence}</p>
              <strong>{scene.question}</strong>
              <ul>
                {scene.replies.map((reply) => (
                  <li key={reply}>{reply}</li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      </section>
      <section className={s.closing}>
        <div>
          <h2>Probarlo con tu familia o tu colegio</h2>
          <p>
            Los pilotos tienen plazas gratuitas por tiempo acordado. El equipo
            trabaja con perfiles ficticios. Los precios propuestos se pueden
            consultar antes de decidir si la oferta tendría valor.
          </p>
        </div>
        <Link className={s.primary} href="/planes">
          Consultar planes y acceso <ArrowRight size={16} aria-hidden="true" />
        </Link>
      </section>
    </article>
  );
}
