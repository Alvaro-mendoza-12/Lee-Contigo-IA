import Link from "next/link";
import { supportEmail, supportLink } from "@/lib/support";

export const metadata = { title: "Condiciones de la beta de LeeContigo" };

export default function BetaTerms() {
  return (
    <article className="container legal-page">
      <h1>Condiciones de la beta de LeeContigo</h1>
      <p>
        Esta versión permite explorar la lectura acompañada y probar espacios
        familiares y escolares con perfiles ficticios. La biblioteca y el
        recorrido están abiertos. Las cuentas de acompañante se reservan a
        personas adultas invitadas.
      </p>
      <h2>Participación en el piloto</h2>
      <p>
        El equipo acuerda con la persona titular las plazas y la fecha de
        cierre. El titular organiza el acceso de los adultos y retira las
        invitaciones o membresías que ya no correspondan. El panel muestra la
        vigencia y la capacidad concedida. Los precios son orientativos, el pago
        está deshabilitado y las plazas de prueba son gratuitas.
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
