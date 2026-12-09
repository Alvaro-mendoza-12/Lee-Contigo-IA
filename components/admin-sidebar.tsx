"use client";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import {
  Activity,
  BookOpenCheck,
  Building2,
  CreditCard,
  HeartHandshake,
  LayoutDashboard,
  LifeBuoy,
  Menu,
  UserCog,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import styles from "./admin-shell.module.css";

type Context = { role: string | null; kind: string | null };

// Pages mark the signed-in adult's role and space kind; the menu reads them
// from the DOM, as the primary navigation does, so layouts stay static.
function subscribe(callback: () => void) {
  const main = document.getElementById("contenido");
  if (!main) return () => {};
  const observer = new MutationObserver(callback);
  observer.observe(main, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["data-admin-role", "data-admin-kind"],
  });
  return () => observer.disconnect();
}
function snapshot() {
  const marker = document.querySelector("[data-admin-role]");
  return (marker?.getAttribute("data-admin-role") ?? "") + "|" + (marker?.getAttribute("data-admin-kind") ?? "");
}
function useAdminContext(): Context {
  const value = useSyncExternalStore(subscribe, snapshot, () => "|");
  const [role, kind] = value.split("|");
  return { role: role || null, kind: kind || null };
}

type Item = {
  key: string;
  label: string;
  icon: LucideIcon;
  href: (space: string) => string;
  active: (path: string, params: URLSearchParams) => boolean;
  ownerOnly?: boolean;
};

const withSpace = (base: string, space: string, extra = "") => {
  const query = new URLSearchParams(extra);
  if (space) query.set("espacio", space);
  const text = query.toString();
  return text ? base + "?" + text : base;
};

const section = (params: URLSearchParams) => params.get("seccion") ?? "inicio";

function items(kind: string | null): { title: string; entries: Item[] }[] {
  const school = kind === "school";
  return [
    {
      title: "Espacio",
      entries: [
        {
          key: "inicio",
          label: "Inicio",
          icon: LayoutDashboard,
          href: (s) => withSpace("/panel", s),
          active: (p, q) => p === "/panel" && section(q) === "inicio",
        },
        {
          key: "lectores",
          label: school ? "Lectores y grupos" : "Lectores",
          icon: Users,
          href: (s) => withSpace("/aula", s, "vista=lectores"),
          active: (p, q) => p.startsWith("/aula") && q.get("vista") !== "actividades",
        },
        {
          key: "actividades",
          label: "Actividades y materiales",
          icon: BookOpenCheck,
          href: (s) => withSpace("/aula", s, "vista=actividades"),
          active: (p, q) => p === "/aula" && q.get("vista") === "actividades",
        },
        {
          key: "seguimiento",
          label: "Seguimiento",
          icon: HeartHandshake,
          href: (s) => withSpace("/acompanar", s),
          active: (p) => p.startsWith("/acompanar"),
        },
      ],
    },
    {
      title: "Administración",
      entries: [
        {
          key: "equipo",
          label: school ? "Equipo docente" : "Personas que acompañan",
          icon: UserCog,
          href: (s) => withSpace("/panel", s, "seccion=equipo"),
          active: (p, q) => p === "/panel" && section(q) === "equipo",
          ownerOnly: true,
        },
        {
          key: "plan",
          label: school ? "Plan y plazas" : "Plan y uso",
          icon: CreditCard,
          href: (s) => withSpace("/panel", s, "seccion=plan"),
          active: (p, q) => p === "/panel" && section(q) === "plan",
        },
        {
          key: "actividad",
          label: "Actividad del espacio",
          icon: Activity,
          href: (s) => withSpace("/panel", s, "seccion=actividad"),
          active: (p, q) => p === "/panel" && section(q) === "actividad",
          ownerOnly: true,
        },
        {
          key: "espacios",
          label: "Mis espacios",
          icon: Building2,
          href: () => "/panel?seccion=espacios",
          active: (p, q) => p === "/panel" && section(q) === "espacios",
        },
      ],
    },
  ];
}

export function AdminSidebar() {
  const path = usePathname();
  const params = useSearchParams();
  const { role, kind } = useAdminContext();
  const [open, setOpen] = useState(false);
  const space = params.get("espacio") ?? "";
  const groups = items(kind);
  return (
    <aside className={styles.sidebar} data-open={open || undefined}>
      <button
        type="button"
        className={styles.menuToggle}
        aria-expanded={open}
        aria-controls="menu-del-panel"
        onClick={() => setOpen(!open)}
      >
        {open ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
        Menú del panel
      </button>
      <nav id="menu-del-panel" className={styles.nav} aria-label="Menú del panel">
        {groups.map((group) => (
          <div key={group.title} className={styles.group}>
            <p className={styles.groupTitle}>{group.title}</p>
            <ul>
              {group.entries
                .filter((entry) => !entry.ownerOnly || role === null || role === "owner")
                .map(({ key, label, icon: Icon, href, active }) => {
                  const current = active(path, params);
                  return (
                    <li key={key}>
                      <Link
                        href={href(space)}
                        aria-current={current ? "page" : undefined}
                        onClick={() => setOpen(false)}
                      >
                        <Icon size={19} aria-hidden="true" />
                        {label}
                      </Link>
                    </li>
                  );
                })}
            </ul>
          </div>
        ))}
        <div className={styles.group}>
          <ul>
            <li>
              <Link href="/ayuda">
                <LifeBuoy size={19} aria-hidden="true" />
                Ayuda
              </Link>
            </li>
          </ul>
        </div>
      </nav>
    </aside>
  );
}
