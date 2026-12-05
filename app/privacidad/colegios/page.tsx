import Link from "next/link";
import { schoolPrivacyEmail, schoolPrivacyLink } from "@/lib/support";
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
      <p>Durante la beta pública, el aula escolar admite perfiles ficticios.</p>
      <h2>Antes de autorizar</h2>
      <p>
        El piloto se habilita por centro. El colegio informa quiénes gestionan
        los datos, para qué se usan, dónde se guardan, durante cuánto tiempo y
        cómo ejercer tus derechos.
      </p>
      <ol>
        <li>
          La persona adulta coordina la revisión por el canal privado que indica
          el colegio.
        </li>
        <li>
          El equipo comprueba su identidad y que ejerce la patria potestad o
          tutela. Si todo está en orden, le entrega un código personal de un
          solo uso.
        </li>
        <li>
          La persona adulta entra con su correo confirmado, revisa el colegio y
          el grupo y decide si autoriza.
        </li>
      </ol>
      <h2>Qué se guarda y quién puede verlo</h2>
      <p>
        El perfil guarda un alias, la etapa lectora, las actividades y su
        progreso, incluidas las opciones elegidas en las preguntas y el apoyo
        que observó el docente. El titular del colegio organiza las plazas. Un
        docente autorizado puede ver las actividades y observaciones de sus
        propios grupos. Los borradores del taller se quedan en la página. La
        constancia de autorización queda vinculada a la cuenta adulta que la
        otorgó. Usa un apodo y mantén fuera del aula el nombre completo, los
        documentos, las fotos, las direcciones y los datos de contacto del
        menor.
      </p>
      <h2>Consultar o retirar el permiso</h2>
      <p>
        Desde tu cuenta adulta puedes descargar el expediente o retirar la
        autorización. La retirada cierra el acceso del lector a sus actividades
        y bloquea su uso en el aula. Para rectificar o solicitar la supresión,
        contacta al centro o escribe a{" "}
        <a
          href={schoolPrivacyLink("Privacidad del aula escolar de LeeContigo")}
        >
          {schoolPrivacyEmail}
        </a>
        . En el primer correo indica el colegio y el motivo. Reserva los
        documentos, códigos y datos del menor para el canal privado designado.
      </p>
      <p>Versión del aviso {schoolConsentVersion}.</p>
      <Link className="button" href="/cuenta/consentimiento-escolar">
        Mis permisos escolares
      </Link>
    </article>
  );
}
