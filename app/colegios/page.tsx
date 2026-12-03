import Link from "next/link";
import { SchoolProposal } from "./proposal";
import styles from "./school.module.css";

export const metadata = {
  title: "Piloto de lectura para colegios",
  description:
    "Propuesta de cuatro semanas de lectura acompañada para un aula de primaria.",
};

export default function SchoolsPage() {
  const address = process.env.LEECONTIGO_PILOT_EMAIL?.trim();
  const contact =
    address && /^[\w.+-]+@[\w.-]+\.[a-z]{2,}$/i.test(address)
      ? address
      : undefined;
  return (
    <article className={styles.page}>
      <Link href="/acompanar" className={styles.back}>
        ← Volver a la guía docente
      </Link>
      <header className={styles.heading}>
        <h1>Un piloto de lectura para tu aula</h1>
        <p>
          Durante cuatro semanas, el docente acompaña dos lecturas por semana.
          El grupo practica cómo encontrar una pista y explicar una idea con sus
          propias palabras.
        </p>
      </header>
      <section aria-labelledby="pilot-includes">
        <h2 id="pilot-includes">Qué recibe el colegio</h2>
        <ul className={styles.includes}>
          <li>
            <strong>Una inducción docente.</strong> El equipo practica con un
            cuento y prepara la primera conversación.
          </li>
          <li>
            <strong>Ocho actividades de catálogo.</strong> Cada una tiene una
            pregunta para conversar antes, durante y después de leer.
          </li>
          <li>
            <strong>Una revisión al cierre.</strong> El colegio contrasta
            participación, tiempo de preparación y dificultades usando totales
            por aula.
          </li>
        </ul>
        <p>
          La propuesta está pensada para cuarto de primaria y hasta 25 lectores
          por aula. Los niños leen como visitantes.
        </p>
      </section>
      <SchoolProposal contact={contact} />
      <div className={styles.links}>
        <Link href="/planes">Comparar licencias y abrir un espacio escolar</Link>
        <Link href="/acompanar">Probar una lectura acompañada</Link>
        <Link href="/privacidad">Consultar el uso de datos</Link>
      </div>
    </article>
  );
}
