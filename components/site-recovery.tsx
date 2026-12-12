/* eslint-disable @next/next/no-html-link-for-pages -- Full navigation remains available if client routing fails. */
/* eslint-disable @next/next/no-img-element -- Must render even when the image optimizer is the part that failed. */
import { supportEmail, supportLink } from "@/lib/support";
import styles from "./site-recovery.module.css";

/**
 * Shown when a page fails to render. Friendly for a child, useful for the
 * adult: what still works, what to try, and a reference code for support.
 */
export function SiteRecovery({
  retry,
  digest,
}: {
  retry: () => void;
  digest?: string;
}) {
  return (
    <section className={styles.card} aria-labelledby="recovery-title">
      <img
        className={styles.luma}
        src="/characters/luma/poster-v3.webp"
        width={150}
        height={150}
        alt=""
      />
      <p className={styles.code}>Algo no salió bien</p>
      <h1 id="recovery-title">Se nos enredaron las páginas.</h1>
      <p>
        Luma está ordenando el libro. Tu lectura está a salvo: el marcador se
        guarda en este dispositivo. Prueba otra vez en un momento.
      </p>
      <div className={styles.actions}>
        <button type="button" onClick={retry}>
          Intentar de nuevo
        </button>
        <a href="/biblioteca">Ir a los cuentos</a>
        <a href="/">Volver al inicio</a>
      </div>
      {digest && (
        <p className={styles.reference}>
          Si vuelve a pasar, una persona adulta puede escribir a{" "}
          <a
            href={supportLink(
              "Error al abrir una página de LeeContigo",
              "Código del error: " + digest,
            )}
          >
            {supportEmail}
          </a>{" "}
          con este código: <code>{digest}</code>
        </p>
      )}
    </section>
  );
}
