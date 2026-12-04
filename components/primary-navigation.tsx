"use client";
import Link from "next/link";
import { useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { BookOpen, HeartHandshake, Sparkles } from "lucide-react";

function subscribe(callback: () => void) {
  const main = document.getElementById("contenido");
  if (!main) return () => {};
  const observer = new MutationObserver(callback);
  observer.observe(main, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["data-reading-kind"],
  });
  return () => observer.disconnect();
}

const studentReading = () =>
  Boolean(document.querySelector('[data-reading-kind="student"]'));

export function PrimaryNavigation() {
  const path = usePathname();
  const within = (route: string) =>
    path === route || path.startsWith(route + "/");
  const stories = ["/biblioteca", "/leer", "/practicar"].some(within);
  const student = useSyncExternalStore(subscribe, studentReading, () => false);
  const workspace =
    stories ||
    student ||
    ["/crear", "/acompanar", "/aula", "/panel", "/operacion", "/muestra"].some(
      within,
    );
  if (!workspace)
    return (
      <nav aria-label="Navegación principal" className="kid-nav commercial-nav">
        <Link
          href="/planes"
          aria-current={within("/planes") ? "page" : undefined}
        >
          Planes
        </Link>
        <Link href="/acceso">Mi espacio</Link>
        <Link href="/aprender">Código de estudiante</Link>
      </nav>
    );
  return (
    <nav aria-label="Navegación principal" className="kid-nav">
      <Link href="/biblioteca" aria-current={stories ? "page" : undefined}>
        <BookOpen size={18} aria-hidden="true" /> Cuentos
      </Link>
      <Link href="/crear" aria-current={within("/crear") ? "page" : undefined}>
        <Sparkles size={18} aria-hidden="true" /> Crear
      </Link>
      {student ? (
        <Link
          href="/aprender"
          aria-current={within("/aprender") ? "page" : undefined}
        >
          <HeartHandshake size={18} aria-hidden="true" /> Mis lecturas
        </Link>
      ) : (
        <Link
          href="/acompanar"
          aria-current={within("/acompanar") ? "page" : undefined}
        >
          <HeartHandshake size={18} aria-hidden="true" /> Acompañar
        </Link>
      )}
    </nav>
  );
}
