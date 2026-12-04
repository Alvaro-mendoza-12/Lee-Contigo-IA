import Link from "next/link";
import { supportEmail, supportLink } from "@/lib/support";
import styles from "../panel/panel.module.css";

export const metadata = { title: "Centro de ayuda" };
const topics = [
  {
    title: "Entrar con un código de estudiante",
    text: "En la entrada de estudiantes escribe el código que creó tu adulto. Si ya lo usaste en otro equipo o dejó de funcionar, pide uno nuevo. Tu adulto puede volver a crearlo desde tu perfil.",
    href: "/aprender",
    link: "Abrir la entrada de estudiantes",
  },
  {
    title: "Invitar a una persona al colegio o a la familia",
    text: "El titular prepara la invitación con el correo de la persona adulta en su panel y comparte el código por un canal privado. La persona invitada crea o abre su cuenta con ese correo, confirma el buzón y acepta el código en su panel.",
    href: "/panel",
    link: "Abrir mi panel",
  },
  {
    title: "Acompañar una lectura en casa",
    text: "Escoge una actividad breve. Después, pide al lector que te muestre la frase que le dio una pista. En la ruta individual puedes consultar las respuestas y anotar los minutos que observaste.",
    href: "/muestra/ruta",
    link: "Practicar con un ejemplo",
  },
  {
    title: "Preparar materiales y revisar un grupo",
    text: "En el aula puedes adjuntar un fragmento autorizado, revisar su texto, preparar la pregunta y asignarlo al grupo. Usa el filtro de tareas pendientes para decidir a quién acompañar.",
    href: "/acceso",
    link: "Ir a mi espacio de trabajo",
  },
  {
    title: "Recuperar la cuenta o cerrar otras sesiones",
    text: "Si olvidaste la contraseña, abre el formulario de recuperación y sigue las indicaciones de tu cuenta. Si tienes la sesión abierta, en tu perfil puedes cerrar los accesos de tus otros dispositivos.",
    href: "/cuenta?accion=recuperar",
    link: "Abrir mi cuenta",
  },
  {
    title: "Consultar plazas y condiciones de la beta",
    text: "Cada lector activo ocupa una plaza. El titular puede revisar la capacidad de su espacio. En la beta los planes muestran precios de referencia y el botón de pago está deshabilitado.",
    href: "/planes",
    link: "Consultar los planes",
  },
];
export default function Help() {
  return (
    <article className={styles.page}>
      <header className={styles.header}>
        <h1>Centro de ayuda</h1>
        <p>
          Encuentra tu próximo paso para leer, acompañar o administrar un
          espacio.
        </p>
      </header>
      <section className={styles.card}>
        <h2>Cuenta, lectura y aula</h2>
        {topics.map((t) => (
          <details key={t.href}>
            <summary>{t.title}</summary>
            <p>{t.text}</p>
            <Link href={t.href}>{t.link}</Link>
          </details>
        ))}
      </section>
      <section className={styles.card}>
        <h2>Contactar con el equipo</h2>
        <p>
          Las personas adultas pueden escribir al soporte de LeeContigo.
          Describe la pantalla y el paso que intentaste. Omite nombres de
          menores, materiales privados, códigos y contraseñas.
        </p>
        <a href={supportLink("Ayuda con LeeContigo")}>{supportEmail}</a>
      </section>
    </article>
  );
}
