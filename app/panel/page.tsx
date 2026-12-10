import Link from "next/link";
import { ArrowRight, Building2, UserRound, UsersRound } from "lucide-react";
import { PaymentPreview } from "@/components/payment-preview";
import { redirect } from "next/navigation";
import { InstitutionOverview, InstitutionSetup } from "./institution-overview";
import type { Dashboard } from "@/lib/learning";
import {
  adultServiceRequest,
  listAdultWorkspaces,
  workspaceRequest,
  type AdultWorkspace,
} from "@/lib/workspace-client";
import { supportLink } from "@/lib/support";
import { PanelForm } from "./forms";
import { CreateMemberForm } from "./create-member-form";
import { TeamList } from "./team-list";
import styles from "./panel.module.css";

export const metadata = {
  title: "Mi espacio lector",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";
type Role = "owner" | "guardian" | "teacher";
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
  usage: {
    label: string;
    assignments: Limit;
    materials: Limit;
    groups?: number | null;
    teachers?: number | null;
  } | null;
  workspace: AdultWorkspace;
  license: {
    active: boolean;
    source: "paid" | "pilot" | "starter" | "school-free" | null;
    suspended: boolean;
    capacity: number;
    used: number;
    endsAt: number | null;
  };
  orders: Order[];
  members: {
    subject: string;
    email: string;
    role: Role;
    firstSignInPending?: boolean;
  }[];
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
  ["member_created", "Cuenta del equipo creada"],
  ["member_added", "Persona añadida al espacio"],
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
}: {
  data: Summary;
  mailboxPending: boolean;
}) {
  const { workspace, members, invitations } = data;
  const school = workspace.kind === "school";
  return (
    <div id="equipo" className={styles.teamLayout}>
      <section className={styles.card} aria-labelledby="personas-con-acceso">
        <h2 id="personas-con-acceso">Personas con acceso</h2>
        <p className={styles.muted}>
          {count.format(members.length)}{" "}
          {members.length === 1 ? "persona" : "personas"}
        </p>
        <TeamList
          people={members.map((m) => ({
            id: m.subject,
            email: m.email,
            row: (
              <>
                <span className={styles.member}>
                  <UserRound size={19} aria-hidden="true" />
                  <span>
                    <b id={`member-${m.subject}`}>{m.email}</b>
                    <small>
                      {roles[m.role]}
                      {m.firstSignInPending ? " · Aún no ha entrado" : ""}
                    </small>
                  </span>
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
      </section>
      <section className={styles.card} aria-labelledby="crear-acceso">
        <h2 id="crear-acceso">
          {school ? "Dar acceso a un docente" : "Añadir acompañante"}
        </h2>
        {data.license.active && mailboxPending && (
          <p className={styles.mailboxNotice}>
            Confirma tu correo para crear cuentas del equipo.{" "}
            <Link href="/cuenta?destino=verificar">Verificar mi correo</Link>
          </p>
        )}
        {data.license.active && !mailboxPending && (
          <CreateMemberForm workspaceId={workspace.id} school={school} />
        )}
        {!data.license.active && (
          <p className={styles.notice}>
            Activa o renueva el plan del espacio para crear cuentas del equipo.
          </p>
        )}
      </section>
      {invitations && invitations.length > 0 && (
        <section
          className={`${styles.card} ${styles.teamArchive}`}
          aria-labelledby="invitaciones-anteriores"
        >
          <h2 id="invitaciones-anteriores">Invitaciones anteriores</h2>
          <p>
            Ya no se crean invitaciones con código. Puedes revocar las que
            siguen pendientes.
          </p>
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
        </section>
      )}
    </div>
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

function WorkspaceLicense({ data }: { data: Summary }) {
  const { workspace, license, usage } = data;
  const school = workspace.kind === "school";
  const owner = workspace.role === "owner";
  const canActivate = owner && !license.source && !license.suspended;
  const endedAt = !license.active && !license.suspended ? license.endsAt : null;
  const plan =
    !license.suspended &&
    (license.source === "pilot"
      ? "Licencia de piloto gratuita"
      : license.active && (usage?.label ?? "Licencia vigente"));
  const kind = school
    ? "Institución educativa"
    : workspace.personal
      ? "Personal"
      : "Familia";
  const Icon = school ? Building2 : UsersRound;
  const showActions = canActivate || license.active || license.endsAt !== null;
  return (
    <section
      id="licencias"
      className={styles.feature}
      aria-labelledby="nombre-del-espacio"
    >
      <div className={styles.featureCopy}>
        <p className={styles.workspaceKind}>
          <Icon size={17} aria-hidden="true" /> {kind} · {roles[workspace.role]}
        </p>
        <h2 id="nombre-del-espacio">{workspace.name}</h2>
        <div className={styles.licenseStatus}>
          {plan && <strong className={styles.planTag}>{plan}</strong>}
          <p>
            {license.active
              ? `${count.format(license.used)} de ${count.format(license.capacity)} plazas ocupadas`
              : license.suspended
                ? "Espacio suspendido. Contacta con el equipo del piloto."
                : endedAt !== null
                  ? "La vigencia terminó el " + date(endedAt)
                  : "Sin licencia vigente"}
            {license.active && license.endsAt !== null && (
              <>
                {" "}
                · Vigente hasta el{" "}
                <time dateTime={new Date(license.endsAt).toISOString()}>
                  {date(license.endsAt)}
                </time>
              </>
            )}
          </p>
        </div>
        {license.active && license.source === "school-free" && (
          <p className={styles.licenseDetail}>
            Conservas tus grupos, docentes y lecturas. Las nuevas altas tienen
            un límite de {usage?.groups ?? 1} grupo y {usage?.teachers ?? 1}{" "}
            docente.
          </p>
        )}
      </div>
      {showActions && (
        <div className={styles.licenseActions}>
          {canActivate && (
            <PanelForm
              operation="activate-starter"
              label={
                school
                  ? "Activar prueba institucional"
                  : "Activar plan gratuito"
              }
            >
              <WorkspaceField id={workspace.id} />
            </PanelForm>
          )}
          {(license.active || license.endsAt !== null) && (
            <Link
              className={styles.primary}
              href={"/aula?espacio=" + encodeURIComponent(workspace.id)}
            >
              {license.active
                ? "Abrir el aula de lectura"
                : "Consultar el avance guardado"}
              <ArrowRight size={17} aria-hidden="true" />
            </Link>
          )}
          {owner && license.active && license.source === "school-free" && (
            <Link className={styles.secondary} href="/colegios#estimate-title">
              Cotizar plan escolar
            </Link>
          )}
          {school && owner && endedAt !== null && (
            <a
              className={styles.secondary}
              href={supportLink(
                "Continuidad del colegio en LeeContigo",
                "Quisiera revisar la continuidad del acceso de este colegio.\n\nReferencia del espacio: " +
                  workspace.id,
              )}
            >
              Solicitar continuidad del acceso
            </a>
          )}
        </div>
      )}
    </section>
  );
}

type Section = "inicio" | "equipo" | "plan" | "actividad" | "espacios";
const sections: Section[] = [
  "inicio",
  "equipo",
  "plan",
  "actividad",
  "espacios",
];
const sectionTitles: Record<Section, string> = {
  inicio: "Inicio",
  equipo: "Equipo",
  plan: "Plan y uso",
  actividad: "Actividad del espacio",
  espacios: "Mis espacios",
};
function sectionIntro(section: Section, institutional: boolean) {
  if (section === "equipo")
    return "Crea las cuentas de las personas adultas que trabajan con los lectores de este espacio.";
  if (section === "plan")
    return "Consulta cuánto usaste esta semana, qué incluye tu plan y cómo ampliarlo.";
  if (section === "actividad")
    return "Consulta altas, cambios de acceso y movimientos de la licencia.";
  if (section === "espacios")
    return "Elige con qué espacio trabajar o crea uno nuevo para tu familia o tu colegio.";
  return institutional
    ? "Consulta las plazas, coordina al equipo docente y revisa la actividad de cada grupo."
    : "Gestiona las personas, las lecturas y las licencias de tu familia o colegio.";
}

/**
 * Tells the adult, before it blocks anything, that a quota is nearly or fully
 * used, and offers the next plan. Readers never see these messages.
 */
function LimitAlerts({
  data,
  stories,
  allowances,
}: {
  data: Summary;
  stories: Limit | null;
  allowances: PlanAllowances | null;
}) {
  const school = data.workspace.kind === "school";
  const items: { label: string; used: number; limit: number }[] = [];
  if (data.license.active && data.license.capacity > 0)
    items.push({
      label: school ? "Plazas de lector" : "Perfiles de lector",
      used: data.license.used,
      limit: data.license.capacity,
    });
  if (data.usage) {
    items.push({
      label: "Asignaciones de esta semana",
      ...data.usage.assignments,
    });
    items.push({ label: "Materiales guardados", ...data.usage.materials });
  }
  if (stories)
    items.push({ label: "Borradores con IA de esta semana", ...stories });
  if (allowances) {
    items.push({ label: "Voz natural de esta semana", ...allowances.voice });
    items.push({
      label: "Cuentos ilustrados de esta semana",
      ...allowances.illustrations,
    });
  }
  const tight = items.filter(
    (item) => item.limit > 0 && item.used / item.limit >= 0.8,
  );
  if (!tight.length) return null;
  const full = tight.some((item) => item.used >= item.limit);
  return (
    <section
      className={styles.limitAlert}
      data-full={full || undefined}
      aria-labelledby="limites-del-plan"
      data-testid="limit-alert"
    >
      <h2 id="limites-del-plan">
        {full ? "Llegaste al límite de tu plan" : "Te queda poco de tu plan"}
      </h2>
      <ul>
        {tight.map((item) => (
          <li key={item.label}>
            <strong>{item.label}:</strong> {count.format(item.used)} de{" "}
            {count.format(item.limit)}
            {item.used >= item.limit ? " · agotado" : ""}
          </li>
        ))}
      </ul>
      <p>
        Las lecturas ya asignadas siguen disponibles para tus lectores.{" "}
        {school
          ? "Amplía las plazas del colegio para dar de alta a más lectores."
          : "Un plan superior amplía estas cuotas; las semanales se renuevan el lunes."}
      </p>
      <div className={styles.limitActions}>
        <Link
          className={styles.primary}
          href={school ? "/colegios" : "/planes#funciones"}
        >
          {school ? "Ampliar plazas" : "Mejorar plan"}
        </Link>
        <a href={supportLink("Quiero ampliar mi plan de LeeContigo")}>
          Escribir al equipo
        </a>
      </div>
    </section>
  );
}

export default async function Panel({
  searchParams,
}: {
  searchParams: Promise<{
    espacio?: string;
    hecho?: string;
    curso?: string;
    seccion?: string;
  }>;
}) {
  const query = await searchParams;
  const section = sections.includes(query.seccion as Section)
    ? (query.seccion as Section)
    : "inicio";
  const response = await listAdultWorkspaces();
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
  const { workspaces } = response;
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
  const summaryView = section === "inicio";
  const usageView = summaryView || section === "plan";
  const [storyReply, report, account, allowanceReply] = await Promise.all([
    usageView ? workspaceRequest("story-usage") : null,
    summaryView && showSchoolProgress && data
      ? adultServiceRequest("learning", {
          operation: "dashboard",
          input: { workspaceId: data.workspace.id },
        })
      : null,
    section === "equipo" &&
    data?.workspace.role === "owner" &&
    data.license.active
      ? workspaceRequest("account-settings")
      : null,
    usageView ? workspaceRequest("plan-allowances") : null,
  ]);
  const stories: Limit | null = storyReply?.ok ? await storyReply.json() : null;
  const allowances: PlanAllowances | null = allowanceReply?.ok
    ? await allowanceReply.json().catch(() => null)
    : null;
  const dashboard: Dashboard | null = report?.ok ? await report.json() : null;
  const mailboxPending =
    account?.ok === true &&
    (await account.json().catch(() => null))?.mailboxVerified === 0;
  return (
    <article className={styles.page}>
      <header className={styles.header}>
        {data && !summaryView && section !== "espacios" && (
          <Link
            className={styles.workspaceBack}
            href={"/panel?espacio=" + encodeURIComponent(data.workspace.id)}
          >
            <Building2 size={16} aria-hidden="true" /> {data.workspace.name}
          </Link>
        )}
        <h1>
          {section !== "inicio"
            ? section === "plan" && data?.workspace.kind === "school"
              ? "Plan y plazas"
              : sectionTitles[section]
            : institutional
              ? "Administración del colegio"
              : "Mi espacio lector"}
        </h1>
        <p>{sectionIntro(section, institutional)}</p>
      </header>
      {query.hecho && feedback[query.hecho] && (
        <p className={styles.notice} role="status">
          {feedback[query.hecho]}
        </p>
      )}
      {section === "espacios" && workspaces.length > 0 && (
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
        <p className={styles.notice} role="alert">
          Ese espacio no está disponible para tu cuenta.
        </p>
      )}
      {selected && !data && (
        <p className={styles.notice} role="alert">
          No se pudo consultar este espacio. Actualiza la página para intentarlo
          de nuevo.
        </p>
      )}
      {data &&
        data.workspace.role !== "owner" &&
        (section === "equipo" || section === "actividad") && (
          <p className={styles.notice}>
            Esta sección está disponible para la persona titular del espacio.
            <Link href={`/panel?espacio=${data.workspace.id}`}>
              Volver al resumen
            </Link>
          </p>
        )}
      {data && summaryView && (
        <>
          <LimitAlerts data={data} stories={stories} allowances={allowances} />
          <WorkspaceLicense data={data} />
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
        </>
      )}
      {section === "equipo" && data?.workspace.role === "owner" && (
        <Membership
          key={data.workspace.id}
          data={data}
          mailboxPending={mailboxPending}
        />
      )}
      {section === "actividad" &&
        data?.workspace.role === "owner" &&
        data.activity && <RecentActivity events={data.activity} />}
      {section === "plan" && data && (
        <LimitAlerts data={data} stories={stories} allowances={allowances} />
      )}
      {section === "plan" && (stories || data?.usage) && (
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
              . Al agotarlas, la lectura sigue con la voz del dispositivo y las
              escenas dibujadas.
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
      {section === "plan" && data?.workspace.role === "owner" && (
        <div className={styles.grid}>
          <PaymentPreview
            key={data.workspace.id}
            kind={data.workspace.personal ? "personal" : data.workspace.kind}
          />
          <PreviousOrders orders={data.orders} />
        </div>
      )}
      {(section === "espacios" || workspaces.length === 0) && (
        <section className={styles.grid}>
          <div className={styles.card}>
            <h2>Crear un espacio</h2>
            <p>
              Elige quién acompañará al grupo. El plan gratuito admite un
              espacio familiar y una prueba institucional por cuenta.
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
        </section>
      )}
    </article>
  );
}
