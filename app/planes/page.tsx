import Link from "next/link";
import offers from "@/servidor-cuentas/offers.json";
import { PaymentPreview } from "@/components/payment-preview";
import { supportEmail, supportLink } from "@/lib/support";
import styles from "@/app/panel/panel.module.css";
import p from "./planes.module.css";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Planes de lectura para familias y colegios",
  description:
    "Compara las licencias de la beta de LeeContigo para familias y aulas en Perú.",
};
export default function Plans() {
  const school = offers.find((offer) => offer.kind === "school")!;
  const value = (minor: number) =>
    new Intl.NumberFormat("es-PE", {
      style: "currency",
      currency: school.currency,
    }).format(minor / 100);
  return (
    <article className={styles.page}>
      <Link className={styles.back} href="/acompanar">
        ← Acompañar una lectura
      </Link>
      <header className={p.intro}>
        <p className={p.place}>Piloto gratuito en Perú</p>
        <h1>Planes de lectura</h1>
        <p>
          Compara cómo acompañar en casa o coordinar a varias aulas. Los
          importes son precios totales propuestos en soles. Las plazas del
          piloto son gratuitas y el pago está deshabilitado.
        </p>
        <div className={p.actions}>
          <Link href="/muestra" className={styles.primary}>
            Probar el acompañamiento sin cuenta
          </Link>
          <Link href="/presentacion">
            Explorar la presentación para familias y colegios
          </Link>
        </div>
      </header>
      <div className={p.offers}>
        {offers.map((o) => (
          <section key={o.id} className={p.offer}>
            <h2>{o.label}</h2>
            <div className={styles.price}>{value(o.unitPriceMinor)}</div>
            <p>
              {o.period === "annual" ? "Por año" : "Por mes"} ·{" "}
              {o.kind === "school" ? "por bloque de " : "hasta "}
              {o.unitSeats} lectores
            </p>
            <ul>
              {(o.kind === "family"
                ? [
                    "Perfil, nivel y meta semanal por lector.",
                    "Actividades de comprensión con materiales autorizados.",
                    "Informe individual para elegir la próxima práctica.",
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
            <p className={p.when}>
              {o.period === "annual"
                ? "El mismo acompañamiento familiar durante doce meses."
                : o.kind === "school"
                  ? "Para una dirección escolar que organiza varios grupos y docentes."
                  : "Para una familia que quiere probar la rutina mes a mes."}
            </p>
          </section>
        ))}
      </div>
      <section className={p.capacity} aria-labelledby="school-capacity">
        <div>
          <h2 id="school-capacity">¿Cuántas plazas necesita tu colegio?</h2>
          <p>
            Cada bloque comparte las mismas herramientas. Con 26 lectores
            activos se necesitarían dos bloques. Un perfil archivado libera su
            plaza.
          </p>
        </div>
        <table>
          <caption>Importes mensuales propuestos para un colegio</caption>
          <thead>
            <tr>
              <th scope="col">Plazas</th>
              <th scope="col">Bloques</th>
              <th scope="col">Total al mes</th>
            </tr>
          </thead>
          <tbody>
            {[1, 2, 4].map((blocks) => (
              <tr key={blocks}>
                <th scope="row">{school.unitSeats * blocks}</th>
                <td>{blocks}</td>
                <td>{value(school.unitPriceMinor * blocks)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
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
