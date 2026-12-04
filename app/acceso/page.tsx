import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { roleDestinations } from "@/lib/role-access";
import { workspaceRequest } from "@/lib/workspace-client";
import styles from "../cuenta/cuenta.module.css";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Elegir mi espacio",
  robots: { index: false, follow: false },
};

export default async function AdultLanding({
  searchParams,
}: {
  searchParams: Promise<{ espacio?: string }>;
}) {
  const response = await workspaceRequest("destinations");
  if (response.status === 401) redirect("/cuenta");
  if (!response.ok)
    return (
      <section className={styles.page}>
        <div className={styles.card}>
          <h1>No pudimos abrir tus espacios</h1>
          <p>Vuelve a intentarlo para comprobar los permisos de tu cuenta.</p>
          <Link href="/acceso" className="button">
            Reintentar
          </Link>
          <Link href="/cuenta">Mi cuenta</Link>
        </div>
      </section>
    );
  const choices = roleDestinations(await response.json());
  const { espacio } = await searchParams;
  if (espacio !== undefined) {
    const selected = choices.find((choice) => choice.workspaceId === espacio);
    if (!selected) notFound();
    redirect(selected.href);
  }
  if (!choices.length) redirect("/panel");
  if (choices.length === 1) redirect(choices[0].href);
  return (
    <section className={styles.page}>
      <div className={styles.card}>
        <h1>Elige tu espacio</h1>
        <p>Tu cuenta tiene acceso a estos paneles.</p>
        <ul className={styles.choices}>
          {choices.map((choice) => (
            <li key={choice.href}>
              <Link href={choice.href}>
                <strong>{choice.title}</strong>
                <span>
                  {choice.role} · {choice.status}
                </span>
              </Link>
            </li>
          ))}
        </ul>
        <Link href="/cuenta">Perfil y sesiones</Link>
      </div>
    </section>
  );
}
