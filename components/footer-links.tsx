"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAccountContext } from "./primary-navigation";

// Pages a child reads or creates on, with an adult session or a reader code.
const readingRoutes = [
  "/aprender",
  "/biblioteca",
  "/leer",
  "/practicar",
  "/crear",
  "/taller-lectura",
];

/**
 * Prices belong to adult journeys: on reading pages, and whenever a reader
 * entered with a code, the footer keeps help and legal links only.
 */
export function FooterLinks() {
  const path = usePathname();
  const student = useAccountContext() === "student";
  const reading =
    student ||
    readingRoutes.some((route) => path === route || path.startsWith(route + "/"));
  return (
    <div>
      {!reading && <Link href="/planes">Planes</Link>}
      <Link href="/acceso">Mi espacio</Link>
      {!reading && <Link href="/presentacion">Presentación</Link>}
      <Link href="/ayuda">Ayuda</Link>
      <Link href="/privacidad">Privacidad</Link>
      <Link href="/condiciones">Condiciones</Link>
    </div>
  );
}
