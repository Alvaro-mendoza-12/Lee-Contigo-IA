import Link from "next/link";
import { BookOpen, ChartNoAxesColumn, UsersRound } from "lucide-react";
import limits from "@/servidor-cuentas/plan-limits.json";
import { SchoolProposal } from "./proposal";
import styles from "./school.module.css";
export const metadata = {
  title: "Lectura para colegios",
  description:
    "Organiza grupos, reutiliza lecturas autorizadas y compara la capacidad que necesita tu institución.",
};
export default function SchoolsPage() {
  return (
    <article className={styles.page}>
      <Link href="/presentacion" className={styles.back}>
        ← Lectura para familias y colegios
      </Link>
      <header className={styles.heading}>
        <p className={styles.kicker}>Para dirección y docentes</p>
        <h1>Una lectura para todo el grupo. Una ruta para cada lector.</h1>
        <p>
          Reúne las actividades de tus aulas en un espacio institucional. Cada
          docente acompaña a sus grupos y dirección consulta quién participa y
          cuántas plazas están ocupadas.
        </p>
        <div className={styles.actions}>
          <Link className="button" href="/cuenta?accion=alta&tipo=institucion">
            Registrar mi institución
          </Link>
          <Link href="/planes">Comparar planes</Link>
        </div>
      </header>
      <section aria-labelledby="servicios">
        <h2 id="servicios">Qué recibe el colegio</h2>
        <div className={styles.features}>
          <div>
            <UsersRound aria-hidden="true" />
            <h3>Un equipo con permisos</h3>
            <p>
              Dirección invita docentes, asigna los grupos y puede retirar o
              transferir accesos.
            </p>
          </div>
          <div>
            <BookOpen aria-hidden="true" />
            <h3>Material para reutilizar</h3>
            <p>
              Prepara un texto autorizado con su pregunta y pista. Asígnalo a un
              lector o a su grupo.
            </p>
          </div>
          <div>
            <ChartNoAxesColumn aria-hidden="true" />
            <h3>Seguimiento por lector</h3>
            <p>
              Consulta qué se terminó al primer intento, cuándo hizo falta una
              pista y qué práctica proponer.
            </p>
          </div>
        </div>
      </section>
      <section>
        <h2>Empezar con un grupo pequeño</h2>
        <p>
          La cuenta adulta se registra directamente. Activa la prueba desde el
          espacio institucional: {limits.schoolTrial.seats} plazas por{" "}
          {limits.schoolTrial.days} días con perfiles ficticios. Para ensayar,
          elige un grupo y una lectura autorizada, invita a su docente y revisen
          juntos los resultados de esa actividad.
        </p>
      </section>
      <SchoolProposal />
      <nav className={styles.links} aria-label="Recursos del colegio">
        <Link href="/acceso">Entrar a mi espacio</Link>
        <Link href="/privacidad">Consultar el uso de datos</Link>
      </nav>
    </article>
  );
}
