import Link from "next/link";
import { redirect } from "next/navigation";
import { adultServiceRequest } from "@/lib/workspace-client";
import { schoolPrivacyEmail, schoolPrivacyLink } from "@/lib/support";
import account from "../cuenta.module.css";
import styles from "./page.module.css";
import { AuthorizeSchoolReader, WithdrawSchoolReader } from "./consent-forms";

const date = new Intl.DateTimeFormat("es-PE", {
  dateStyle: "medium",
  timeZone: "America/Lima",
});
type Record = {
  id: string;
  alias: string;
  schoolName: string;
  groupName: string | null;
  version: string;
  acceptedAt: number;
  revokedAt: number | null;
};
export const metadata = {
  title: "Permisos de lectura en colegios",
  robots: { index: false, follow: false },
};

export default async function SchoolConsent({
  searchParams,
}: {
  searchParams: Promise<{ estado?: string }>;
}) {
  const response = await adultServiceRequest("learning", {
    operation: "school-consent-list",
    input: {},
  });
  if (response.status === 401)
    redirect("/cuenta?destino=consentimiento-escolar");
  const state = response.ok
    ? ((await response.json()) as { enabled: boolean; records: Record[] })
    : null;
  const { estado } = await searchParams;
  return (
    <article className={`${account.accountPage} ${account.accountPageSingle}`}>
      <div className={account.accountLayout}>
        <section className={account.card}>
          <Link href="/perfil">Volver a mi perfil</Link>
          <h1>Permisos de lectura en colegios</h1>
          <p>
            Usa el código que recibiste por el canal privado del piloto. Podrás
            revisar el colegio y el grupo antes de autorizar.
          </p>
          <Link href="/privacidad/colegios">
            Cómo se usa y protege el perfil escolar
          </Link>
          {estado === "aceptado" && (
            <p role="status">
              Autorización registrada. El colegio puede preparar las lecturas.
            </p>
          )}
          {estado === "retirado" && (
            <p role="status">
              Autorización retirada. Se cerró el acceso del lector.
            </p>
          )}
          {state?.enabled ? (
            <AuthorizeSchoolReader />
          ) : (
            <p>
              {state
                ? "El alta escolar requiere un piloto habilitado y una cuenta adulta con el correo verificado."
                : "El servicio de autorizaciones no está disponible en este momento."}
            </p>
          )}
          <p>
            Consultas de privacidad.{" "}
            <a href={schoolPrivacyLink("Permiso escolar de LeeContigo")}>
              {schoolPrivacyEmail}
            </a>
          </p>
          <h2>Mis autorizaciones escolares</h2>
          {state?.records.map((item) => (
            <section
              key={item.id}
              className={styles.record}
              aria-label={`Autorización de ${item.alias}`}
            >
              <h3>{item.alias}</h3>
              <p>
                {item.schoolName}
                {item.groupName && ` · ${item.groupName}`}
              </p>
              <p>
                Otorgada el {date.format(item.acceptedAt)} · {item.version}
              </p>
              {item.revokedAt !== null && (
                <p>Cerrada el {date.format(item.revokedAt)}</p>
              )}
              <a
                href={
                  "/cuenta/consentimiento-escolar/expediente?perfil=" +
                  encodeURIComponent(item.id)
                }
              >
                Descargar expediente privado (JSON)
              </a>
              {item.revokedAt === null && <WithdrawSchoolReader id={item.id} />}
            </section>
          ))}
          {state?.records.length === 0 && (
            <p>Aquí aparecerán las autorizaciones que otorgues.</p>
          )}
        </section>
      </div>
    </article>
  );
}
