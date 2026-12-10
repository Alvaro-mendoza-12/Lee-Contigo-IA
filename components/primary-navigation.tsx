"use client";
import Link from "next/link";
import { Suspense, useSyncExternalStore } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import {
  BookOpen,
  HeartHandshake,
  PencilRuler,
  Sparkles,
  UserRound,
} from "lucide-react";
import styles from "./primary-navigation.module.css";

function subscribe(callback: () => void) {
  const main = document.getElementById("contenido");
  if (!main) return () => {};
  const observer = new MutationObserver(callback);
  observer.observe(main, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["data-reading-kind", "data-adult-account"],
  });
  return () => observer.disconnect();
}

function accountContext() {
  if (document.querySelector('[data-reading-kind="student"]')) return "student";
  return document.querySelector("[data-adult-account]") ? "adult" : null;
}

/** Who the current page is rendered for: a reader with a code, an adult, or unknown. */
export function useAccountContext() {
  return useSyncExternalStore(subscribe, accountContext, () => null);
}

function ProfileLink({
  current,
  workspace,
}: {
  current: boolean;
  workspace: boolean;
}) {
  const params = useSearchParams();
  const space = workspace ? params.get("espacio") : null;
  return (
    <Link
      className={styles.profile}
      href={space ? "/perfil?espacio=" + encodeURIComponent(space) : "/perfil"}
      aria-current={current ? "page" : undefined}
      aria-label="Mi perfil"
      prefetch={false}
    >
      <UserRound size={20} aria-hidden="true" />
      <span>Mi perfil</span>
    </Link>
  );
}

export function PrimaryNavigation() {
  const path = usePathname();
  const within = (route: string) =>
    path === route || path.startsWith(route + "/");
  const stories = ["/biblioteca", "/leer", "/practicar"].some(within);
  const tools = ["/herramientas", "/taller-lectura"].some(within);
  const account = useAccountContext();
  const student = account === "student";
  const management = within("/panel") || within("/operacion");
  const inPanel = ["/aula", "/panel"].some(within);
  const inProfile = within("/perfil");
  const workspace =
    stories ||
    tools ||
    student ||
    inPanel ||
    inProfile ||
    ["/crear", "/acompanar", "/operacion", "/muestra"].some(within);
  const profile = (workspace || account === "adult" || within("/acceso")) && (
    <Suspense>
      <ProfileLink current={inProfile} workspace={inPanel || inProfile} />
    </Suspense>
  );
  if (within("/aprender") && !student)
    return (
      <nav
        aria-label="Navegación principal"
        className={styles.readerEntryNav}
        data-student-area=""
      >
        <Link href="/acceso">Acceso de adultos</Link>
      </nav>
    );
  if (management)
    return (
      <>
        <nav aria-label="Navegación principal" className={styles.adminNav}>
          <Link href="/biblioteca">
            <BookOpen size={18} aria-hidden="true" /> Biblioteca
          </Link>
        </nav>
        {profile}
      </>
    );
  if (!workspace)
    return (
      <>
        <nav
          aria-label="Navegación principal"
          className="kid-nav commercial-nav"
        >
          <Link
            href="/planes"
            aria-current={within("/planes") ? "page" : undefined}
          >
            Planes
          </Link>
          <Link href="/acceso">Mi espacio</Link>
          <Link href="/aprender">Código de estudiante</Link>
        </nav>
        {profile}
      </>
    );
  return (
    <>
      <nav
        aria-label="Navegación principal"
        className={`kid-nav ${styles.workspaceNav}`}
      >
        {student && (
          <Link
            href="/aprender"
            aria-current={within("/aprender") ? "page" : undefined}
          >
            <HeartHandshake size={18} aria-hidden="true" /> Mis lecturas
          </Link>
        )}
        <Link href="/biblioteca" aria-current={stories ? "page" : undefined}>
          <BookOpen size={18} aria-hidden="true" /> Cuentos
        </Link>
        <Link
          href="/crear"
          aria-current={within("/crear") ? "page" : undefined}
        >
          <Sparkles size={18} aria-hidden="true" /> Crear
        </Link>
        {!student && (
          <Link
            href="/acompanar"
            aria-current={within("/acompanar") ? "page" : undefined}
          >
            <HeartHandshake size={18} aria-hidden="true" /> Acompañar
          </Link>
        )}
        <Link href="/herramientas" aria-current={tools ? "page" : undefined}>
          <PencilRuler size={18} aria-hidden="true" /> Herramientas
        </Link>
      </nav>
      {profile}
    </>
  );
}
