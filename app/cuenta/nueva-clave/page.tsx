import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { readAdultAccess } from "@/lib/adult-session";
import { logoutAdult } from "../actions";
import { TemporaryPasswordForm } from "./temporary-password-form";
import styles from "../cuenta.module.css";

export const metadata: Metadata = {
  title: "Elige tu contraseña",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

export default async function TemporaryPasswordPage() {
  const access = await readAdultAccess();
  if (access.status === "active") redirect("/acceso");
  if (access.status !== "password-change") redirect("/cuenta");
  return (
    <div className={`${styles.accountPage} ${styles.accountPageSingle}`}>
      <div className={styles.accountLayout}>
        <section className={styles.card} aria-labelledby="nueva-clave-titulo">
          <h1 id="nueva-clave-titulo">Elige tu contraseña</h1>
          <p>
            Entraste con la contraseña temporal que te dio la persona titular
            del espacio. Antes de continuar, crea una contraseña que solo tú
            conozcas y confirma las condiciones de uso.
          </p>
          <TemporaryPasswordForm />
          <form action={logoutAdult}>
            <button type="submit" className="button button-outline">
              Cerrar sesión
            </button>
          </form>
          <small>
            Al guardarla se cierran tus otras sesiones abiertas con la
            contraseña temporal.
          </small>
        </section>
      </div>
    </div>
  );
}
