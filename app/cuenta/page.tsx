import type { Metadata } from "next";
import Link from "next/link";
import { adultAuthConfig } from "@/lib/adult-auth";
import { getAdultSession } from "@/lib/adult-session";
import { LoginForm } from "./login-form";
import { logoutAdult } from "./actions";
import styles from "./cuenta.module.css";

export const metadata: Metadata = {
  title: "Cuenta de acompañante",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

export default async function AdultAccountPage() {
  const config = adultAuthConfig();
  const session = await getAdultSession();
  return (
    <div className={styles.page}>
      <Link className="back-link" href="/acompanar">
        ← Volver a Acompañar
      </Link>
      <section className={styles.card}>
        <h1>Cuenta de acompañante</h1>
        {session ? (
          <>
            <p>
              Tu sesión está abierta en este navegador. Puedes preparar un
              cuento y leerlo juntos.
            </p>
            <Link href="/crear" className="button">
              Preparar un cuento
            </Link>
            <Link href="/acompanar" className="inline-link">
              Planificar una lectura
            </Link>
            <form action={logoutAdult}>
              <button type="submit" className="button button-outline">
                Cerrar sesión
              </button>
            </form>
            <small>
              La sesión dura 30 minutos. Ciérrala al terminar en un equipo
              compartido.
            </small>
          </>
        ) : config ? (
          <>
            <p>
              Usa tu cuenta de Novvin para preparar cuentos en familia.
              Introduce únicamente tus datos de adulto. LeeContigo comprueba el
              acceso con Novvin. El progreso lector se guarda en este navegador.
            </p>
            {!config.openAccess && (
              <p>
                Este piloto recibe a familias y docentes con invitación. Entra
                con el correo que invitó tu equipo.
              </p>
            )}
            <LoginForm />
            <div className={styles.links}>
              <a href="https://novvinapp.com/forgot-password" rel="noreferrer">
                Recuperar mi contraseña en Novvin
              </a>
              <a href="https://novvinapp.com/register" rel="noreferrer">
                Crear una cuenta de adulto en Novvin
              </a>
            </div>
          </>
        ) : (
          <>
            <h2>El acceso de adultos está en preparación</h2>
            <p>
              Mientras se habilita el acceso en esta web, pueden elegir un
              cuento de la biblioteca y practicar juntos.
            </p>
          </>
        )}
        <div className={styles.links}>
          <Link href="/biblioteca">Ir a la biblioteca</Link>
          <Link href="/privacidad">Cómo cuidamos los datos</Link>
        </div>
      </section>
    </div>
  );
}
