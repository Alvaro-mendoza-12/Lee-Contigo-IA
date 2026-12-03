import Link from "next/link";
import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { workspaceRequest } from "@/lib/workspace-client";
import { PanelForm } from "./forms";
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
  role: Role;
};
type Offer = {
  id: string;
  label: string;
  kind: string;
  unitSeats: number;
  unitPriceMinor: number;
  currency: string;
  period: string;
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
type Summary = {
  workspace: Workspace;
  license: {
    active: boolean;
    suspended: boolean;
    capacity: number;
    used: number;
    endsAt: number | null;
  };
  orders: Order[];
  members: { subject: string; email: string; role: Role }[];
};
const roles = { owner: "Titular", teacher: "Docente", guardian: "Acompañante" };
const feedback: Record<string, string> = {
  create: "Tu espacio está creado.",
  order: "Pedido registrado. Consulta su referencia y el importe.",
  accept: "Ya formas parte de este espacio.",
  "cancel-order": "Pedido cancelado.",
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
function WorkspaceField({ id }: { id: string }) {
  return <input type="hidden" name="workspaceId" value={id} />;
}

function Membership({ data }: { data: Summary }) {
  const { workspace, members } = data;
  const school = workspace.kind === "school";
  return (
    <section className={styles.card}>
      <h2>{school ? "Equipo docente" : "Personas que acompañan"}</h2>
      <p>
        Invita a una persona adulta por su correo. Podrá trabajar con los
        perfiles y materiales de este espacio.
      </p>
      {data.license.active && (
        <PanelForm operation="invite" label="Preparar invitación">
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
      <ul className={styles.rows}>
        {members.map((m) => (
          <li key={m.subject}>
            <span>
              <b>{m.email}</b>
              <small>{roles[m.role]}</small>
            </span>
            {m.role !== "owner" && (
              <details>
                <summary>Retirar acceso</summary>
                <PanelForm
                  operation="remove-member"
                  label="Confirmar retirada"
                  subtle
                >
                  <WorkspaceField id={workspace.id} />
                  <input type="hidden" name="subject" value={m.subject} />
                </PanelForm>
              </details>
            )}
          </li>
        ))}
      </ul>
      <details>
        <summary>Revocar una invitación pendiente</summary>
        <PanelForm operation="revoke-invite" label="Revocar invitación" subtle>
          <WorkspaceField id={workspace.id} />
          <label>
            Correo invitado
            <input type="email" name="email" required />
          </label>
        </PanelForm>
      </details>
    </section>
  );
}

function Billing({ data, offers }: { data: Summary; offers: Offer[] }) {
  const { workspace, orders } = data;
  const pending = orders.some((o) => o.status === "pending");
  return (
    <section className={styles.card}>
      <h2>Pedidos y renovación</h2>
      <p>
        La contratación del piloto es asistida. Elige tu periodo y revisa el
        pedido antes de transferir. Cada renovación requiere un nuevo pago.
      </p>
      {!pending && !data.license.suspended && (
        <PanelForm operation="order" label="Registrar pedido">
          <WorkspaceField id={workspace.id} />
          <input type="hidden" name="requestId" value={randomUUID()} />
          <label>
            Modalidad
            <select name="planId">
              {offers
                .filter((o) => o.kind === workspace.kind)
                .map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.label} · {money(o.unitPriceMinor)} · {o.unitSeats} plazas
                  </option>
                ))}
            </select>
          </label>
          {workspace.kind === "school" ? (
            <label>
              Bloques de 25 plazas deseados en total
              <input
                type="number"
                name="quantity"
                min={1}
                max={100}
                defaultValue={Math.max(
                  1,
                  Math.ceil(data.license.capacity / 25),
                )}
                required
              />
            </label>
          ) : (
            <input type="hidden" name="quantity" value="1" />
          )}
        </PanelForm>
      )}
      {orders.length > 0 && (
        <ul className={styles.rows}>
          {orders.map((order) => (
            <li key={order.id}>
              <div>
                <b>
                  {money(order.amountMinor)} ·{" "}
                  {order.status === "paid"
                    ? "Pago conciliado"
                    : order.status === "cancelled"
                      ? "Cancelado"
                      : "Pendiente de pago"}
                </b>
                <small>
                  {date(order.createdAt)} ·{" "}
                  {order.type === "expansion"
                    ? "Ampliación"
                    : "Periodo contratado"}{" "}
                  · {order.seats} plazas
                </small>
                <small>
                  Pedido <code>{order.id}</code>
                </small>
                {order.startsAt && order.endsAt && (
                  <small>
                    Periodo del {date(order.startsAt)} al {date(order.endsAt)}
                  </small>
                )}
                {order.receiptRef && (
                  <small>Referencia de conciliación {order.receiptRef}</small>
                )}
                {order.status === "pending" && (
                  <>
                    <small>
                      Propuesta válida hasta{" "}
                      {new Intl.DateTimeFormat("es-PE", {
                        dateStyle: "medium",
                        timeStyle: "short",
                        timeZone: "America/Lima",
                      }).format(order.quoteUntil)}{" "}
                      (hora de Lima)
                    </small>
                    <p>
                      Comparte la referencia del pedido con el equipo adulto que
                      te invitó. Confirma con él los datos de pago y solicita el
                      comprobante. Podrás usar las plazas cuando el equipo
                      concilie el ingreso.
                    </p>
                    <PanelForm
                      operation="cancel-order"
                      label="Cancelar este pedido"
                      subtle
                    >
                      <WorkspaceField id={workspace.id} />
                      <input type="hidden" name="orderId" value={order.id} />
                    </PanelForm>
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default async function Panel({
  searchParams,
}: {
  searchParams: Promise<{ espacio?: string; hecho?: string }>;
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
  const { workspaces, offers } = (await response.json()) as {
    workspaces: Workspace[];
    offers: Offer[];
  };
  const selected =
    workspaces.find((w) => w.id === query.espacio) ?? workspaces[0];
  let data: Summary | null = null;
  if (selected) {
    const details = await workspaceRequest("summary", {
      workspaceId: selected.id,
    });
    if (details.status === 401) redirect("/cuenta");
    if (details.ok) data = (await details.json()) as Summary;
  }
  return (
    <article className={styles.page}>
      <Link className={styles.back} href="/cuenta">
        ← Mi cuenta
      </Link>
      <header className={styles.header}>
        <h1>Mi espacio lector</h1>
        <p>
          Gestiona las personas, las lecturas y las licencias de tu familia o
          colegio.
        </p>
      </header>
      {query.hecho && feedback[query.hecho] && (
        <p className={styles.notice} role="status">
          {feedback[query.hecho]}
        </p>
      )}
      {workspaces.length > 0 && (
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
      {selected && !data && (
        <p role="alert">
          No se pudo consultar este espacio. Actualiza la página para intentarlo
          de nuevo.
        </p>
      )}
      {data && (
        <>
          <section className={styles.feature}>
            <div>
              <span>
                {roles[data.workspace.role]} ·{" "}
                {data.workspace.kind === "family" ? "Familia" : "Colegio"}
              </span>
              <h2>{data.workspace.name}</h2>
              <p>
                {data.license.active
                  ? `${data.license.used} de ${data.license.capacity} plazas ocupadas`
                  : data.license.suspended
                    ? "Espacio suspendido. Contacta con el equipo del piloto."
                    : "Sin licencia vigente"}
                {data.license.active && data.license.endsAt
                  ? " · Vigente hasta el " + date(data.license.endsAt)
                  : ""}
              </p>
            </div>
            {(data.license.active || data.license.endsAt) && (
              <Link
                className={styles.primary}
                href={"/aula?espacio=" + data.workspace.id}
              >
                {data.license.active
                  ? "Abrir el aula de lectura"
                  : "Consultar el avance guardado"}
              </Link>
            )}
          </section>
          {data.workspace.role === "owner" && (
            <div className={styles.grid}>
              <Billing key={"pedido-"+data.workspace.id} data={data} offers={offers} />
              <Membership key={"miembros-"+data.workspace.id} data={data} />
            </div>
          )}
        </>
      )}
      <section className={styles.grid}>
        <div className={styles.card}>
          <h2>Crear un espacio</h2>
          <p>
            Elige quién acompañará al grupo. Podrás revisar el precio antes de
            pedir una licencia.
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
        <div className={styles.card}>
          <h2>Unirme con un código</h2>
          <p>
            Usa el correo al que enviaron la invitación. El titular del espacio
            puede revocar el acceso.
          </p>
          <PanelForm operation="accept" label="Aceptar invitación">
            <label>
              Código de espacio
              <input name="code" maxLength={100} autoComplete="off" required />
            </label>
          </PanelForm>
        </div>
      </section>
    </article>
  );
}
