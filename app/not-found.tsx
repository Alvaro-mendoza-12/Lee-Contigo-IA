/* eslint-disable @next/next/no-img-element -- A light static poster; the 404 must stay simple. */
import Link from "next/link";
import styles from "@/components/site-recovery.module.css";

export const metadata = { title: "Página no encontrada" };

export default function NotFound() {
  return (
    <section className={styles.card} aria-labelledby="not-found-title">
      <img
        className={styles.luma}
        src="/characters/luma/poster-v3.webp"
        width={150}
        height={150}
        alt=""
      />
      <p className={styles.code}>Error 404 · Página no encontrada</p>
      <h1 id="not-found-title">
        Luma buscó por todo el bosque y no encontró esta página.
      </h1>
      <p>
        Puede que el enlace esté incompleto o que la página haya cambiado de
        lugar. Elige por dónde seguir:
      </p>
      <div className={styles.actions}>
        <Link className={styles.primaryLink} href="/biblioteca">
          Ir a los cuentos
        </Link>
        <Link href="/">Volver al inicio</Link>
        <Link href="/herramientas">Ver herramientas</Link>
      </div>
    </section>
  );
}
