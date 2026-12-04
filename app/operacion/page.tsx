import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import {
  Activity,
  Building2,
  Download,
  Gauge,
  History,
  UsersRound,
} from "lucide-react";
import { workspaceRequest } from "@/lib/workspace-client";
import styles from "./operacion.module.css";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Superadministración",
  robots: { index: false, follow: false },
};

const checkLabels = {
  cuentas: "Servicio de cuentas",
  sesionPrivada: "Acceso de adultos",
  accesoEstudiante: "Entrada de estudiantes",
  puenteProtegido: "Protección del puente",
  respaldo24h: "Respaldo de las últimas 24 h",
  espacioDisco: "Espacio de disco",
};

type Services = {
  mail: {
    transport: "smtp" | "sendmail" | "other" | "none";
    accountNotices: boolean;
  };
  monitor: {
    state: "ok" | "attention" | "stale" | "unavailable";
    checkedAt: number | null;
    checks: Partial<Record<keyof typeof checkLabels, boolean>>;
  };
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
  services?: Services;
};

const number = new Intl.NumberFormat("es-PE");
const timestamp = new Intl.DateTimeFormat("es-PE", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "America/Lima",
});
const mailLabels = {
  smtp: "SMTP configurado",
  sendmail: "Sendmail configurado",
  other: "Transporte de correo configurado",
  none: "Correo automático desactivado",
};
const monitorLabels = {
  ok: "Comprobaciones al día",
  attention: "Requiere revisión",
  stale: "Comprobación desactualizada",
  unavailable: "Sin lectura disponible",
};

function Time({ value }: { value: number }) {
  return (
    <time dateTime={new Date(value).toISOString()}>
      {timestamp.format(value)} (Lima)
    </time>
  );
}

function ServiceStatus({
  services,
  incidentsOnly,
}: {
  services?: Services;
  incidentsOnly: boolean;
}) {
  const transport = services?.mail.transport;
  const monitor = services?.monitor;
  const checks = (
    Object.keys(checkLabels) as (keyof typeof checkLabels)[]
  ).flatMap((key) => {
    const status = monitor?.checks[key];
    return typeof status === "boolean"
      ? [{ label: checkLabels[key], status }]
      : [];
  });
  const visibleCheckRows = incidentsOnly
    ? checks.filter((check) => !check.status)
    : checks;
  return (
    <section
      className={styles.section}
      id="servicios"
      aria-labelledby="ops-servicios"
    >
      <h2 id="ops-servicios">
        <Activity aria-hidden="true" /> Estado de servicios
      </h2>
      <dl className={styles.services}>
        <div>
          <dt>Cuentas</dt>
          <dd>
            <strong data-tone="ok">Consulta completada</strong>
          </dd>
        </div>
        <div>
          <dt>Correo transaccional</dt>
          <dd>
            <strong>
              {transport ? mailLabels[transport] : "Sin datos de configuración"}
            </strong>
          </dd>
          {services && transport !== "none" && (
            <dd>
              Verificación de correo y recuperación automática{" "}
              {services.mail.accountNotices ? "habilitadas" : "desactivadas"}.
              La entrega de mensajes se comprueba por separado.
            </dd>
          )}
          {transport === "none" && (
            <dd>La verificación y la recuperación se gestionan con soporte.</dd>
          )}
        </div>
        <div>
          <dt>Monitoreo del servidor</dt>
          <dd>
            <strong data-tone={monitor?.state}>
              {monitorLabels[monitor?.state ?? "unavailable"]}
            </strong>
          </dd>
          {monitor?.checkedAt != null && (
            <dd>
              Última lectura · <Time value={monitor.checkedAt} />
            </dd>
          )}
          {(!monitor || monitor.state === "unavailable") && (
            <dd>
              Consulta la sonda privada del servidor para comprobar el estado.
            </dd>
          )}
          {monitor?.state === "stale" && (
            <dd>La sonda lleva más de 15 minutos sin actualizarse.</dd>
          )}
        </div>
      </dl>
      {checks.length > 0 && (
        <>
          <nav className={styles.filter} aria-label="Filtrar comprobaciones">
            <Link
              href="/operacion#servicios"
              aria-current={!incidentsOnly ? "true" : undefined}
            >
              Todas las comprobaciones
            </Link>
            <Link
              href="/operacion?revision=incidencias#servicios"
              aria-current={incidentsOnly ? "true" : undefined}
            >
              Solo incidencias
            </Link>
          </nav>
          {visibleCheckRows.length ? (
            <ul className={styles.checks}>
              {visibleCheckRows.map(({ label, status }) => (
                <li key={label}>
                  <span>{label}</span>
                  <strong data-tone={status ? "ok" : "attention"}>
                    {status ? "Correcto" : "Revisar"}
                  </strong>
                </li>
              ))}
            </ul>
          ) : (
            <p>La última lectura no detectó incidencias.</p>
          )}
        </>
      )}
    </section>
  );
}

export default async function Operations({
  searchParams,
}: {
  searchParams: Promise<{ revision?: string | string[] }>;
}) {
  const response = await workspaceRequest("operator-overview");
  if (response.status === 401) redirect("/cuenta");
  if (response.status === 403) notFound();
  if (!response.ok)
    return (
      <article className={styles.page}>
        <section className={styles.section}>
          <h1>Operaciones de LeeContigo</h1>
          <p role="alert">No se pudo consultar el servicio de cuentas.</p>
          <Link href="/operacion" className={styles.action}>
            Reintentar
          </Link>
        </section>
      </article>
    );
  const data: Overview = await response.json();
  const { revision } = await searchParams;
  const metrics = [
    {
      Icon: Building2,
      label: "Colegios registrados",
      value: data.workspaces.school,
    },
    {
      Icon: UsersRound,
      label: "Espacios personales y familiares",
      value: data.workspaces.family,
    },
    {
      Icon: Gauge,
      label: "Licencias comerciales o de piloto vigentes",
      value: data.activeLicenses,
    },
    {
      Icon: History,
      label: "Pilotos vigentes",
      value: data.activePilotLicenses,
    },
  ];
  const percentage =
    data.licensedSeats > 0
      ? Math.round((data.assignedSeats * 100) / data.licensedSeats)
      : null;

  return (
    <article className={styles.page}>
      <header className={styles.hero}>
        <div>
          <p className={styles.scope}>Superadministración</p>
          <h1>Operaciones de LeeContigo</h1>
          <p>
            Consulta del <Time value={data.asOf} />
          </p>
        </div>
        <div className={styles.heroActions}>
          <a className={styles.action} href="/operacion/informe" download>
            <Download size={18} aria-hidden="true" /> Descargar informe agregado
            (JSON)
          </a>
          <Link href="/cuenta" className={styles.heroLink}>
            Perfil y sesiones
          </Link>
        </div>
      </header>
      <nav aria-label="Secciones de operaciones" className={styles.sections}>
        <Link href="#licencias">Licencias</Link>
        <Link href="#servicios">Servicios</Link>
        <Link href="#historial">Historial</Link>
        <Link href="/acceso">Mis espacios</Link>
      </nav>
      <dl className={styles.metrics}>
        {metrics.map(({ Icon, label, value }) => (
          <div key={label}>
            <Icon aria-hidden="true" />
            <dt>{label}</dt>
            <dd>{number.format(value)}</dd>
          </div>
        ))}
      </dl>
      <section
        className={styles.section}
        id="licencias"
        aria-labelledby="ops-licencias"
      >
        <h2 id="ops-licencias">
          <Gauge aria-hidden="true" /> Ocupación de licencias
        </h2>
        {percentage === null ? (
          <p>
            Todavía no hay plazas vigentes en licencias comerciales o de piloto.
          </p>
        ) : (
          <>
            <label htmlFor="uso">
              <strong>{number.format(data.assignedSeats)}</strong> de{" "}
              {number.format(data.licensedSeats)} plazas asignadas
            </label>
            <progress id="uso" max={100} value={Math.min(100, percentage)} />
            <p>
              {number.format(percentage)} % de ocupación en licencias
              comerciales y de piloto.
            </p>
          </>
        )}
      </section>
      <ServiceStatus
        services={data.services}
        incidentsOnly={revision === "incidencias"}
      />
      <section
        className={styles.section}
        id="historial"
        aria-labelledby="ops-historial"
      >
        <h2 id="ops-historial">
          <History aria-hidden="true" /> Historial contable
        </h2>
        <p>
          <strong>Cobros en línea en modo demostración.</strong>
        </p>
        <p>
          <strong>{number.format(data.pendingOrders)}</strong> cotizaciones
          históricas pendientes con vigencia.
        </p>
        {data.reconciledGross.length ? (
          <table>
            <caption>Pagos históricos conciliados por moneda</caption>
            <thead>
              <tr>
                <th scope="col">Moneda</th>
                <th scope="col">Operaciones</th>
                <th scope="col">Importe</th>
              </tr>
            </thead>
            <tbody>
              {data.reconciledGross.map((row) => (
                <tr key={row.currency}>
                  <th scope="row">{row.currency}</th>
                  <td>{number.format(row.transactions)}</td>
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
      </section>
    </article>
  );
}
