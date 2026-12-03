import type { Metadata } from "next";
import Link from "next/link";
import { supportLink, supportEmail } from "@/lib/support";
import { readAdultAccess } from "@/lib/adult-session";
import { adultAuthConfig, callIdentity } from "@/lib/adult-auth";
import { AccountForm } from "./login-form";
import { PanelForm } from "@/app/panel/forms";
import { logoutAdult } from "./actions";
import styles from "./cuenta.module.css";

export const metadata: Metadata = {
  title: "Cuenta de acompañante",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

export default async function AdultAccountPage({
  searchParams,
}: {
  searchParams: Promise<{
    accion?: string | string[];
    aviso?: string | string[];
  }>;
}) {
  const access = await readAdultAccess();
  const { accion, aviso } = await searchParams;
  const mode =
    accion === "alta"
      ? "register"
      : accion === "recuperar"
        ? "recover"
        : "login";
  const config =
    mode === "register" && access.status === "signed-out"
      ? adultAuthConfig()
      : null;
  const delivery = config
    ? await callIdentity(config, "enroll", { operation: "delivery-mode" })
    : null;
  const automatic =
    delivery?.ok &&
    (await delivery.json().catch(() => null))?.automatic === true;
  return (
    <div className={styles.page}>
      <Link className="back-link" href="/acompanar">
        ← Volver a Acompañar
      </Link>
      <section className={styles.card}>
        <h1>Cuenta de acompañante</h1>
        {aviso === "recuperada" && (
          <p role="status">
            Ya puedes entrar con tu nueva contraseña. Las sesiones anteriores se
            han cerrado.
          </p>
        )}
        {aviso === "cierre-local" && (
          <p role="status">
            Se cerró el acceso en este navegador. El servicio no pudo confirmar
            la revocación. La sesión caduca a los 30 minutos de entrar.
          </p>
        )}
        {access.status === "active" ? (
          <>
            <p>
              Tu sesión está abierta. Puedes preparar un cuento y leerlo en
              familia o en el aula.
            </p>
            <Link href="/panel" className="button">
              Mi espacio lector
            </Link>
            <Link href="/crear" className="inline-link">
              Preparar un cuento
            </Link>
            <Link href="/acompanar" className="inline-link">
              Planificar una lectura
            </Link>
            <a href="/cuenta/datos" className="inline-link">
              Descargar mis datos de cuenta (JSON)
            </a>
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
        ) : access.status === "unavailable" ? (
          <>
            <h2>No pudimos comprobar tu sesión</h2>
            <p>
              Vuelve a intentarlo en unos minutos. Puedes seguir leyendo en la
              biblioteca.
            </p>
            <form action={logoutAdult}>
              <button type="submit" className="button button-outline">
                Cerrar sesión en este navegador
              </button>
            </form>
          </>
        ) : access.status === "disabled" ? (
          <>
            <h2>El acceso de adultos está en preparación</h2>
            <p>
              Mientras se habilitan las cuentas en esta web, pueden elegir un
              cuento en la biblioteca y practicar juntos.
            </p>
            <Link href="/muestra" className="button">
              Probar el acompañamiento sin cuenta
            </Link>
          </>
        ) : (
          <>
            {mode === "login" ? (
              <p>
                Entra con tu cuenta de LeeContigo para preparar cuentos. La
                biblioteca está abierta para los niños y el progreso lector se
                guarda en este navegador.
              </p>
            ) : mode === "register" ? (
              <>
                <h2>Crear mi cuenta de LeeContigo</h2>
                <p>
                  Escribe el correo donde recibiste la invitación y el código
                  que la acompaña. El código sirve para una sola alta.
                </p>
              </>
            ) : (
              <>
                <h2>Recuperar el acceso</h2>
                <p>
                  Solicita tu código de recuperación a quien te invitó al
                  piloto. El equipo verificará tu identidad antes de
                  entregártelo. Al cambiar la contraseña se cerrarán tus
                  sesiones anteriores.
                </p>
              </>
            )}
            <AccountForm mode={mode} key={mode} />
            {mode === "register" && (
              <details>
                <summary>Solicitar mi código de alta</summary>
                <p>
                  Escribe desde tu correo de adulto para solicitar una
                  invitación al piloto.
                  <a
                    className="inline-link"
                    href={supportLink(
                      "Solicitar invitación adulta a LeeContigo",
                    )}
                  >
                    Pedir mi invitación a soporte
                  </a>
                </p>
                {automatic && (
                  <PanelForm
                    operation="enroll"
                    label="Solicitar código por correo"
                  >
                    <label>
                      Correo para el alta
                      <input
                        type="email"
                        name="email"
                        maxLength={254}
                        required
                        autoComplete="email"
                      />
                    </label>
                    <label>
                      <input
                        type="checkbox"
                        name="adult"
                        value="yes"
                        required
                      />
                      Soy una persona adulta.
                    </label>
                  </PanelForm>
                )}
              </details>
            )}
          </>
        )}
        <div className={styles.links}>
          <Link href="/planes">Planes para familias y colegios</Link>
          <a href={supportLink("Soporte de cuenta de LeeContigo")}>
            Soporte · {supportEmail}
          </a>
          <Link href="/aprender">Entrar con un código de lector</Link>
          <Link href="/biblioteca">Ir a la biblioteca</Link>
          <Link href="/privacidad">Cómo cuidamos los datos</Link>
        </div>
      </section>
    </div>
  );
}
