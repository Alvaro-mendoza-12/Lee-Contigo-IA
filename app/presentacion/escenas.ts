import offers from "@/servidor-cuentas/offers.json";
import limits from "@/servidor-cuentas/plan-limits.json";
import {
  schoolOffers,
  schoolPriceMinor,
} from "@/servidor-cuentas/school-pricing.mjs";

const { monthly, annual } = schoolOffers(offers);
const money = new Intl.NumberFormat("es-PE", {
  style: "currency",
  currency: annual.currency,
});
const schoolPrice = (minor: number) => money.format(minor / 100);

export type Escena = {
  menu: string;
  title: string;
  actor: string;
  evidence: string;
  question: string;
  options: [string, string];
  replies: [string, string];
  href: string;
  link: string;
};

export const escenas: Escena[] = [
  {
    menu: "Presentación",
    title: "Una historia, dos maneras de acompañar",
    actor: "Familia y escuela",
    evidence:
      "Río practica vocabulario. Su familia quiere saber qué conversar en casa y su docente necesita decidir qué lectura preparar para mañana.",
    question: "¿Desde dónde quieres mirar esta lectura?",
    options: ["Desde casa", "Desde el aula"],
    replies: [
      "En casa se puede releer una frase con Río y preguntarle qué palabra le dio la pista.",
      "En clase se puede reutilizar la misma pregunta con el grupo y revisar quién necesita otro ejemplo.",
    ],
    href: "/recorrido",
    link: "Conocer el caso de Río",
  },
  {
    menu: "Acceso",
    title: "Cada persona entra por su puerta",
    actor: "Cuenta adulta y entrada infantil",
    evidence:
      "La dirección invita a la docente al espacio del colegio. Río recibe de una persona adulta un código temporal de estudiante.",
    question: "Elige la entrada que quieres explicar.",
    options: ["La de Río", "La de la docente"],
    replies: [
      "Río entra con un código de un solo uso. El adulto lo genera desde el perfil del lector.",
      "La docente crea o abre su cuenta adulta y acepta la invitación al espacio.",
    ],
    href: "/acceso",
    link: "Ver las opciones de acceso",
  },
  {
    menu: "Estudiante",
    title: "Una actividad que Río puede encontrar solo",
    actor: "Estudiante",
    evidence:
      "En su sesión, Río ve la lectura que le asignaron. Puede seguir a su ritmo. Su identidad de ejemplo es un alias.",
    question: "¿Qué le mostrarías primero?",
    options: ["Su lectura asignada", "La biblioteca abierta"],
    replies: [
      "En la sesión privada abre su actividad pendiente. El acceso pide un código emitido por el adulto.",
      "La biblioteca ilustrada se abre con una sesión adulta o con el código que entrega la persona que acompaña.",
    ],
    href: "/aprender",
    link: "Ver la entrada de estudiante",
  },
  {
    menu: "Lectura",
    title: "Leer «La semilla viajera»",
    actor: "Estudiante",
    evidence:
      "Nico encuentra una semilla y aprende a cuidarla. Abre el cuento completo con sus ilustraciones o ensaya aquí la conversación.",
    question: "Cuando la planta todavía no asoma, ¿qué observarías?",
    options: ["La tierra y el agua", "Solo el tamaño del tallo"],
    replies: [
      "Mira la tierra e imagina qué ocurre bajo la superficie. Luego busca en el cuento un detalle que apoye tu idea.",
      "Antes de que asome el tallo puedes observar el suelo. Relee qué hizo Nico para cuidar su semilla.",
    ],
    href: "/leer/semilla-viajera",
    link: "Abrir el cuento completo",
  },
  {
    menu: "Adaptación",
    title: "Elegir la práctica siguiente",
    actor: "Adulto acompañante",
    evidence:
      "En una actividad ficticia, Río necesitó una pista para entender «sendero». El adulto puede volver a practicar vocabulario en un texto diferente.",
    question: "¿Qué evidencia tienes hoy?",
    options: ["Usó una pista", "Explicó otra palabra sin ayuda"],
    replies: [
      "Ofrece otro ejemplo breve y pregúntale qué parte del texto le ayudó.",
      "Prueba con un fragmento nuevo y pídele justificar su respuesta. El adulto revisa cómo le fue antes de ajustar la ruta.",
    ],
    href: "/muestra/ruta",
    link: "Probar una ruta con datos ficticios",
  },
  {
    menu: "Progreso",
    title: "Leer lo que sí muestra un resultado",
    actor: "Seguimiento individual",
    evidence:
      "En el ejemplo, Río completó tres actividades. Una pregunta salió al primer intento y dos después de una pista.",
    question: "¿Qué quieres consultar?",
    options: ["El resultado observado", "La próxima observación"],
    replies: [
      "Una de tres al primer intento. En dos fue útil volver al texto con una pista.",
      "Invítalo a explicar una palabra nueva con sus propias palabras. Una muestra de tres actividades no permite estimar su nivel general.",
    ],
    href: "/muestra?etapa=fluidez",
    link: "Probar el informe de una respuesta",
  },
  {
    menu: "Familia",
    title: "Llevar una pista a la conversación en casa",
    actor: "Familia",
    evidence:
      "El hogar ficticio tiene dos lectores. La persona adulta observa cómo respondió cada uno y decide la siguiente lectura por separado.",
    question: "¿Qué se puede anotar después de leer?",
    options: ["Una frase que explicó", "La meta de la semana"],
    replies: [
      "«Río dijo que sendero era un camino porque casi no se veía entre las hojas». Es una observación de esta actividad.",
      "Acordar dos sesiones cortas y revisar al final de la semana cuántas completaron.",
    ],
    href: "/recorrido#familia",
    link: "Ver el ejemplo para familias",
  },
  {
    menu: "Docencia",
    title: "Preparar una vez y reutilizar la lectura",
    actor: "Docente",
    evidence:
      "La docente de Colibrí prepara un fragmento autorizado con una pregunta y una pista para su grupo. La siguiente semana puede reutilizarlo.",
    question: "¿Qué cambio quieres evaluar?",
    options: ["Tiempo de preparación", "Uso de las pistas"],
    replies: [
      "Cronometra preparar y asignar una actividad nueva y otra equivalente que reutilice material. Incluye el tiempo de revisión.",
      "Compara finalizaciones al primer intento y después de una pista en la misma actividad. Revisa un caso antes de cambiar la enseñanza.",
    ],
    href: "/recorrido#colegio",
    link: "Abrir el ejemplo de aula",
  },
  {
    menu: "Institución",
    title: "Saber quién puede trabajar en cada grupo",
    actor: "Administración escolar",
    evidence:
      "El colegio ficticio tiene un grupo Colibrí y una docente responsable. La dirección puede transferir su grupo o retirarle el acceso.",
    question: "¿Qué cambia esta semana?",
    options: ["Cambió la docente", "Llegó un nuevo grupo"],
    replies: [
      "La dirección reasigna el grupo y comprueba el acceso de la nueva docente. El historial permanece en su espacio.",
      "La dirección crea el grupo y asigna una docente invitada. Los permisos se comprueban dentro de la institución.",
    ],
    href: "/colegios",
    link: "Ver la incorporación de colegios",
  },
  {
    menu: "Licencias",
    title: "Contar plazas y comprobar la vigencia",
    actor: "Dirección y operador",
    evidence:
      "Un colegio de ejemplo tiene 18 de 25 plazas ocupadas. Los perfiles archivados liberan plaza y la concesión gratuita tiene fecha de fin.",
    question: "¿Cuál es la próxima decisión?",
    options: ["Incorporar a siete lectores", "Incorporar a ocho lectores"],
    replies: [
      "18 + 7 = 25. El grupo cabe si sigue vigente la concesión y las plazas continúan libres.",
      "18 + 8 = 26. Falta una plaza. Comprueba con el operador la capacidad autorizada antes de incorporar al grupo.",
    ],
    href: "/panel",
    link: "Abrir mi espacio autorizado",
  },
  {
    menu: "Planes",
    title: "Calcular el precio que se desea validar",
    actor: "Equipo comprador",
    evidence: `El precio de referencia en Perú empieza en ${schoolPrice(monthly.unitPriceMinor)} por lector al mes. El colegio puede ensayar durante ${limits.schoolTrial.days / 7} semanas con hasta ${limits.schoolTrial.seats} lectores ficticios.`,
    question: "¿Cuánto supondría el plan escolar?",
    options: ["50 plazas", "100 plazas"],
    replies: [
      `Para 50 plazas, ${schoolPrice(schoolPriceMinor(monthly, 50))} al mes o ${schoolPrice(schoolPriceMinor(annual, 50))} por el año lectivo completo.`,
      `Para 100 plazas, ${schoolPrice(schoolPriceMinor(monthly, 100))} al mes o ${schoolPrice(schoolPriceMinor(annual, 100))} por el año lectivo completo.`,
    ],
    href: "/planes",
    link: "Comparar todos los planes",
  },
  {
    menu: "Valor",
    title: "Decidir con evidencia al terminar el piloto",
    actor: "Familia y dirección",
    evidence:
      "El piloto debe comprobar si los adultos repiten la rutina, reutilizan una actividad y pueden elegir qué practicar. El ahorro y la mejora educativa todavía requieren medición.",
    question: "¿Qué compararías al cierre?",
    options: ["Utilidad para el adulto", "Aprendizaje en textos nuevos"],
    replies: [
      "Mide tiempo de preparación, retorno en la cuarta semana y plazas utilizadas. Registra también abandonos y motivos.",
      "Usa un texto equivalente que aún no conozca y una pauta común. La frecuencia de uso por sí sola no demuestra una mejora atribuible al producto.",
    ],
    href: "/planes",
    link: "Consultar las condiciones del piloto",
  },
];
