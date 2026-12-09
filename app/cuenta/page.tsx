import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { supportLink } from "@/lib/support";
import { readAdultAccess } from "@/lib/adult-session";
import {
  adultAuthConfig,
  callIdentity,
  canonicalAccountUrl,
  passwordChangePath,
} from "@/lib/adult-auth";
import { AccountForm } from "./login-form";
import { MailRequestForm } from "./mail-request-form";
import { RecoveryForm } from "./recovery-form";
import { PanelForm } from "@/app/panel/forms";
import { closeOtherSessions, confirmMailbox, logoutAdult } from "./actions";
import { workspaceRequest } from "@/lib/workspace-client";
import { ReaderCompanion } from "./reader-companion";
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
    tipo?: string | string[];
    aviso?: string | string[];
    destino?: string | string[];
  }>;
}) {
  const query = await searchParams;
  const auth = adultAuthConfig();
  if (auth?.token === null) {
    const canonical = canonicalAccountUrl(
      auth,
      (await headers()).get("host"),
      query,
    );
    if (canonical) redirect(canonical);
  }
  const access = await readAdultAccess();
  if (access.status === "password-change") redirect(passwordChangePath);
  const { accion, aviso, tipo, destino } = query;
  const destination =
    destino === "biblioteca" ||
    destino === "verificar" ||
    destino === "espacio" ||
    destino === "consentimiento-escolar"
      ? destino
      : undefined;
  if (
    accion !== "recuperar" &&
    destination === "espacio" &&
    access.status === "active"
  )
    redirect("/panel?seccion=espacios");
  if (
    accion !== "recuperar" &&
    destination === "consentimiento-escolar" &&
    access.status === "active"
  )
    redirect("/cuenta/consentimiento-escolar");
  const invited = accion === "invitacion";
  const mode =
    accion === "alta" || invited
      ? "register"
      : accion === "recuperar"
        ? "recover"
        : "login";
  const showReaderEntry = access.status === "signed-out" && mode === "login";
  const showProfile = access.status === "active" && mode !== "recover";
  const heading = showProfile
    ? "Perfil y sesiones"
    : access.status === "signed-out" && mode === "register"
      ? "Crear mi cuenta de LeeContigo"
      : mode === "recover"
        ? "Cambia tu contraseña"
        : "Inicia sesión";
  const config =
    (invited && access.status === "signed-out") ||
    (mode === "recover" &&
      (access.status === "signed-out" || access.status === "active"))
      ? auth
      : null;
  const delivery = config
    ? await callIdentity(config, "enroll", {
        operation: invited ? "delivery-mode" : "account-notice-mode",
      })
    : null;
  const automatic =
    delivery?.ok &&
    (await delivery.json().catch(() => null))?.automatic === true;
  const settingsResponse = showProfile
    ? await workspaceRequest("account-settings")
    : null;
  const settings: {
    email: string;
    activeSessions: number;
    expiresAt: number;
    mailboxVerified: number;
    accountNotices?: boolean;
    institutionType: "school" | "academy" | "organization" | null;
  } | null = settingsResponse?.ok ? await settingsResponse.json() : null;
  return (
    <div
      className={`${styles.accountPage}${showReaderEntry ? "" : " " + styles.accountPageSingle}`}
      data-adult-account={access.status === "active" ? "" : undefined}
    >
      <div className={styles.accountLayout}>
        <section className={styles.card}>
          <h1>{heading}</h1>
          {aviso === "recuperada" && (
            <p role="status">
              Contraseña cambiada correctamente. Inicia sesión con tu nueva
              contraseña.
            </p>
          )}
          {aviso === "registro" &&
            access.status === "active" &&
            settings?.mailboxVerified === 0 && (
              <p role="status">
                Tu cuenta está creada. Busca el código de confirmación en tu
                correo para dejar lista la recuperación de contraseña.
              </p>
            )}
          {aviso === "cierre-local" && (
            <p role="status">
              Se cerró el acceso en este navegador. El servicio no pudo
              confirmar la revocación. La sesión caduca a los 30 minutos de
              entrar.
            </p>
          )}
          {showProfile ? (
            <>
              {aviso === "correo-verificado" && (
                <p role="status">Tu correo ya está verificado.</p>
              )}
              {aviso === "correo-error" && (
                <p role="alert">
                  Revisa el código de verificación de correo o solicita uno
                  nuevo.
                </p>
              )}
              {aviso === "correo-limite" && (
                <p role="alert">
                  Hubo demasiados intentos de verificar el correo. Espera unos
                  minutos o solicita un código nuevo cuando caduque el anterior.
                </p>
              )}
              {settings?.mailboxVerified === 0 && (
                <details
                  className={styles.verify}
                  open={
                    destination === "verificar" ||
                    aviso === "correo-error" ||
                    undefined
                  }
                >
                  <summary>
                    Verificar mi correo para recibir o enviar invitaciones
                  </summary>
                  <p>
                    {settings.accountNotices
                      ? "Te enviaremos un código a tu correo. Introdúcelo aquí con esta misma cuenta."
                      : "Solicita a soporte un código de verificación para tu correo. Cuando lo recibas, introdúcelo aquí con esta misma cuenta."}{" "}
                    Verificarlo también te permite recuperar tu contraseña.
                  </p>
                  {settings.accountNotices && <MailRequestForm />}
                  <a
                    href={supportLink(
                      "Verificar el correo de mi cuenta de LeeContigo",
                    )}
                  >
                    Solicitar verificación a soporte
                  </a>
                  <form action={confirmMailbox} className={styles.form}>
                    <label>
                      Código de verificación de correo
                      <input
                        type="text"
                        name="proof"
                        required
                        maxLength={48}
                        autoComplete="one-time-code"
                        autoCapitalize="none"
                        spellCheck={false}
                      />
                    </label>
                    <button className="button button-outline">
                      Confirmar mi correo
                    </button>
                  </form>
                  <form method="post" action="/cuenta/clave">
                    <p>
                      Si guardaste datos privados antes de confirmar tu correo,
                      puedes conservar una clave para la recuperación asistida.
                    </p>
                    <button className="button button-outline">
                      Descargar una clave de respaldo
                    </button>
                  </form>
                </details>
              )}
              {settings ? (
                <dl className={styles.details}>
                  {settings.institutionType && (
                    <div>
                      <dt>Tipo de institución registrada</dt>
                      <dd>
                        {
                          {
                            school: "Colegio",
                            academy: "Academia",
                            organization: "Organización educativa",
                          }[settings.institutionType]
                        }
                      </dd>
                    </div>
                  )}
                  <div>
                    <dt>Correo de tu cuenta</dt>
                    <dd>
                      {settings.email}
                      {settings.mailboxVerified === 0
                        ? " · Pendiente de verificación"
                        : ""}
                    </dd>
                  </div>
                  <div>
                    <dt>Sesiones activas</dt>
                    <dd>{settings.activeSessions}</dd>
                  </div>
                  <div>
                    <dt>Esta sesión vence</dt>
                    <dd>
                      {new Intl.DateTimeFormat("es-PE", {
                        hour: "2-digit",
                        minute: "2-digit",
                        timeZone: "America/Lima",
                      }).format(settings.expiresAt)}{" "}
                      (Lima)
                    </dd>
                  </div>
                </dl>
              ) : (
                <p role="alert">
                  No pudimos consultar los datos de tu sesión. Vuelve a
                  intentarlo.
                </p>
              )}
              {aviso === "sesiones-cerradas" && (
                <p role="status">
                  Cerramos las sesiones de tus otros dispositivos.
                </p>
              )}
              {aviso === "sesiones-error" && (
                <p role="alert">
                  No pudimos cerrar las otras sesiones. Inténtalo de nuevo.
                </p>
              )}
              <Link href="/acceso" className="button">
                Mi espacio lector
              </Link>
              {settings && settings.activeSessions > 1 && (
                <form action={closeOtherSessions}>
                  <button type="submit" className="button button-outline">
                    Cerrar las otras sesiones
                  </button>
                </form>
              )}
              <Link href="/crear" className="inline-link">
                Preparar un cuento
              </Link>
              <Link href="/acompanar" className="inline-link">
                Planificar una lectura
              </Link>
              <Link
                href="/cuenta/consentimiento-escolar"
                className="inline-link"
              >
                Permisos de lectura en colegios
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
                Vuelve a intentarlo en unos minutos. Si el problema continúa,
                contacta al equipo de soporte.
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
                Mientras se habilitan las cuentas en esta web, puedes consultar
                la presentación y los planes disponibles.
              </p>
              <Link href="/presentacion" className="button">
                Conocer LeeContigo
              </Link>
            </>
          ) : (
            <>
              {mode === "login" && destination ? (
                <p>
                  {destination === "biblioteca"
                    ? "Inicia sesión para abrir tu biblioteca."
                    : destination === "verificar"
                      ? "Inicia sesión con la cuenta cuyo correo vas a verificar."
                      : destination === "espacio"
                        ? "Inicia sesión con el correo que recibió la invitación al espacio."
                        : "Entra con el correo de tu cuenta."}
                </p>
              ) : mode === "register" ? (
                <p>
                  {invited
                    ? "Escribe el correo y el código de alta que recibiste. Después podrás aceptar tu invitación al espacio desde el panel."
                    : "Selecciona el espacio que quieres preparar."}
                </p>
              ) : mode === "recover" && !automatic ? (
                <p>
                  Si ya recibiste un código, úsalo aquí. Para conseguirlo,
                  escribe a soporte desde el correo de tu cuenta.
                </p>
              ) : null}
              {mode === "recover" ? (
                <RecoveryForm
                  automatic={Boolean(automatic)}
                  destination={destination}
                />
              ) : (
                <AccountForm
                  mode={mode}
                  invited={invited}
                  destination={destination}
                  initialKind={
                    tipo === "personal"
                      ? "personal"
                      : tipo === "institucion"
                        ? "school"
                        : "family"
                  }
                  key={
                    mode + String(invited) + String(tipo) + String(destination)
                  }
                />
              )}
              {mode === "recover" && (
                <a
                  className={styles.supportAction}
                  href={supportLink(
                    "Recuperar el acceso a mi cuenta de LeeContigo",
                  )}
                >
                  Solicitar ayuda para recuperar mi cuenta
                </a>
              )}
              {invited && (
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
          {showProfile && (
            <Link className="inline-link" href="/biblioteca">
              Ir a la biblioteca
            </Link>
          )}
        </section>
        {showReaderEntry && (
          <aside
            className={styles.studentOption}
            aria-labelledby="entrada-lector"
          >
            <div className={styles.studentArt}>
              <ReaderCompanion />
            </div>
            <div className={styles.studentCopy}>
              <h2 id="entrada-lector">¿Vienes a leer?</h2>
              <p>
                Entra con el usuario y la contraseña que te dio tu acompañante,
                o con tu código.
              </p>
            </div>
            <Link href="/aprender" className={styles.childLink}>
              Entrar con un código de lector{" "}
              <ArrowRight size={17} aria-hidden="true" />
            </Link>
          </aside>
        )}
      </div>
      <nav
        className={styles.accountUtility}
        aria-label="Planes y ayuda de la cuenta"
      >
        <Link href="/planes">Ver planes</Link>
        <a href={supportLink("Soporte de cuenta de LeeContigo")}>Soporte</a>
        <Link href="/privacidad">Privacidad</Link>
      </nav>
    </div>
  );
}
