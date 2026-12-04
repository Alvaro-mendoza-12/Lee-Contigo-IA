import Link from "next/link";
import { supportLink } from "@/lib/support";
import { schoolConsentVersion } from "@/servidor-cuentas/parent-consent-policy.mjs";

export const metadata = { title: "Privacidad y consentimiento escolar" };

export default function SchoolPrivacy() {
  return (
    <article className="container legal-page">
      <Link href="/privacidad">Volver al aviso de privacidad</Link>
      <h1>Privacidad y consentimiento escolar</h1>
      <p className="legal-lead">
        Tu madre, padre o tutor legal decide si puedes tener un perfil de
        lectura en un colegio autorizado. Tu docente puede enviarte lecturas y
        ver cómo te fue.
      </p>
      <h2>Antes de autorizar</h2>
      <p>
        El piloto se habilita por centro. El colegio informa quiénes gestionan
        los datos, para qué se usan, dónde se guardan, durante cuánto tiempo y
        cómo ejercer tus derechos. El equipo comprueba por un canal privado la
        identidad y la facultad de la persona que autoriza, y entrega un código
        personal que se usa una sola vez.
      </p>
      <p>
        La persona adulta entra con el correo confirmado, revisa el nombre del
        colegio y el grupo y decide si autoriza. Si decide esperar, pueden
        seguir usando el aula con un perfil ficticio.
      </p>
      <h2>Qué se guarda y quién puede verlo</h2>
      <p>
        El perfil guarda un alias, la etapa lectora, las actividades y su
        progreso. El titular del colegio organiza las plazas. Un docente
        autorizado puede ver las lecturas de sus propios grupos. La constancia
        de autorización queda vinculada a la cuenta adulta que la otorgó. Usa un
        apodo y mantén fuera del aula el nombre completo, los documentos, las
        fotos, las direcciones y los datos de contacto del menor.
      </p>
      <h2>Consultar o retirar el permiso</h2>
      <p>
        Desde tu cuenta adulta puedes descargar el expediente o retirar la
        autorización. La retirada cierra el acceso del lector a sus actividades
        y bloquea su uso en el aula. Para rectificar o solicitar la supresión,
        contacta al centro o al{" "}
        <a href={supportLink("Privacidad del aula escolar de LeeContigo")}>
          equipo de privacidad
        </a>
        . Escribe primero sin adjuntar documentos.
      </p>
      <p>Versión del aviso {schoolConsentVersion}.</p>
      <Link className="button" href="/cuenta/consentimiento-escolar">
        Mis permisos escolares
      </Link>
    </article>
  );
}
