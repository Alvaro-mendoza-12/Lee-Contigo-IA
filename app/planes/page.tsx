import Link from "next/link";
import offers from "@/servidor-cuentas/offers.json";
import limits from "@/servidor-cuentas/plan-limits.json";
import { PaymentPreview } from "@/components/payment-preview";
import { supportEmail, supportLink } from "@/lib/support";
import styles from "@/app/panel/panel.module.css";
import p from "./planes.module.css";

export const metadata = {
  title: "Planes de lectura para familias y colegios",
  description:
    "Compara perfiles, seguimiento, materiales y límites de las modalidades de LeeContigo en Perú.",
};
const money = (minor: number) =>
  new Intl.NumberFormat("es-PE", { style: "currency", currency: "PEN" }).format(
    minor / 100,
  );
const monthly = offers.find((o) => o.id === "family-month")!;
const individual = offers.find((o) => o.id === "individual-month")!;
const annual = offers.find((o) => o.id === "family-year")!;
const school = offers.find((o) => o.id === "school-month")!;
const familySignup = "/cuenta?accion=alta&tipo=familia";
const schoolSignup = "/cuenta?accion=alta&tipo=institucion";
const options = [
  {
    plan: limits.free,
    price: "Sin coste",
    period: "Para empezar con un lector",
    benefit:
      "Organiza su primera práctica, consulta qué terminó y acuerda una meta.",
    href: familySignup,
    action: "Crear cuenta familiar",
  },
  {
    plan: limits.individual,
    price: money(individual.unitPriceMinor),
    period: "Total propuesto por mes",
    benefit:
      "Más práctica para un lector y más espacio para conservar materiales y preparar cuentos.",
    href: supportLink("Consultar ampliación al plan Individual de LeeContigo"),
    action: "Consultar plan individual",
  },
  {
    plan: limits.family,
    price: money(monthly.unitPriceMinor),
    period:
      "Total propuesto por mes · " + money(annual.unitPriceMinor) + " por año",
    benefit:
      "Cada lector tiene su nivel, sus actividades y una ruta individual. Los acompañantes autorizados revisan cada historial.",
    href: supportLink("Consultar ampliación al plan Familia de LeeContigo"),
    action: "Consultar plan familiar",
  },
  {
    plan: limits.school,
    price: money(school.unitPriceMinor),
    period: "Total propuesto al mes por bloque",
    benefit:
      "Organiza grupos, invita a docentes, reutiliza materiales y consulta los resultados por lector.",
    href: schoolSignup,
    action: "Crear cuenta institucional",
  },
];
export default function Plans() {
  return (
    <article className={styles.page}>
      <Link className={styles.back} href="/presentacion">
        ← Lectura para familias y colegios
      </Link>
      <header className={p.intro}>
        <p className={p.place}>Familias y colegios · Perú</p>
        <h1>Planes de lectura</h1>
        <p>
          Empieza con una cuenta gratuita o prueba un espacio institucional.
          Compara cuántos lectores puedes acompañar y cuánto material puedes
          preparar. Los precios de pago son referencias en soles; los cobros
          están deshabilitados.
        </p>
        <div className={p.actions}>
          <Link className={styles.primary} href={familySignup}>
            Comenzar en familia
          </Link>
          <Link href={schoolSignup}>Comenzar como institución</Link>
        </div>
      </header>
      <div className={p.offers}>
        {options.map(({ plan, price, period, benefit, href, action }) => (
          <section key={plan.label} className={p.offer}>
            <h2>{plan.label}</h2>
            <div className={styles.price}>{price}</div>
            <p>{period}</p>
            <p>
              <strong>
                {plan.seats}{" "}
                {plan.seats === 1 ? "perfil lector" : "plazas lectoras"}
                {plan === limits.school ? " por bloque" : ""}
              </strong>
            </p>
            <p className={p.when}>{benefit}</p>
            {href.startsWith("mailto:") ? (
              <a href={href}>{action}</a>
            ) : (
              <Link href={href}>{action}</Link>
            )}
          </section>
        ))}
      </div>
      <section className={p.allowances} aria-labelledby="allowances-title">
        <h2 id="allowances-title">Qué uso incluye cada modalidad</h2>
        <p>
          Una asignación cuenta por cada lector que recibe una actividad nueva.
          El cupo de materiales se ocupa mientras están guardados. Los
          borradores de cuentos con IA se cuentan por cuenta adulta.
        </p>
        <div className={p.tableWrap}>
          <table>
            <caption>Límites de lectura y preparación</caption>
            <thead>
              <tr>
                <th scope="col">Modalidad</th>
                <th scope="col">Perfiles</th>
                <th scope="col">Asignaciones por semana</th>
                <th scope="col">Materiales guardados</th>
                <th scope="col">Borradores IA por semana</th>
              </tr>
            </thead>
            <tbody>
              {[
                limits.free,
                limits.schoolTrial,
                limits.individual,
                limits.family,
                limits.school,
              ].map((plan) => (
                <tr key={plan.label}>
                  <th scope="row">
                    {plan.label}
                    {plan === limits.school ? " (1 bloque)" : ""}
                  </th>
                  <td>{plan.seats}</td>
                  <td>{plan.weeklyAssignments}</td>
                  <td>{plan.materials}</td>
                  <td>{plan.weeklyStories}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p>
          Las cuotas semanales se restablecen el lunes a las 00:00 de Lima. En
          colegios, plazas, asignaciones y materiales crecen por bloque. El
          máximo de {limits.school.weeklyStories} borradores por adulto se
          mantiene. Las actividades ya asignadas y el historial siguen
          disponibles al alcanzar una cuota.
        </p>
        <Link href="/panel#uso">Ver el uso de mi cuenta y mis espacios</Link>
      </section>
      <section className={p.capacity} aria-labelledby="school-capacity">
        <div>
          <h2 id="school-capacity">¿Cuántas plazas necesita tu colegio?</h2>
          <p>
            La prueba institucional ofrece {limits.schoolTrial.seats} plazas
            durante {limits.schoolTrial.days} días. Para comparar la oferta
            escolar, cuenta los perfiles activos previstos en la institución.
            Con 26 lectores se necesitarían dos bloques.
          </p>
          <Link href="/colegios">Preparar una propuesta institucional</Link>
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
            {[1, 2, 4].map((n) => (
              <tr key={n}>
                <th scope="row">{n * school.unitSeats}</th>
                <td>{n}</td>
                <td>{money(n * school.unitPriceMinor)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <div className={styles.grid}>
        <PaymentPreview />
        <section className={styles.card}>
          <h2>Gestionar mi plan</h2>
          <p>
            En tu espacio adulto puedes consultar la capacidad disponible y
            activar la modalidad gratuita que corresponda. Si hace falta
            ampliarla, indica al equipo el plan y el número de plazas. El equipo
            revisa la solicitud antes de cualquier cambio.
          </p>
          <Link className={styles.primary} href="/panel#uso">
            Abrir mi espacio
          </Link>
          <p>
            <a
              href={supportLink(
                "Consultar capacidad y ampliación de LeeContigo",
              )}
            >
              Consultar a {supportEmail}
            </a>
          </p>
          <Link href="/presentacion">Ver cómo se acompaña una lectura</Link>
        </section>
      </div>
    </article>
  );
}
