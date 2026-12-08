import Link from "next/link";
import { shareMetadata } from "@/lib/site";
import offers from "@/servidor-cuentas/offers.json";
import limits from "@/servidor-cuentas/plan-limits.json";
import { PaymentPreview } from "@/components/payment-preview";
import { supportEmail, supportLink } from "@/lib/support";
import styles from "@/app/panel/panel.module.css";
import p from "./planes.module.css";

export const metadata = shareMetadata({
  title: "Planes de lectura para familias y colegios",
  description:
    "Compara perfiles, seguimiento, materiales y límites de las modalidades de LeeContigo en Perú.",
  path: "/planes",
});
const money = (minor: number) =>
  new Intl.NumberFormat("es-PE", { style: "currency", currency: "PEN" }).format(
    minor / 100,
  );
const monthly = offers.find((o) => o.id === "family-month")!;
const individual = offers.find((o) => o.id === "individual-month")!;
const annual = offers.find((o) => o.id === "family-year")!;
const school = offers.find((o) => o.id === "school-month")!;
const annualSavings = monthly.unitPriceMinor * 12 - annual.unitPriceMinor;
const firstReaderOverCapacity = school.unitSeats + 1;
const doubleBlockPrice = school.unitPriceMinor * 2;
// A narrated page of the catalogue or of a created book is about 300 characters.
const charactersPerPage = 300;
const narratedPages = (characters: number) =>
  Math.floor(characters / charactersPerPage);
const featurePlans = [
  limits.free,
  limits.schoolTrial,
  limits.individual,
  limits.family,
  limits.school,
];
const personalSignup = "/cuenta?accion=alta&tipo=personal";
const familySignup = "/cuenta?accion=alta&tipo=familia";
const schoolSignup = "/cuenta?accion=alta&tipo=institucion";
const options = [
  {
    plan: limits.free,
    price: "Sin coste",
    period: "Para empezar con un lector",
    benefit:
      "Organiza su primera práctica, consulta qué terminó y acuerda una meta.",
    href: personalSignup,
    action: "Crear cuenta Personal",
  },
  {
    plan: limits.individual,
    price: money(individual.unitPriceMinor),
    period: "Ampliación mensual de muestra",
    benefit:
      "Personal empieza gratis con un lector. Individual suma más voz natural, cuentos ilustrados, 12 semanas de historial y un resumen semanal para imprimir.",
    href: personalSignup,
    action: "Empezar en Personal gratis",
  },
  {
    plan: limits.family,
    price: money(monthly.unitPriceMinor),
    period:
      "Total propuesto por mes · " + money(annual.unitPriceMinor) + " por año",
    benefit:
      "Cada lector tiene su nivel, sus actividades y una ruta individual con 12 semanas de historial. Incluye el resumen imprimible y más voz natural para leer juntos.",
    href: familySignup,
    action: "Crear cuenta familiar",
  },
  {
    plan: limits.school,
    price: money(school.unitPriceMinor),
    period: "Total propuesto al mes por bloque",
    benefit:
      "Organiza grupos y docentes, entrega códigos a estudiantes y revisa informes de lectura por grupo y por lector.",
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
        <p className={p.place}>Personal, familias y colegios · Perú</p>
        <h1>Planes de lectura</h1>
        <p>
          Elige Personal para un lector, Familia para acompañar en casa o
          Institución para organizar aulas. El alta es gratuita. Los precios
          muestran posibles ampliaciones en soles. Los cobros están
          deshabilitados.
        </p>
        <div className={p.actions}>
          <Link className={styles.primary} href={personalSignup}>
            Comenzar con un lector
          </Link>
          <Link href={familySignup}>Comenzar en familia</Link>
          <Link href={schoolSignup}>Comenzar como institución</Link>
        </div>
      </header>
      <div className={p.offers}>
        {options.map(({ plan, price, period, benefit, href, action }) => (
          <section key={plan.label} className={p.offer}>
            <h2>{plan.label}</h2>
            <div className={styles.price}>{price}</div>
            <p>{period}</p>
            {plan === limits.family && annualSavings > 0 && (
              <p className={p.comparison}>
                El anual cuesta {money(annualSavings)} menos que 12
                mensualidades.
              </p>
            )}
            <p>
              <strong>
                {plan.seats}{" "}
                {plan.seats === 1 ? "perfil lector" : "plazas lectoras"}
                {plan === limits.school ? " por bloque" : ""}
              </strong>
            </p>
            <p className={p.when}>{benefit}</p>
            <Link href={href}>{action}</Link>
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
      <section className={p.allowances} id="funciones" aria-labelledby="features-title">
        <h2 id="features-title">Funciones de cada plan</h2>
        <p>
          Leer, practicar con pistas, crear cuentos con escenas dibujadas y
          escuchar con la voz del dispositivo es gratuito y no tiene límite.
          Los planes amplían lo que tiene un coste por uso y añaden
          herramientas para el adulto. El lector nunca ve precios ni avisos
          de compra: si se agota una cuota, la lectura sigue con la alternativa
          gratuita.
        </p>
        <div className={p.tableWrap}>
          <table>
            <caption>Qué incluye cada modalidad por persona adulta y semana</caption>
            <thead>
              <tr>
                <th scope="col">Función</th>
                {featurePlans.map((plan) => (
                  <th scope="col" key={plan.label}>
                    {plan.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">Voz natural para leer juntos</th>
                {featurePlans.map((plan) => (
                  <td key={plan.label}>≈ {narratedPages(plan.voiceCharacters)} páginas</td>
                ))}
              </tr>
              <tr>
                <th scope="row">Cuentos con ilustraciones creadas por IA</th>
                {featurePlans.map((plan) => (
                  <td key={plan.label}>{plan.illustratedBooks}</td>
                ))}
              </tr>
              <tr>
                <th scope="row">Historial del plan semanal</th>
                {featurePlans.map((plan) => (
                  <td key={plan.label}>{plan.historyWeeks} semanas</td>
                ))}
              </tr>
              <tr>
                <th scope="row">Resumen semanal para imprimir o guardar en PDF</th>
                {featurePlans.map((plan) => (
                  <td key={plan.label}>{plan.printableSummary ? "Incluido" : "—"}</td>
                ))}
              </tr>
              <tr>
                <th scope="row">Voz del dispositivo y escenas dibujadas</th>
                {featurePlans.map((plan) => (
                  <td key={plan.label}>Sin límite</td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
        <p>
          Una página narrada equivale a unos {charactersPerPage} caracteres.
          Las cuotas de voz e ilustraciones son de cada persona adulta y no se
          multiplican por bloque. Con varios espacios se aplica el plan más
          amplio, sin sumar cuotas.
        </p>
      </section>
      <section className={p.capacity} aria-labelledby="school-capacity">
        <div>
          <h2 id="school-capacity">¿Cuántas plazas necesita tu colegio?</h2>
          <p>
            Dirección organiza grupos e invita a docentes con correo verificado.
            Los estudiantes entran con un código temporal. Los informes reúnen
            las actividades completadas y las pistas que necesitó cada lector.
          </p>
          <p>
            Prueba {limits.schoolTrial.seats} plazas durante{" "}
            {limits.schoolTrial.days} días. La oferta de muestra crece en
            bloques de {school.unitSeats} plazas.
          </p>
          <p className={p.comparison}>
            Con {school.unitSeats} lectores, un bloque equivale a{" "}
            {money(school.unitPriceMinor / school.unitSeats)} por lector al mes.
            Con {firstReaderOverCapacity} lectores necesitarías dos bloques por{" "}
            {money(doubleBlockPrice)} al mes en total.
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
          <details className={p.feedback}>
            <summary>Opinar sobre los precios</summary>
            <p>
              Si eres una persona adulta, cuéntanos qué precio elegirías y por
              qué. Usa solo información del plan y la cantidad de plazas.
            </p>
            <div className={p.feedbackLinks}>
              <a
                href={supportLink(
                  "Opinión sobre el precio familiar de LeeContigo",
                  `Los precios de muestra son ${money(monthly.unitPriceMinor)} al mes o ${money(annual.unitPriceMinor)} al año.\n\n¿Qué opción elegirías y por qué?\n¿Con qué alternativa la comparas?`,
                )}
              >
                Opinar como familia por correo
              </a>
              <a
                href={supportLink(
                  "Opinión sobre el precio escolar de LeeContigo",
                  `El precio de muestra es ${money(school.unitPriceMinor)} al mes por bloque de ${school.unitSeats} plazas.\n\n¿Cuántas plazas usarían?\n¿Qué alternativa elegiría el colegio y por qué?`,
                )}
              >
                Opinar como colegio por correo
              </a>
            </div>
          </details>
        </section>
      </div>
    </article>
  );
}
