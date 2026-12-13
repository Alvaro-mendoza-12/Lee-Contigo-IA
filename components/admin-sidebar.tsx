"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
  type Ref,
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
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  UserCog,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { adminMenuCookie, compactMenuValue } from "@/lib/admin-menu-preference";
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

type Identity = {
  name: string;
  role: string;
  icon: LucideIcon;
  switcher?: {
    options: AdultWorkspace[];
    value: string;
    choose: (id: string) => void;
  };
};

const preferenceEvent = "leecontigo:menu-panel";
let sessionPreference: boolean | undefined;

function subscribePreference(change: () => void) {
  window.addEventListener(preferenceEvent, change);
  return () => window.removeEventListener(preferenceEvent, change);
}

function readPreference() {
  return (
    sessionPreference ??
    document.cookie
      .split(";")
      .some(
        (entry) => entry.trim() === `${adminMenuCookie}=${compactMenuValue}`,
      )
  );
}

function savePreference(compact: boolean) {
  sessionPreference = compact;
  const value = compact ? compactMenuValue : "desplegado";
  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${adminMenuCookie}=${value}; Path=/; Max-Age=31536000; SameSite=Lax${secure}`;
  window.dispatchEvent(new Event(preferenceEvent));
}

function Sidebar({
  identity,
  groups,
  footer,
  initialCompact,
}: {
  identity: Identity;
  groups: Group[];
  footer?: Entry;
  initialCompact: boolean;
}) {
  const navId = useId();
  const drawerId = useId();
  const drawer = useRef<HTMLDialogElement>(null);
  const mobileToggle = useRef<HTMLButtonElement>(null);
  const workspace = useRef<HTMLSelectElement>(null);
  const focusWorkspace = useRef(false);
  const [open, setOpen] = useState(false);
  const [dismissedHint, setDismissedHint] = useState(false);
  const compact = useSyncExternalStore(
    subscribePreference,
    readPreference,
    () => initialCompact,
  );
  const current = groups
    .flatMap((group) => group.entries)
    .find((entry) => entry.current);
  // The server and the first client render must print the same label; the
  // current section appears right after hydration.
  const hydrated = useSyncExternalStore(
    subscribeNothing,
    () => true,
    () => false,
  );
  const ToggleIcon = compact ? PanelLeftOpen : PanelLeftClose;
  const toggleLabel = compact ? "Expandir menú" : "Plegar menú";

  useEffect(() => {
    const mobile = window.matchMedia("(max-width: 860px)");
    function closeOnDesktop() {
      if (!mobile.matches && drawer.current?.open) drawer.current.close();
    }
    mobile.addEventListener("change", closeOnDesktop);
    return () => mobile.removeEventListener("change", closeOnDesktop);
  }, []);

  useEffect(() => {
    if (open && drawer.current && !drawer.current.open)
      drawer.current.showModal();
  }, [open]);

  useEffect(() => {
    if (compact || !focusWorkspace.current) return;
    focusWorkspace.current = false;
    workspace.current?.focus();
  }, [compact]);

  const closeDrawer = () => drawer.current?.close();

  return (
    <>
      <aside
        className={styles.sidebar}
        data-compact={compact || undefined}
        data-dismissed-hint={dismissedHint || undefined}
        onFocusCapture={() => setDismissedHint(false)}
        onPointerOver={() => setDismissedHint(false)}
        onKeyDown={(event) => {
          if (compact && event.key === "Escape") setDismissedHint(true);
        }}
      >
        <div className={styles.sideTop}>
          <SpaceIdentity
            identity={identity}
            compact={compact}
            selectRef={workspace}
            showSwitcher={() => {
              focusWorkspace.current = true;
              savePreference(false);
            }}
          />
          <button
            type="button"
            className={styles.iconButton}
            aria-label={toggleLabel}
            title={toggleLabel}
            aria-expanded={!compact}
            aria-controls={navId}
            onClick={() => savePreference(!compact)}
          >
            <ToggleIcon size={20} aria-hidden="true" />
          </button>
        </div>
        <SidebarNavigation groups={groups} footer={footer} id={navId} />
      </aside>
      <button
        ref={mobileToggle}
        type="button"
        className={styles.menuToggle}
        aria-label="Menú del panel"
        aria-expanded={open}
        aria-controls={drawerId}
        onClick={() => setOpen(true)}
      >
        <Menu size={21} aria-hidden="true" />
        <span>{(hydrated && current?.label) || "Menú del panel"}</span>
        <ChevronDown size={16} aria-hidden="true" />
      </button>
      <dialog
        ref={drawer}
        id={drawerId}
        className={styles.drawer}
        aria-label="Menú del panel"
        onClose={() => {
          setOpen(false);
          mobileToggle.current?.focus({ preventScroll: true });
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget) closeDrawer();
        }}
      >
        {open && (
          <div className={styles.drawerContent}>
            <div className={styles.sideTop}>
              <SpaceIdentity identity={identity} onChoose={closeDrawer} />
              <button
                type="button"
                className={styles.iconButton}
                aria-label="Cerrar menú"
                onClick={closeDrawer}
              >
                <X size={21} aria-hidden="true" />
              </button>
            </div>
            <SidebarNavigation
              groups={groups}
              footer={footer}
              onSelect={closeDrawer}
            />
          </div>
        )}
      </dialog>
    </>
  );
}

function SpaceIdentity({
  identity,
  compact,
  selectRef,
  showSwitcher,
  onChoose,
}: {
  identity: Identity;
  compact?: boolean;
  selectRef?: Ref<HTMLSelectElement>;
  showSwitcher?: () => void;
  onChoose?: () => void;
}) {
  const { name, role, icon: Icon, switcher } = identity;
  const symbol = <Icon size={22} aria-hidden="true" />;

  return (
    <div className={styles.identity}>
      {compact && switcher ? (
        <button
          type="button"
          className={styles.mark}
          aria-label="Cambiar espacio"
          title="Cambiar espacio"
          onClick={showSwitcher}
        >
          {symbol}
        </button>
      ) : (
        <span className={styles.mark} title={compact ? name : undefined}>
          {symbol}
          {compact && <span className="sr-only">{name}</span>}
        </span>
      )}
      {!compact && (
        <div className={styles.identityText}>
          <small>{role}</small>
          {switcher ? (
            <select
              ref={selectRef}
              aria-label="Cambiar espacio"
              value={switcher.value}
              onChange={(event) => {
                switcher.choose(event.target.value);
                onChoose?.();
              }}
            >
              {!switcher.value && (
                <option value="" disabled>
                  Elegir espacio
                </option>
              )}
              {switcher.options.map(({ id, name: option }) => (
                <option key={id} value={id}>
                  {option}
                </option>
              ))}
            </select>
          ) : (
            <strong>{name}</strong>
          )}
        </div>
      )}
    </div>
  );
}

function SidebarNavigation({
  groups,
  footer,
  id,
  onSelect,
}: {
  groups: Group[];
  footer?: Entry;
  id?: string;
  onSelect?: () => void;
}) {
  return (
    <nav className={styles.nav} id={id} aria-label="Menú del panel">
      <div className={styles.navBody}>
        {groups.map(({ title, entries }) => (
          <div key={title} className={styles.group}>
            <p className={styles.groupTitle}>{title}</p>
            <ul role="list">
              {entries.map((entry) => (
                <li key={entry.label}>
                  <MenuLink entry={entry} onSelect={onSelect} />
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      {footer && (
        <div className={styles.footer}>
          <MenuLink entry={footer} onSelect={onSelect} />
        </div>
      )}
    </nav>
  );
}

function MenuLink({
  entry,
  onSelect,
}: {
  entry: Entry;
  onSelect?: () => void;
}) {
  const { label, href, icon: Icon, current, anchor, download } = entry;
  const labelWithIcon = (
    <>
      <Icon size={19} aria-hidden="true" />
      <span className={styles.linkLabel}>{label}</span>
    </>
  );
  if (anchor || download)
    return (
      <a
        href={href}
        download={download}
        aria-label={label}
        aria-current={current}
        onClick={onSelect}
      >
        {labelWithIcon}
      </a>
    );
  return (
    <Link
      href={href}
      prefetch={false}
      aria-label={label}
      aria-current={current}
      onNavigate={onSelect}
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

export function AdminSidebar({
  workspaces,
  initialCompact,
}: {
  workspaces: AdultWorkspace[];
  initialCompact: boolean;
}) {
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
      initialCompact={initialCompact}
      identity={{
        name: selected?.name ?? "Mi espacio",
        role,
        icon: school ? Building2 : Users,
        switcher:
          workspaces.length > 1
            ? {
                options: workspaces,
                value: selected?.id ?? "",
                choose: (id) =>
                  router.push(
                    workspaceHref(
                      "/panel",
                      workspaces.find((item) => item.id === id),
                    ),
                  ),
              }
            : undefined,
      }}
      groups={groups}
      footer={{ label: "Ayuda", icon: LifeBuoy, href: "/ayuda" }}
    />
  );
}

function subscribeNothing() {
  return () => {};
}

function subscribeHash(change: () => void) {
  window.addEventListener("hashchange", change);
  return () => window.removeEventListener("hashchange", change);
}

export function OperationsSidebar({
  initialCompact,
}: {
  initialCompact: boolean;
}) {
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
      initialCompact={initialCompact}
      identity={{
        name: "LeeContigo",
        role: "Superadministración",
        icon: Settings,
      }}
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
