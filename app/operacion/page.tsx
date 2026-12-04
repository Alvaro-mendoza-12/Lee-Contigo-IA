import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { workspaceRequest } from "@/lib/workspace-client";
import styles from "./operacion.module.css";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Superadministración",
  robots: { index: false, follow: false },
};

type Overview = {
  asOf: number;
  workspaces: { family: number; school: number };
  activeLicenses: number;
  activePilotLicenses: number;
  licensedSeats: number;
  assignedSeats: number;
  pendingOrders: number;
  reconciledGross: {
    currency: string;
    amountMinor: number;
    transactions: number;
  }[];
};

export default async function Operations() {
  const response = await workspaceRequest("operator-overview");
  if (response.status === 401) redirect("/cuenta");
  if (response.status === 403) notFound();
  if (!response.ok)
    return (
      <article className={styles.page}>
        <h1>Operaciones de LeeContigo</h1>
        <p role="alert">No se pudo consultar el servicio de licencias.</p>
        <Link href="/operacion">Reintentar</Link>
      </article>
    );
  const data: Overview = await response.json();
  const metrics = [
    ["Espacios familiares", data.workspaces.family],
    ["Colegios", data.workspaces.school],
    ["Licencias vigentes", data.activeLicenses],
    ["Pilotos vigentes", data.activePilotLicenses],
  ] as const;
  const percentage = data.licensedSeats
    ? Math.round((data.assignedSeats * 100) / data.licensedSeats)
    : 0;
  return (
    <article className={styles.page}>
      <nav aria-label="Operaciones">
        <Link href="/acceso">Mis espacios</Link>
        <Link href="/cuenta">Perfil y sesiones</Link>
      </nav>
      <header>
        <p>SUPERADMINISTRACIÓN</p>
        <h1>Operaciones de LeeContigo</h1>
        <span>
          Actualizado el{" "}
          {new Intl.DateTimeFormat("es-PE", {
            dateStyle: "long",
            timeStyle: "short",
            timeZone: "America/Lima",
          }).format(data.asOf)}{" "}
          (Lima)
        </span>
      </header>
      <dl className={styles.metrics}>
        {metrics.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <section className={styles.section}>
        <h2>Ocupación de licencias</h2>
        <label htmlFor="uso">
          {data.assignedSeats} de {data.licensedSeats} plazas asignadas
        </label>
        <progress id="uso" max={100} value={Math.min(100, percentage)} />
        <p>
          {data.licensedSeats
            ? `${percentage} % de ocupación en los espacios con licencia vigente.`
            : "Todavía no hay plazas vigentes."}
        </p>
      </section>
      <section className={styles.section}>
        <h2>Historial contable</h2>
        <p>
          Pedidos históricos pendientes con cotización vigente:{" "}
          {data.pendingOrders}.
        </p>
        {data.reconciledGross.length ? (
          <table>
            <caption>Pagos conciliados por moneda</caption>
            <thead>
              <tr>
                <th>Moneda</th>
                <th>Operaciones</th>
                <th>Total conciliado</th>
              </tr>
            </thead>
            <tbody>
              {data.reconciledGross.map((row) => (
                <tr key={row.currency}>
                  <td>{row.currency}</td>
                  <td>{row.transactions}</td>
                  <td>
                    {new Intl.NumberFormat("es-PE", {
                      style: "currency",
                      currency: row.currency,
                    }).format(row.amountMinor / 100)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p>No hay pagos conciliados registrados.</p>
        )}
        <a className="inline-link" href="/operacion/informe" download>
          Descargar informe agregado (JSON)
        </a>
      </section>
    </article>
  );
}
