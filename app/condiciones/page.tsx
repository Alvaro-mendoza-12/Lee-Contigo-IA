import Link from "next/link";
import { supportEmail, supportLink } from "@/lib/support";
import { registrationPolicies } from "@/servidor-cuentas/registration-policies.mjs";
import limits from "@/servidor-cuentas/plan-limits.json";

export const metadata = { title: "Condiciones de la beta de LeeContigo" };

export default function BetaTerms() {
  return (
    <article className="container legal-page">
      <h1>Condiciones de la beta de LeeContigo</h1>
      <p>Versión {registrationPolicies.termsVersion}.</p>
      <p>
        Esta versión permite explorar la lectura acompañada y probar espacios
        familiares y escolares con perfiles ficticios. La presentación y los
        planes son públicos. Las lecturas y herramientas requieren una sesión.
        Las personas adultas pueden crear una cuenta.
      </p>
      <h2>Planes, plazas y cuotas</h2>
      <p>
        El panel muestra las plazas, la vigencia y el uso. Las cuotas semanales
        se renuevan el lunes a las 00:00 en Lima. Agotar una cuota limita nuevas
        asignaciones o borradores y conserva el historial. La prueba
        institucional dura {limits.schoolTrial.days / 7} semanas para nuevas
        activaciones. Al terminar se aplican las cuotas de {limits.schoolFree.label}.
        El panel muestra la fecha de fin de cada prueba. La persona titular puede
        invitar o retirar a otros adultos. El pago está en demostración.
      </p>
      <h2>Actividades y materiales</h2>
      <p>
        Usa perfiles inventados. Evita cualquier relación entre el alias y un
        menor real. Incluye fragmentos propios o con permiso para ese grupo.
        Antes de asignarlos, revisa la edad, el vocabulario, la pregunta y la
        pista. Un adulto puede retirar un material desde el aula y pedir ayuda
        si encuentra contenido inadecuado.
      </p>
      <p>
        Las pistas y los informes sirven para conversar y elegir una práctica.
        El adulto responsable contrasta las respuestas y decide el nivel. Los
        resultados de una actividad no constituyen una evaluación diagnóstica.
      </p>
      <h2>Acceso, retirada y soporte</h2>
      <p>
        Cierra la sesión al terminar en un equipo compartido. Desde el aula el
        titular puede archivar y eliminar un perfil. Para corregir un correo,
        solicitar la baja de una cuenta o comunicar un incidente, escribe desde
        tu cuenta adulta. Omite contraseñas, códigos, archivos de identidad y
        datos infantiles.
      </p>
      <p>
        <a href={supportLink("Consulta sobre la beta de LeeContigo")}>
          {supportEmail}
        </a>
      </p>
      <p>
        <Link href="/privacidad">
          Consultar privacidad, conservación y derechos
        </Link>
      </p>
    </article>
  );
}
