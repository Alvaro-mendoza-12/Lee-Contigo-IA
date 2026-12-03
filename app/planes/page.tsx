import Link from "next/link";
import offers from "@/servidor-cuentas/offers.json";
import { PaymentPreview } from "@/components/payment-preview";
import { supportEmail, supportLink } from "@/lib/support";
import styles from "@/app/panel/panel.module.css";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Planes de lectura para familias y colegios",
  description:
    "Compara las licencias de la beta de LeeContigo para familias y aulas en Perú.",
};
export default function Plans() {
  return (
    <article className={styles.page}>
      <Link className={styles.back} href="/acompanar">
        ← Acompañar una lectura
      </Link>
      <header className={styles.header}>
        <h1>Planes de lectura</h1>
        <p>
          Una familia puede preparar una actividad para cada hijo. Un colegio
          puede organizar al equipo docente, compartir lecturas y seguir el
          trabajo de sus aulas.
        </p>
        <Link href="/muestra" className={styles.primary}>Probar el acompañamiento sin cuenta</Link>
      </header>
      <div className={styles.grid}>
        {offers.map((o) => (
          <section key={o.id} className={styles.card}>
            <h2>{o.label}</h2>
            <div className={styles.price}>
              {new Intl.NumberFormat("es-PE", {
                style: "currency",
                currency: o.currency,
              }).format(o.unitPriceMinor / 100)}
            </div>
            <p>
              {o.period === "annual" ? "Por año" : "Por mes"} ·{" "}
              {o.kind === "school" ? "por bloque de " : "hasta "}
              {o.unitSeats} lectores
            </p>
            <ul>
              {(o.kind === "family"
                ? [
                    "Un perfil y un nivel por lector.",
                    "Cuadernos propios y actividades de comprensión.",
                    "Seguimiento para quienes acompañan en casa.",
                  ]
                : [
                    "Plazas que el colegio puede reasignar.",
                    "Invitaciones para docentes por correo.",
                    "Aulas, lecturas asignadas y seguimiento del grupo.",
                  ]
              ).map((f) => (
                <li key={f}>{f}</li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      <div className={styles.grid}>
        <PaymentPreview />
        <section className={styles.card}>
          <h2>Participar en el piloto</h2>
          <p>
            El equipo invita a familias y colegios y asigna plazas gratuitas con
            fecha de vencimiento. Usa el correo de una persona adulta al
            solicitar acceso.
          </p>
          <Link href="/panel" className={styles.primary}>
            Entrar a mi espacio
          </Link>
          <p>
            <a href={supportLink("Solicitar acceso al piloto de LeeContigo")}>
              Solicitar acceso a {supportEmail}
            </a>
          </p>
          <p>
            <Link href="/cuenta?accion=alta">Ya tengo mi código de alta</Link>
          </p>
          <Link href="/colegios">Ver la propuesta para colegios</Link>
        </section>
      </div>
      <p>
        La biblioteca de cuentos y las pistas preparadas siguen abiertas para
        las familias. <Link href="/biblioteca">Elegir una lectura</Link>
      </p>
    </article>
  );
}
