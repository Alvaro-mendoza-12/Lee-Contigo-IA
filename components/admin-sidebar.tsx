"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  useId,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import {
  Activity,
  BookOpenCheck,
  Building2,
  ChevronDown,
  CreditCard,
  Download,
  HeartHandshake,
  History,
  LayoutDashboard,
  LifeBuoy,
  Menu,
  Settings,
  UserCog,
  Users,
  type LucideIcon,
} from "lucide-react";
import type { AdultWorkspace } from "@/lib/workspace-client";
import styles from "./admin-shell.module.css";

type Entry = {
  label: string;
  href: string;
  icon: LucideIcon;
  current?: "page" | "location";
  anchor?: boolean;
  download?: boolean;
};

type Group = { title: string; entries: Entry[] };

function Sidebar({
  identity,
  groups,
  footer,
}: {
  identity: ReactNode;
  groups: Group[];
  footer?: Entry;
}) {
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const navId = useId();
  const current = groups
    .flatMap((group) => group.entries)
    .find((entry) => entry.current);
  return (
    <aside
      className={styles.sidebar}
      data-open={open || undefined}
      onKeyDown={(event) => {
        if (event.key === "Escape" && open) {
          event.stopPropagation();
          setOpen(false);
          toggle.current?.focus();
        }
      }}
    >
      <button
        ref={toggle}
        type="button"
        className={styles.menuToggle}
        aria-label="Menú del panel"
        aria-expanded={open}
        aria-controls={navId}
        onClick={() => setOpen(!open)}
      >
        <Menu size={21} aria-hidden="true" />
        <span>{current?.label ?? "Menú del panel"}</span>
        <ChevronDown size={16} aria-hidden="true" />
      </button>
      <div id={navId} className={styles.menu}>
        <div className={styles.identity}>{identity}</div>
        <nav className={styles.nav} aria-label="Menú del panel">
          {groups.map(({ title, entries }) => (
            <div key={title} className={styles.group}>
              <p className={styles.groupTitle}>{title}</p>
              <ul role="list">
                {entries.map((entry) => (
                  <li key={entry.label}>
                    <MenuLink entry={entry} close={() => setOpen(false)} />
                  </li>
                ))}
              </ul>
            </div>
          ))}
          {footer && (
            <div className={styles.footer}>
              <MenuLink entry={footer} close={() => setOpen(false)} />
            </div>
          )}
        </nav>
      </div>
    </aside>
  );
}

function MenuLink({ entry, close }: { entry: Entry; close: () => void }) {
  const { label, href, icon: Icon, current, anchor, download } = entry;
  const labelWithIcon = (
    <>
      <Icon size={19} aria-hidden="true" />
      <span>{label}</span>
    </>
  );
  if (anchor || download)
    return (
      <a href={href} download={download} aria-current={current} onClick={close}>
        {labelWithIcon}
      </a>
    );
  return (
    <Link
      href={href}
      prefetch={false}
      aria-current={current}
      onNavigate={close}
    >
      {labelWithIcon}
    </Link>
  );
}

function workspaceHref(
  base: string,
  selected?: AdultWorkspace,
  query?: Record<string, string>,
) {
  const params = new URLSearchParams(query);
  if (selected) params.set("espacio", selected.id);
  return params.size ? base + "?" + params : base;
}

export function AdminSidebar({ workspaces }: { workspaces: AdultWorkspace[] }) {
  const path = usePathname();
  const params = useSearchParams();
  const router = useRouter();
  const space = params.get("espacio");
  const selected = space
    ? workspaces.find((item) => item.id === space)
    : path === "/acompanar" && workspaces.length !== 1
      ? undefined
      : workspaces[0];
  const panelSection = params.get("seccion") || "inicio";
  const view = params.get("vista");
  const school = selected?.kind === "school";

  const home: Entry = {
    label: "Resumen",
    icon: LayoutDashboard,
    href: workspaceHref("/panel", selected),
    current:
      path === "/panel" &&
      !["equipo", "plan", "actividad", "espacios"].includes(panelSection)
        ? "page"
        : undefined,
  };
  const reading: Entry[] = [
    {
      label: school ? "Lectores y grupos" : "Lectores",
      icon: Users,
      href: workspaceHref("/aula", selected, { vista: "lectores" }),
      current:
        path.startsWith("/aula") &&
        !(path === "/aula" && view === "actividades")
          ? "page"
          : undefined,
    },
    {
      label: "Actividades y materiales",
      icon: BookOpenCheck,
      href: workspaceHref("/aula", selected, { vista: "actividades" }),
      current: path === "/aula" && view === "actividades" ? "page" : undefined,
    },
    {
      label: "Seguimiento",
      icon: HeartHandshake,
      href: workspaceHref("/acompanar", selected),
      current: path === "/acompanar" ? "page" : undefined,
    },
  ];
  const admin: Entry[] = [
    {
      label: school ? "Equipo docente" : "Personas que acompañan",
      icon: UserCog,
      href: workspaceHref("/panel", selected, { seccion: "equipo" }),
      current:
        path === "/panel" && panelSection === "equipo" ? "page" : undefined,
    },
    {
      label: school ? "Plan y plazas" : "Plan y uso",
      icon: CreditCard,
      href: workspaceHref("/panel", selected, { seccion: "plan" }),
      current:
        path === "/panel" && panelSection === "plan" ? "page" : undefined,
    },
    {
      label: "Actividad del espacio",
      icon: Activity,
      href: workspaceHref("/panel", selected, { seccion: "actividad" }),
      current:
        path === "/panel" && panelSection === "actividad" ? "page" : undefined,
    },
  ];
  const spaces: Entry = {
    label: "Mis espacios",
    icon: Building2,
    href: workspaceHref("/panel", selected, { seccion: "espacios" }),
    current:
      path === "/panel" && panelSection === "espacios" ? "page" : undefined,
  };
  const groups = [
    {
      title: "Lectura",
      entries: selected
        ? [home, ...reading]
        : [home, ...(path === "/acompanar" ? [reading[2]] : [])],
    },
    {
      title: "Gestión",
      entries: [...(selected?.role === "owner" ? admin : [admin[1]]), spaces],
    },
  ];
  const role =
    selected?.role === "owner"
      ? school
        ? "Dirección del colegio"
        : selected.personal
          ? "Cuenta personal"
          : "Cuenta familiar"
      : selected?.role === "teacher"
        ? "Docente"
        : selected
          ? "Acompañante"
          : "Administración";

  return (
    <Sidebar
      key={selected?.id}
      identity={
        <>
          <span className={styles.mark}>
            <Building2 size={22} aria-hidden="true" />
          </span>
          <div className={styles.identityText}>
            <small>{role}</small>
            {workspaces.length > 1 ? (
              <select
                aria-label="Cambiar espacio"
                value={selected?.id ?? ""}
                onChange={(event) =>
                  router.push(
                    workspaceHref(
                      "/panel",
                      workspaces.find((item) => item.id === event.target.value),
                    ),
                  )
                }
              >
                {!selected && (
                  <option value="" disabled>
                    Elegir espacio
                  </option>
                )}
                {workspaces.map(({ id, name }) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </select>
            ) : (
              <strong>{selected?.name ?? "Mi espacio"}</strong>
            )}
          </div>
        </>
      }
      groups={groups}
      footer={{ label: "Ayuda", icon: LifeBuoy, href: "/ayuda" }}
    />
  );
}

function subscribeHash(change: () => void) {
  window.addEventListener("hashchange", change);
  return () => window.removeEventListener("hashchange", change);
}

export function OperationsSidebar() {
  const hash = useSyncExternalStore(
    subscribeHash,
    () => window.location.hash,
    () => "",
  );
  const sections = [
    { label: "Resumen", icon: LayoutDashboard, href: "#resumen" },
    { label: "Licencias", icon: CreditCard, href: "#licencias" },
    { label: "Servicios", icon: Activity, href: "#servicios" },
    { label: "Historial contable", icon: History, href: "#historial" },
  ];
  return (
    <Sidebar
      identity={
        <>
          <span className={styles.mark}>
            <Settings size={22} aria-hidden="true" />
          </span>
          <div className={styles.identityText}>
            <small>Superadministración</small>
            <strong>LeeContigo</strong>
          </div>
        </>
      }
      groups={[
        {
          title: "Operaciones",
          entries: sections.map((entry) => ({
            ...entry,
            anchor: true,
            current:
              entry.href === (hash || "#resumen") ? "location" : undefined,
          })),
        },
        {
          title: "Cuenta e informes",
          entries: [
            {
              label: "Descargar informe agregado (JSON)",
              icon: Download,
              href: "/operacion/informe",
              download: true,
            },
            { label: "Mis espacios", icon: Building2, href: "/acceso" },
          ],
        },
      ]}
    />
  );
}
