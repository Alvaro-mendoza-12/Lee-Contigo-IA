/* eslint-disable @next/next/no-html-link-for-pages -- Full navigation remains available if client routing fails. */
import styles from "./site-recovery.module.css";

export function SiteRecovery({ retry }: { retry: () => void }) {
  return (
    <section className={styles.card} aria-labelledby="recovery-title">
      <h1 id="recovery-title">Hagamos una pequeña pausa.</h1>
      <p>Estamos teniendo problemas para abrir esta página.</p>
      <div className={styles.actions}>
        <button type="button" onClick={retry}>
          Intentar de nuevo
        </button>
        <a href="/ayuda">Consultar ayuda</a>
        <a href="/">Volver al inicio</a>
      </div>
    </section>
  );
}
