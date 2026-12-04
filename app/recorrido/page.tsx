import type { Metadata } from "next";
import Link from "next/link";
import { BookOpen, School, UsersRound } from "lucide-react";
import { samples } from "@/lib/learning";
import sampleStyles from "../muestra/muestra.module.css";
import styles from "./recorrido.module.css";

export const metadata: Metadata = {
  title: "Cómo funciona LeeContigo",
  description:
    "Sigue un ejemplo de lectura y descubre cómo acompañan las familias y cómo organizan el piloto los colegios.",
};

export default function Tour() {
  return (
    <article className={sampleStyles.page}>
      <Link href="/" className="back-link">
        ← Volver al inicio
      </Link>
      <header className={sampleStyles.intro}>
        <div>
          <h1>Cómo funciona LeeContigo</h1>
          <p>
            Río está aprendiendo a descubrir el significado de una palabra por
            lo que cuenta la historia. Sigue su lectura y mira qué puede hacer
            después quien lo acompaña.
          </p>
          <Link
            href="/muestra?etapa=fluidez"
            className={`button ${styles.try}`}
          >
            Probar la lectura de Río
          </Link>
        </div>
      </header>
      <p className={styles.example}>
        Río, su grupo y todas las cifras de este recorrido son ejemplos
        ficticios. Puedes explorarlos sin registrarte.{" "}
        <Link className={styles.link} href="/presentacion">
          Explorar la presentación interactiva en doce momentos
        </Link>
      </p>
      <section className={styles.reader} aria-labelledby="lector">
        <div>
          <BookOpen aria-hidden="true" size={26} />
          <h2 id="lector">Río recibe una lectura</h2>
          <p>
            Su acompañante le asigna <strong>«{samples.fluidez.title}»</strong>{" "}
            y le entrega un código de estudiante. Río lo usa para abrir la
            actividad sin escribir su nombre ni su correo.
          </p>
          <Link className={styles.link} href="/aprender">
            Entrar con un código de estudiante
          </Link>
        </div>
        <div className={styles.fragment}>
          <blockquote>
            «Al salir del huerto, Inés encontró un sendero cubierto de hojas.
            Apenas se veía el camino.»
          </blockquote>
          <p>
            <strong>¿Qué significa «sendero»?</strong> Río elige primero una
            herramienta. Aparece una pista que le invita a releer la segunda
            frase. En el segundo intento reconoce que el sendero es un camino.
          </p>
        </div>
      </section>
      <div className={styles.pair}>
        <section className={styles.family} aria-labelledby="familia">
          <UsersRound aria-hidden="true" size={26} />
          <h2 id="familia">La familia elige qué practicar</h2>
          <p>
            En su espacio familiar, la persona adulta ve que esta semana Río
            terminó tres actividades. Resolvió una pregunta al primer intento y
            dos después de una pista.
          </p>
          <p>
            <strong>La siguiente práctica.</strong> Vuelven al texto de Inés,
            sustituyen «sendero» por «camino» y leen la frase en voz alta. El
            adulto puede anotar por separado si Río explicó la palabra con sus
            propias palabras.
          </p>
          <Link className={styles.link} href="/cuenta">
            Abrir mi cuenta de acompañante
          </Link>
        </section>
        <section className={styles.school} aria-labelledby="colegio">
          <School aria-hidden="true" size={26} />
          <h2 id="colegio">El colegio organiza su aula</h2>
          <p>
            En un colegio de ejemplo, la dirección ve{" "}
            <strong>18 de 25 plazas ocupadas</strong>. Invita a una docente y la
            asigna al grupo «Colibrí». Puede liberar una plaza al archivar un
            perfil.
          </p>
          <p>
            La docente prepara una lectura con una pregunta y una pista, elige
            «Grupo completo» y la asigna. Cada lector entra con su propio
            código. La docente consulta las actividades terminadas y revisa el
            avance individual del grupo.
          </p>
          <Link className={styles.link} href="/colegios">
            Ver la propuesta para colegios
          </Link>
        </section>
      </div>
      <section className={styles.access} aria-labelledby="acceso">
        <div>
          <h2 id="acceso">Participar en la beta</h2>
          <p>
            El equipo gestiona las invitaciones de las personas adultas y
            concede plazas gratuitas de piloto. Con una cuenta adulta y un
            espacio habilitado puedes asignar actividades a perfiles ficticios y
            consultar su progreso. El piloto todavía no admite expedientes de
            menores reales.
          </p>
          <p>
            Los planes muestran precios de ejemplo. El pago está deshabilitado.
          </p>
        </div>
        <Link className={styles.link} href="/planes">
          Ver planes y solicitar acceso
        </Link>
      </section>
      <p>
        <a className={styles.link} href="/cierre">
          Descargar el informe de cierre de la beta
        </a>
        {" · "}
        <Link className={styles.link} href="/api/version">
          Consultar la versión desplegada
        </Link>
      </p>
    </article>
  );
}
