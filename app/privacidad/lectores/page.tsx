import Link from "next/link";
import { supportEmail, supportLink } from "@/lib/support";
import { parentConsentVersion } from "@/servidor-cuentas/parent-consent-policy.mjs";
import styles from "../privacy.module.css";

export const metadata = { title: "Permiso para un perfil lector" };

export default function ReaderPrivacy() {
  const controller = process.env.LEECONTIGO_PRIVACY_CONTROLLER_NAME?.trim();
  const address = process.env.LEECONTIGO_PRIVACY_CONTROLLER_ADDRESS?.trim();

  return (
    <article className="container legal-page">
      <Link href="/privacidad">Volver a privacidad y uso de IA</Link>
      <h1 id="consentimiento-parental">Permiso para un perfil lector</h1>
      <p className="legal-lead">
        Si tienes entre 6 y 12 años, tu madre, padre o tutor legal decide si
        puedes tener un perfil real. Tu adulto puede preparar lecturas y ver
        cómo te fue con las actividades.
      </p>

      <section className={styles.simple} aria-labelledby="reader-demo">
        <h2 id="reader-demo">En la demostración usamos datos inventados</h2>
        <p>
          Los perfiles de prueba se pueden crear con un alias ficticio. El alta
          de lectores reales solo se ofrece a hogares en un piloto autorizado.
          Los colegios participan con perfiles ficticios.
        </p>
      </section>

      <h2>Quién da el permiso</h2>
      <p>
        La persona que ejerce la patria potestad o tutela lee este aviso y elige
        si autoriza el perfil. Antes de emitir el código de un solo uso, el
        equipo comprueba por un canal privado la identidad y la facultad para
        autorizar. Para usarlo, esa persona entra con su cuenta adulta y su
        correo confirmado. La plataforma registra cuándo aceptó y qué versión de
        este aviso leyó.
      </p>
      <p>Puedes mantener tu cuenta adulta y usar los perfiles de prueba.</p>

      <h2>Qué guarda el aula</h2>
      <p>
        Usa un alias que permita reconocer el perfil en casa. El aula guarda el
        nivel de lectura y, a medida que se usa, las actividades asignadas, el
        avance, las opciones que eligió en las preguntas, las metas y el apoyo
        que su acompañante observó en las actividades. La persona adulta que
        autorizó el perfil puede consultarlos para preparar y acompañar las
        lecturas. Los borradores del taller se quedan en la página. Mantén fuera
        del perfil el nombre completo, el documento de identidad, la dirección,
        las fotos y los datos de salud.
      </p>

      <h2>Cómo retirar el permiso</h2>
      <p>
        El titular adulto puede retirar el permiso desde el aula. El perfil
        quedará archivado y se cerrará el acceso del lector. Puedes solicitar
        acceso, corrección o eliminación de sus datos por el canal privado de
        LeeContigo. Escribe primero sin adjuntar documentos ni expedientes.
      </p>
      {controller && address && (
        <p>
          Responsable del tratamiento <strong>{controller}</strong>, con
          domicilio en {address}.
        </p>
      )}
      <p>
        Para consultas, escribe a{" "}
        <a href={supportLink("Permiso para un perfil lector de LeeContigo")}>
          {supportEmail}
        </a>
        .
      </p>
      <p>Versión del aviso {parentConsentVersion}.</p>
    </article>
  );
}
