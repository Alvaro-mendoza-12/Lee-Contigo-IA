import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  BookOpen,
  Compass,
  LogOut,
  Settings,
  Sparkles,
  UserRound,
} from "lucide-react";
import { learnerRequest } from "@/app/aprender/session";
import { StudentLogoutForm } from "@/app/aprender/student-form";
import { logoutAdult } from "@/app/cuenta/actions";
import { stages, type ChildWork } from "@/lib/learning";
import { roleDestinations } from "@/lib/role-access";
import { workspaceRequest } from "@/lib/workspace-client";
import styles from "./profile.module.css";

export const metadata: Metadata = {
  title: "Mi perfil",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

type Access = Parameters<typeof roleDestinations>[0];
type Limit = { used: number; limit: number; resetAt?: number };
type Summary = {
  workspace: Omit<Access["workspaces"][number], "status">;
  license: {
    active: boolean;
    suspended: boolean;
    source: "starter" | "pilot" | "paid" | "school-free" | null;
    capacity: number;
    used: number;
    endsAt: number | null;
  };
  usage: { label: string; materials: Limit; assignments: Limit } | null;
};
type Settings = { email: string; mailboxVerified: number };

const roleNames = {
  owner: "Titular",
  teacher: "Docente",
  guardian: "Acompañante",
};
const expiration = new Intl.DateTimeFormat("es-PE", {
  dateStyle: "medium",
  timeZone: "America/Lima",
});
const queryFor = (id: string) => "?espacio=" + encodeURIComponent(id);

function Usage({ title, data }: { title: string; data: Limit }) {
  return (
    <div>
      <dt>{title}</dt>
      <dd>
        <strong>{data.used}</strong> de {data.limit}
      </dd>
      <dd>
        <meter
          aria-label={title}
          min={0}
          max={data.limit}
          value={Math.min(data.used, data.limit)}
        />
      </dd>
      {data.resetAt !== undefined && (
        <dd className={styles.reset}>
          Se renueva el {expiration.format(data.resetAt)} (Lima)
        </dd>
      )}
    </div>
  );
}

function WorkspaceDetails({ data }: { data: Summary }) {
  const { workspace, license, usage } = data;
  const school = workspace.kind === "school";
  const owner = workspace.role === "owner";
  const query = queryFor(workspace.id);
  const panel = "/panel" + query;
  const classroom = "/aula" + query;
  const plan = license.suspended
    ? "Espacio suspendido"
    : !license.active
      ? "Sin licencia vigente"
      : license.source === "pilot"
        ? "Licencia de piloto"
        : (usage?.label ?? "Licencia activa");
  const benefit = school
    ? owner
      ? "Administra plazas y docentes. En el aula puedes organizar grupos, asignar lecturas y revisar su avance."
      : "Organiza los grupos a tu cargo, asigna lecturas y revisa su avance en el aula."
    : "Prepara materiales, asigna lecturas y acompaña el avance de cada perfil de este espacio.";

  return (
    <section className={styles.card} aria-labelledby="perfil-plan">
      <header className={styles.cardHeading}>
        <div>
          <h2 id="perfil-plan">{workspace.name}</h2>
          <p>{roleNames[workspace.role]}</p>
        </div>
        <strong className={styles.tag}>{plan}</strong>
      </header>
      {license.active && (
        <>
          <p>{benefit}</p>
          <dl className={styles.metrics}>
            <Usage
              title="Plazas ocupadas"
              data={{ used: license.used, limit: license.capacity }}
            />
            {usage && (
              <>
                <Usage
                  title="Asignaciones esta semana"
                  data={usage.assignments}
                />
                <Usage title="Materiales guardados" data={usage.materials} />
              </>
            )}
          </dl>
        </>
      )}
      {license.endsAt !== null && (
        <p>
          {license.active ? "Vigente hasta el " : "Último vencimiento el "}
          {expiration.format(license.endsAt)} (Lima).
        </p>
      )}
      <div className={styles.actions}>
        {license.active && (
          <Link href={classroom} className="button">
            Abrir el aula <ArrowRight size={18} aria-hidden="true" />
          </Link>
        )}
        {owner && (
          <Link href={panel + "#licencias"} className="button button-outline">
            Gestionar licencia
          </Link>
        )}
        {owner && school && license.active && (
          <Link
            href={panel + (panel.includes("?") ? "&" : "?") + "seccion=equipo"}
            className={styles.textLink}
          >
            Gestionar equipo docente
          </Link>
        )}
        {!license.active && !owner && (
          <p>Consulta al titular del espacio para recuperar el acceso.</p>
        )}
      </div>
    </section>
  );
}

function StudentProfile({ work }: { work: ChildWork }) {
  const finished = work.tasks.filter(
    (task) => task.completedAt !== null,
  ).length;
  return (
    <div className={styles.page} data-reading-kind="student">
      <header className={`${styles.hero} ${styles.studentHero}`}>
        <div>
          <h1>Hola, {work.alias}</h1>
          <p>{stages[work.level].name}</p>
        </div>
        <Image
          src="/characters/luma/poster-v3.webp"
          width={128}
          height={128}
          alt=""
        />
      </header>
      <section className={styles.card} aria-labelledby="perfil-avance">
        <h2 id="perfil-avance">Mis avances</h2>
        {work.tasks.length > 0 ? (
          <>
            <p>
              Terminaste {finished} de {work.tasks.length}{" "}
              {work.tasks.length === 1 ? "lectura" : "lecturas"}.
            </p>
            <progress
              value={finished}
              max={work.tasks.length}
              aria-label="Lecturas terminadas"
            />
          </>
        ) : (
          <p>
            Puedes elegir un cuento mientras tu acompañante prepara tu ruta.
          </p>
        )}
        {work.weekGoal && (
          <p>
            <strong>Mi meta de la semana.</strong> Llevas{" "}
            {work.weekGoal.finished} de {work.weekGoal.target}.
          </p>
        )}
        <div className={styles.actions}>
          <Link href="/aprender#mi-camino" className="button">
            <Compass size={20} aria-hidden="true" /> Mi camino
          </Link>
          <Link href="/biblioteca" className="button button-outline">
            <BookOpen size={20} aria-hidden="true" /> Escoger un cuento
          </Link>
        </div>
      </section>
      <StudentLogoutForm />
    </div>
  );
}

function ProfileUnavailable() {
  return (
    <div className={styles.page}>
      <section className={styles.card}>
        <h1>No pudimos abrir tu perfil</h1>
        <p>Vuelve a intentarlo en unos minutos.</p>
        <Link href="/cuenta">Ir a Mi cuenta</Link>
      </section>
    </div>
  );
}

export default async function ProfilePage({
  searchParams,
}: {
  searchParams: Promise<{ espacio?: string | string[] }>;
}) {
  const destinations = await workspaceRequest("destinations");
  if (destinations.status === 401) {
    const student = await learnerRequest("student-work");
    if (student.ok) return <StudentProfile work={await student.json()} />;
    if (student.status === 401) redirect("/cuenta");
    if (student.status === 403) redirect("/aprender");
    return <ProfileUnavailable />;
  }
  if (!destinations.ok) return <ProfileUnavailable />;

  const access: Access = await destinations.json();
  const choices = roleDestinations(access);
  const { espacio } = await searchParams;
  const selected =
    espacio === undefined
      ? (access.workspaces.find((space) => space.status === "active") ??
        access.workspaces[0])
      : access.workspaces.find((space) => space.id === espacio);
  const [settingsResponse, usageResponse, summaryResponse] = await Promise.all([
    workspaceRequest("account-settings"),
    workspaceRequest("story-usage"),
    selected ? workspaceRequest("summary", { workspaceId: selected.id }) : null,
  ]);
  if (settingsResponse.status === 401 || summaryResponse?.status === 401)
    redirect("/cuenta");
  const account: Settings | null = settingsResponse.ok
    ? await settingsResponse.json()
    : null;
  const accountUsage: Limit | null = usageResponse.ok
    ? await usageResponse.json()
    : null;
  const summary: Summary | null = summaryResponse?.ok
    ? await summaryResponse.json()
    : null;

  return (
    <div className={styles.page}>
      <header className={styles.hero}>
        <span className={styles.avatar}>
          <UserRound size={30} aria-hidden="true" />
        </span>
        <div>
          <h1>Mi perfil</h1>
          {account && <p>{account.email}</p>}
        </div>
        <Link href="/cuenta" className="button button-outline">
          <Settings size={18} aria-hidden="true" /> Ajustes de cuenta
        </Link>
      </header>
      {account?.mailboxVerified === 0 && (
        <p className={styles.notice}>
          Tu correo está pendiente de verificación.{" "}
          <Link href="/cuenta" className={styles.textLink}>
            Verificar mi correo
          </Link>
        </p>
      )}
      {!account && (
        <p role="alert" className={styles.notice}>
          No pudimos consultar el correo de esta sesión.
        </p>
      )}
      {choices.length > 0 && (
        <nav className={styles.spaces} aria-labelledby="perfil-espacios">
          <h2 id="perfil-espacios">Mis espacios</h2>
          <ul>
            {choices.map(({ href, workspaceId, title, role, status }) => (
              <li key={href}>
                <Link
                  href={workspaceId ? "/perfil" + queryFor(workspaceId) : href}
                  aria-current={
                    workspaceId === selected?.id && workspaceId
                      ? "page"
                      : undefined
                  }
                  prefetch={false}
                >
                  <strong>{title}</strong>
                  <span>
                    {role} · {status}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
      {espacio !== undefined && !selected && (
        <p role="alert" className={styles.notice}>
          Ese espacio no está disponible para tu cuenta.
        </p>
      )}
      {selected && !summary && (
        <p role="alert" className={styles.notice}>
          No pudimos consultar este espacio. Vuelve a intentarlo en unos
          minutos.
        </p>
      )}
      {!access.workspaces.length && (
        <section className={styles.card}>
          <h2>Prepara tu espacio de lectura</h2>
          <Link href="/panel" className="button">
            Crear un espacio o aceptar una invitación
          </Link>
        </section>
      )}
      {summary && <WorkspaceDetails data={summary} />}
      <section className={styles.card} aria-labelledby="perfil-herramientas">
        <h2 id="perfil-herramientas">Mis herramientas</h2>
        {accountUsage && (
          <dl className={styles.metrics}>
            <Usage title="Borradores con IA esta semana" data={accountUsage} />
          </dl>
        )}
        <div className={styles.actions}>
          <Link href="/biblioteca" className="button">
            <BookOpen size={18} aria-hidden="true" /> Elegir un cuento
          </Link>
          <Link href="/crear" className="button button-outline">
            <Sparkles size={18} aria-hidden="true" /> Preparar un cuento
          </Link>
          <Link href="/acompanar" className={styles.textLink}>
            Planificar una lectura
          </Link>
          <Link href="/planes" className={styles.textLink}>
            Comparar planes
          </Link>
        </div>
      </section>
      <form action={logoutAdult}>
        <button type="submit" className="button button-outline">
          <LogOut size={18} aria-hidden="true" /> Cerrar sesión
        </button>
      </form>
    </div>
  );
}
