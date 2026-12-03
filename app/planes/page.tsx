import Link from "next/link";
import offers from "@/servidor-cuentas/offers.json";
import { PanelForm } from "@/app/panel/forms";
import styles from "@/app/panel/panel.module.css";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Planes de lectura para familias y colegios",
  description:
    "Compara las licencias de la beta de LeeContigo para familias y aulas en Perú.",
};
export default function Plans() {
  const contact = process.env.LEECONTIGO_PILOT_EMAIL?.trim();
  const contactUrl =
    contact && /^[\w.+-]+@[\w.-]+\.[a-z]{2,}$/i.test(contact)
      ? "mailto:" + contact + "?subject=Alta%20de%20LeeContigo"
      : null;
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
        <section className={styles.card}>
          <h2>Contratar en el piloto</h2>
          <p>
            Estos son los importes totales propuestos en soles para Perú. Entra
            con tu cuenta adulta, crea un espacio y registra el pedido. El
            equipo activa las plazas tras confirmar el pago. La renovación es
            manual.
          </p>
          <Link href="/panel" className={styles.primary}>
            Entrar a mi espacio
          </Link>
          <p>
            <Link href="/colegios">
              Ver la propuesta de piloto acompañado para colegios
            </Link>
          </p>
        </section>
        <section className={styles.card}>
          <h2>Solicitar mi cuenta adulta</h2>
          <p>
            Usa el correo de la persona que acompañará al lector o contratará
            para su institución.
          </p>
          <PanelForm operation="enroll" label="Solicitar código por correo">
            <label>
              Mi correo adulto
              <input
                type="email"
                name="email"
                autoComplete="email"
                maxLength={254}
                required
              />
            </label>
            <label>
              <input type="checkbox" name="adult" value="yes" required />
              Soy mayor de edad.
            </label>
          </PanelForm>
          <p>
            <Link href="/cuenta?accion=alta">Ya tengo mi código de alta</Link>
          </p>
          {contactUrl && (
            <a href={contactUrl}>Contactar con el equipo del piloto</a>
          )}
        </section>
      </div>
      <p>
        La biblioteca de cuentos y las pistas preparadas siguen abiertas para
        las familias. <Link href="/biblioteca">Elegir una lectura</Link>
      </p>
    </article>
  );
}
