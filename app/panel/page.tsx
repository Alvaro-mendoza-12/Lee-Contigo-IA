import Link from "next/link";
import { PaymentPreview } from "@/components/payment-preview";
import { redirect } from "next/navigation";
import { Activity, ChartBar, CreditCard, Gauge, Users } from "lucide-react";
import { InstitutionOverview, InstitutionSetup } from "./institution-overview";
import type { Dashboard } from "@/lib/learning";
import { adultServiceRequest, workspaceRequest } from "@/lib/workspace-client";
import { adultAuthConfig, callIdentity } from "@/lib/adult-auth";
import { supportLink } from "@/lib/support";
import { PanelForm } from "./forms";
import { TeamList } from "./team-list";
import styles from "./panel.module.css";

export const metadata = {
  title: "Mi espacio lector",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";
type Role = "owner" | "guardian" | "teacher";
type Workspace = {
  id: string;
  name: string;
  kind: "family" | "school";
  personal?: boolean;
  role: Role;
};
type Order = {
  id: string;
  planId: string;
  seats: number;
  amountMinor: number;
  currency: string;
  status: "pending" | "paid" | "cancelled";
  type?: string;
  createdAt: number;
  quoteUntil: number;
  startsAt: number | null;
  endsAt: number | null;
  receiptRef: string | null;
};
type Limit = { used: number; limit: number; resetAt?: number };
type PlanAllowances = {
  plan: string;
  resetAt: number;
  voice: Limit;
  illustrations: Limit;
  historyWeeks: number;
  printableSummary: boolean;
};
type Summary = {
  usage: { label: string; assignments: Limit; materials: Limit } | null;
  workspace: Workspace;
  license: {
    active: boolean;
    source: "paid" | "pilot" | "starter" | null;
    suspended: boolean;
    capacity: number;
    used: number;
    endsAt: number | null;
  };
  orders: Order[];
  members: { subject: string; email: string; role: Role }[];
  invitations?: {
    email: string;
    role: Exclude<Role, "owner">;
    expiresAt: number;
  }[];
  activity?: { id: number; action: string; createdAt: number }[];
};
const roles = { owner: "Titular", teacher: "Docente", guardian: "Acompañante" };
const activityLabels = new Map([
  ["workspace_created", "Espacio creado"],
  ["invite_created", "Invitación preparada"],
  ["invite_revoked", "Invitación revocada"],
  ["member_joined", "Acceso aceptado"],
  ["member_removed", "Acceso retirado"],
  ["pilot_granted", "Licencia de piloto concedida"],
  ["pilot_revoked", "Licencia de piloto retirada"],
  ["suspended", "Espacio suspendido"],
  ["resumed", "Espacio reactivado"],
  ["owner_transferred", "Titularidad transferida"],
]);
const feedback: Record<string, string> = {
  "activate-starter": "El espacio ya tiene acceso gratuito.",
  create: "Tu espacio está creado.",
  accept: "Ya formas parte de este espacio.",
  "remove-member": "Acceso retirado.",
  "revoke-invite": "Invitación revocada.",
};
const money = (minor: number) =>
  new Intl.NumberFormat("es-PE", { style: "currency", currency: "PEN" }).format(
    minor / 100,
  );
const date = (value: number) =>
  new Intl.DateTimeFormat("es-PE", {
    dateStyle: "medium",
    timeZone: "America/Lima",
  }).format(value);
const count = new Intl.NumberFormat("es-PE");
function Allowance({ name, value }: { name: string; value: Limit }) {
  return (
    <div>
      <dt>{name}</dt>
      <dd>
        {count.format(value.used)} de {count.format(value.limit)} usados
      </dd>
      <dd>
        <meter
          aria-label={name}
          min={0}
          max={value.limit}
          value={Math.min(value.used, value.limit)}
        />
      </dd>
      {value.used >= value.limit && <dd>Límite alcanzado</dd>}
      {value.resetAt && (
        <dd>Se renueva el {date(value.resetAt)} a las 00:00 (Lima).</dd>
      )}
    </div>
  );
}

function WorkspaceField({ id }: { id: string }) {
  return <input type="hidden" name="workspaceId" value={id} />;
}

function Membership({
  data,
  mailboxPending,
  sendsInvitations,
}: {
  data: Summary;
  mailboxPending: boolean;
  sendsInvitations: boolean;
}) {
  const { workspace, members, invitations } = data;
  const school = workspace.kind === "school";
  return (
    <section id="equipo" className={styles.card}>
      <h2>{school ? "Equipo docente" : "Personas que acompañan"}</h2>
      <p>
        Invita a una persona adulta por su correo. Podrá trabajar con los
        perfiles y materiales de este espacio.
      </p>
      {data.license.active && mailboxPending && (
        <p className={styles.mailboxNotice}>
          Confirma tu correo para enviar invitaciones.{" "}
          <Link href="/cuenta">Verificar mi correo</Link>
        </p>
      )}
      {data.license.active && !mailboxPending && (
        <PanelForm
          operation="invite"
          label={
            sendsInvitations
              ? "Enviar invitación por correo"
              : "Preparar invitación"
          }
        >
          <WorkspaceField id={workspace.id} />
          <input
            type="hidden"
            name="role"
            value={school ? "teacher" : "guardian"}
          />
          <label>
            Correo de la persona adulta
            <input
              type="email"
              name="email"
              maxLength={254}
              autoComplete="off"
              required
            />
          </label>
        </PanelForm>
      )}
      <h3 className={styles.subheading}>Personas con acceso</h3>
      <TeamList
        people={members.map((m) => ({
          id: m.subject,
          email: m.email,
          row: (
            <>
              <span>
                <b id={`member-${m.subject}`}>{m.email}</b>
                <small>{roles[m.role]}</small>
              </span>
              {m.role !== "owner" && (
                <details>
                  <summary aria-describedby={`member-${m.subject}`}>
                    Retirar acceso
                  </summary>
                  <PanelForm
                    operation="remove-member"
                    label="Confirmar retirada"
                    descriptionId={`member-${m.subject}`}
                    subtle
                  >
                    <WorkspaceField id={workspace.id} />
                    <input type="hidden" name="subject" value={m.subject} />
                  </PanelForm>
                </details>
              )}
            </>
          ),
        }))}
      />
      <h3 className={styles.subheading}>Invitaciones pendientes</h3>
      {invitations ? (
        invitations.length ? (
          <ul className={styles.rows}>
            {invitations.map(({ email, role, expiresAt }, index) => (
              <li key={email}>
                <span>
                  <b id={`invite-email-${index}`}>{email}</b>
                  <small>
                    {roles[role]} · Vence el {date(expiresAt)}
                  </small>
                </span>
                <details>
                  <summary aria-describedby={`invite-email-${index}`}>
                    Revocar invitación
                  </summary>
                  <PanelForm
                    operation="revoke-invite"
                    label="Confirmar revocación"
                    descriptionId={`invite-email-${index}`}
                    subtle
                  >
                    <WorkspaceField id={workspace.id} />
                    <input type="hidden" name="email" value={email} />
                  </PanelForm>
                </details>
              </li>
            ))}
          </ul>
        ) : (
          <p>El equipo está al día. No hay invitaciones pendientes.</p>
        )
      ) : (
        <details>
          <summary>Revocar una invitación pendiente</summary>
          <PanelForm
            operation="revoke-invite"
            label="Revocar invitación"
            subtle
          >
            <WorkspaceField id={workspace.id} />
            <label>
              Correo invitado
              <input type="email" name="email" maxLength={254} required />
            </label>
          </PanelForm>
        </details>
      )}
    </section>
  );
}

function RecentActivity({
  events,
}: {
  events: NonNullable<Summary["activity"]>;
}) {
  const entries = events.filter(({ action }) => activityLabels.has(action));
  return (
    <section id="actividad" className={styles.card}>
      <h2>Actividad reciente del espacio</h2>
      {entries.length ? (
        <ul className={styles.rows}>
          {entries.map(({ id, action, createdAt }) => (
            <li key={id}>
              <b>{activityLabels.get(action)}</b>
              <time dateTime={new Date(createdAt).toISOString()}>
                {date(createdAt)}
              </time>
            </li>
          ))}
        </ul>
      ) : (
        <p>La actividad del equipo aparecerá aquí.</p>
      )}
    </section>
  );
}

function PreviousOrders({ orders }: { orders: Order[] }) {
  if (!orders.length) return null;
  return (
    <section className={styles.card}>
      <h2>Historial del espacio</h2>
      <ul className={styles.rows}>
        {orders.map((o) => (
          <li key={o.id}>
            <span>
              <b>
                {money(o.amountMinor)} ·{" "}
                {o.status === "paid"
                  ? "Conciliado"
                  : o.status === "cancelled"
                    ? "Cancelado"
                    : "Pedido histórico pendiente"}
              </b>
              <small>
                {date(o.createdAt)} · {o.seats} plazas · {o.id}
              </small>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default async function Panel({
  searchParams,
}: {
  searchParams: Promise<{ espacio?: string; hecho?: string; curso?: string }>;
}) {
  const query = await searchParams;
  const response = await workspaceRequest("list");
  if (response.status === 401) redirect("/cuenta");
  if (!response.ok)
    return (
      <article className={styles.page}>
        <h1>Mi espacio lector</h1>
        <p>
          El servicio de espacios está temporalmente fuera de línea. Puedes
          continuar en la biblioteca.
        </p>
        <Link href="/biblioteca">Abrir la biblioteca</Link>
      </article>
    );
  const { workspaces } = (await response.json()) as {
    workspaces: Workspace[];
  };
  const selected = query.espacio
    ? workspaces.find((w) => w.id === query.espacio)
    : workspaces[0];
  let data: Summary | null = null;
  if (selected) {
    const details = await workspaceRequest("summary", {
      workspaceId: selected.id,
    });
    if (details.status === 401) redirect("/cuenta");
    if (details.ok) data = (await details.json()) as Summary;
  }
  const institutional =
    data?.workspace.kind === "school" && data.workspace.role === "owner";
  const showSchoolProgress = Boolean(
    institutional &&
    data &&
    (data.license.active || data.license.endsAt !== null),
  );
  const termEnded =
    data && !data.license.active && !data.license.suspended
      ? data.license.endsAt
      : null;
  const deliveryConfig =
    data?.workspace.role === "owner" && data.license.active
      ? adultAuthConfig()
      : null;
  const [storyReply, report, account, delivery, allowanceReply] = await Promise.all([
    workspaceRequest("story-usage"),
    institutional && data && (data.license.active || data.license.endsAt)
      ? adultServiceRequest("learning", {
          operation: "dashboard",
          input: { workspaceId: data.workspace.id },
        })
      : null,
    workspaceRequest("account-settings"),
    deliveryConfig
      ? callIdentity(deliveryConfig, "enroll", { operation: "delivery-mode" })
      : null,
    workspaceRequest("plan-allowances"),
  ]);
  const stories: Limit | null = storyReply.ok ? await storyReply.json() : null;
  const allowances: PlanAllowances | null = allowanceReply.ok
    ? await allowanceReply.json().catch(() => null)
    : null;
  const dashboard: Dashboard | null = report?.ok ? await report.json() : null;
  const mailboxPending =
    account.ok &&
    (await account.json().catch(() => null))?.mailboxVerified === 0;
  const sendsInvitations =
    delivery?.ok === true &&
    (await delivery.json().catch(() => null))?.automatic === true;
  return (
    <article className={styles.page}>
      <Link className={styles.back} href="/cuenta">
        ← Mi cuenta
      </Link>
      <header className={styles.header}>
        <h1>
          {institutional ? "Administración del colegio" : "Mi espacio lector"}
        </h1>
        <p>
          {institutional
            ? "Consulta las plazas, coordina al equipo docente y revisa la actividad de cada grupo."
            : "Gestiona las personas, las lecturas y las licencias de tu familia o colegio."}
        </p>
      </header>
      {query.hecho && feedback[query.hecho] && (
        <p className={styles.notice} role="status">
          {feedback[query.hecho]}
        </p>
      )}
      {workspaces.length > (institutional ? 1 : 0) && (
        <nav className={styles.spaces} aria-label="Elegir espacio">
          {workspaces.map((w) => (
            <Link
              href={"/panel?espacio=" + w.id}
              aria-current={w.id === selected?.id ? "page" : undefined}
              key={w.id}
            >
              {w.name}
            </Link>
          ))}
        </nav>
      )}
      {query.espacio && !selected && (
        <p role="alert">Ese espacio no está disponible para tu cuenta.</p>
      )}
      {selected && !data && (
        <p role="alert">
          No se pudo consultar este espacio. Actualiza la página para intentarlo
          de nuevo.
        </p>
      )}
      {data && (
        <>
          <nav
            className={styles.shortcuts}
            aria-label="Secciones de mi espacio"
          >
            <a href="#licencias">
              <CreditCard aria-hidden="true" /> Plan y plazas
            </a>
            {showSchoolProgress && (
              <a href="#institution-overview">
                <ChartBar aria-hidden="true" /> Seguimiento
              </a>
            )}
            {data.workspace.role === "owner" && (
              <a href="#equipo">
                <Users aria-hidden="true" /> Equipo
              </a>
            )}
            {data.workspace.role === "owner" && data.activity && (
              <a href="#actividad">
                <Activity aria-hidden="true" /> Actividad
              </a>
            )}
            {(stories || data.usage) && (
              <a href="#uso">
                <Gauge aria-hidden="true" /> Uso del plan
              </a>
            )}
          </nav>
          <section id="licencias" className={styles.feature}>
            <div>
              <span>
                {roles[data.workspace.role]} ·{" "}
                {data.workspace.kind === "school"
                  ? "Institución educativa"
                  : data.workspace.personal
                    ? "Personal"
                    : "Familia"}
              </span>
              <h2>{data.workspace.name}</h2>
              {data.license.source === "starter" && (
                <strong>
                  {data.usage?.label ??
                    (data.license.suspended
                      ? "Espacio suspendido"
                      : "Prueba institucional finalizada")}
                </strong>
              )}
              {data.license.source === "pilot" && (
                <strong>Licencia de piloto gratuita</strong>
              )}
              {!data.license.source &&
                !data.license.suspended &&
                data.workspace.role === "owner" && (
                  <PanelForm
                    operation="activate-starter"
                    label={
                      institutional
                        ? "Activar prueba institucional"
                        : "Activar plan gratuito"
                    }
                  >
                    <WorkspaceField id={data.workspace.id} />
                  </PanelForm>
                )}
              <p>
                {data.license.active
                  ? `${data.license.used} de ${data.license.capacity} plazas ocupadas`
                  : data.license.suspended
                    ? "Espacio suspendido. Contacta con el equipo del piloto."
                    : termEnded !== null
                      ? "La vigencia terminó el " + date(termEnded)
                      : "Sin licencia vigente"}
                {data.license.active && data.license.endsAt
                  ? " · Vigente hasta el " + date(data.license.endsAt)
                  : ""}
              </p>
            </div>
            {(data.license.active || data.license.endsAt !== null) && (
              <div className={styles.licenseActions}>
                <Link
                  className={styles.primary}
                  href={"/aula?espacio=" + data.workspace.id}
                >
                  {data.license.active
                    ? "Abrir el aula de lectura"
                    : "Consultar el avance guardado"}
                </Link>
                {institutional && termEnded !== null && (
                  <a
                    className={styles.secondary}
                    href={supportLink(
                      "Continuidad del colegio en LeeContigo",
                      "Quisiera revisar la continuidad del acceso de este colegio.\n\nReferencia del espacio: " +
                        data.workspace.id,
                    )}
                  >
                    Solicitar continuidad del acceso
                  </a>
                )}
              </div>
            )}
          </section>
          {institutional && data.license.active && dashboard?.active && (
            <InstitutionSetup
              data={dashboard}
              space={data.workspace.id}
              hasSeats={data.license.used < data.license.capacity}
            />
          )}
          {showSchoolProgress && (
            <InstitutionOverview
              course={typeof query.curso === "string" ? query.curso : ""}
              data={dashboard}
              space={data.workspace.id}
              teachers={data.members.filter((m) => m.role === "teacher").length}
              used={data.license.used}
              capacity={data.license.capacity}
            />
          )}
          {data.workspace.role === "owner" && (
            <div className={styles.grid}>
              <Membership
                key={"miembros-" + data.workspace.id}
                data={data}
                mailboxPending={mailboxPending}
                sendsInvitations={sendsInvitations}
              />
              <div className={styles.sideCards}>
                {data.activity && <RecentActivity events={data.activity} />}
                <PaymentPreview
                  key={data.workspace.id}
                  kind={
                    data.workspace.personal ? "personal" : data.workspace.kind
                  }
                />
                <PreviousOrders orders={data.orders} />
              </div>
            </div>
          )}
        </>
      )}
      {(stories || data?.usage) && (
        <section className={styles.card} id="uso">
          <h2>Uso del plan</h2>
          <dl className={styles.indicators}>
            {data?.usage && (
              <>
                <Allowance
                  name="Asignaciones del espacio esta semana"
                  value={data.usage.assignments}
                />
                <Allowance
                  name="Materiales propios guardados"
                  value={data.usage.materials}
                />
              </>
            )}
            {stories && (
              <Allowance
                name="Borradores con IA de mi cuenta esta semana"
                value={stories}
              />
            )}
            {allowances && (
              <>
                <Allowance
                  name="Voz natural de mi cuenta esta semana (caracteres)"
                  value={allowances.voice}
                />
                <Allowance
                  name="Cuentos ilustrados con IA esta semana"
                  value={allowances.illustrations}
                />
              </>
            )}
          </dl>
          {allowances && (
            <p data-testid="plan-features">
              Tu cuenta usa el plan {allowances.plan}: historial de{" "}
              {allowances.historyWeeks} semanas
              {allowances.printableSummary
                ? " y resumen semanal para imprimir."
                : ". El resumen imprimible se incluye desde el plan Individual."}{" "}
              Las cuotas se renuevan el{" "}
              {new Intl.DateTimeFormat("es-PE", {
                weekday: "long",
                day: "numeric",
                month: "long",
                timeZone: "America/Lima",
              }).format(allowances.resetAt)}
              . Al agotarlas, la lectura sigue con la voz del dispositivo y
              las escenas dibujadas.
            </p>
          )}
          <p>
            Las lecturas asignadas siguen disponibles cuando alcanzas una cuota.
            Puedes reutilizar materiales propios o elegir una actividad
            editorial desde la ruta individual.
          </p>
          <Link href="/planes">Comparar planes y ver ampliaciones</Link>
        </section>
      )}
      <section className={styles.grid}>
        <div className={styles.card}>
          <h2>Crear un espacio</h2>
          <p>
            Elige quién acompañará al grupo. El plan gratuito admite un espacio
            familiar y una prueba institucional por cuenta.
          </p>
          <PanelForm operation="create" label="Crear espacio">
            <label>
              Nombre del espacio
              <input
                name="name"
                maxLength={60}
                required
                placeholder="Por ejemplo, Club del bosque"
              />
            </label>
            <label>
              Tipo de espacio
              <select name="kind">
                <option value="family">Familia</option>
                <option value="school">Colegio o academia</option>
              </select>
            </label>
          </PanelForm>
        </div>
        <div className={styles.card} id="unirme-a-espacio">
          <h2>Unirme con un código</h2>
          <p>
            Usa el correo al que enviaron la invitación. El titular del espacio
            puede revocar el acceso.
          </p>
          {mailboxPending ? (
            <p className={styles.mailboxNotice}>
              Primero confirma el correo de tu cuenta.{" "}
              <Link href="/cuenta?destino=verificar">
                Verificar correo para unirme
              </Link>
            </p>
          ) : (
            <PanelForm operation="accept" label="Aceptar invitación">
              <label>
                Código de espacio
                <input
                  name="code"
                  maxLength={100}
                  autoComplete="off"
                  required
                />
              </label>
            </PanelForm>
          )}
        </div>
      </section>
    </article>
  );
}
