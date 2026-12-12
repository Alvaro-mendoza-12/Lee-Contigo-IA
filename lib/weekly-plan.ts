import type { Stage, WorkshopAssignment, WorkshopVariant } from "./learning";
import type { WorkshopCriterion } from "./literacy-workshop";

export const weeklySkills = {
  sonidos: {
    label: "Relacionar letras y sonidos",
    question:
      "Busca una palabra del cuento que empiece como «luna». ¿Qué sonido comparten?",
    together:
      "Pronuncien lentamente las dos palabras. Señalen la letra que corresponde al primer sonido y vuelvan a leer la frase.",
    independent:
      "En una frase nueva, invítale a elegir otra pareja de palabras y a explicar qué parte suena igual.",
  },
  vocabulario: {
    label: "Explicar una palabra por el contexto",
    question:
      "¿Qué crees que significa esta palabra? ¿Qué parte del texto te dio una pista?",
    together:
      "Relean la oración y la que sigue. Prueben una palabra conocida en su lugar y comprueben juntos si conserva el sentido.",
    independent:
      "Pídele que use la palabra en otra oración. Vuelvan al texto para comprobar si la nueva oración respeta el significado.",
  },
  evidencia: {
    label: "Justificar una idea con el texto",
    question:
      "¿Cuál de dos explicaciones encaja mejor con lo que leíste? Señala una frase que te haya ayudado.",
    together:
      "Lean las dos explicaciones y busquen una frase para cada una. Conversen sobre cuál tiene más apoyo.",
    independent:
      "Propongan otra interpretación. Invítale a encontrar una frase que la apoye o que le haga cambiar de opinión.",
  },
  escritura: {
    label: "Escribir una explicación",
    question:
      "¿Qué quieres que entienda quien te lee? Señala dónde escribiste la idea y una razón.",
    together:
      "Pídele que diga la idea en voz alta. Escriban juntos una oración y vuelvan al texto para añadir una razón.",
    independent:
      "Propón otro texto. Pídele que escriba una explicación y revise si la razón se entiende al leerla en voz alta.",
  },
  ortografia: {
    label: "Revisar la ortografía",
    question:
      "Encuentra una palabra que revisaste. ¿Qué parte de la frase te ayudó a decidir cómo escribirla?",
    together:
      "Elijan una palabra o regla del ejercicio. Comparen dos formas en una misma frase y comprueben cuál conserva el sentido.",
    independent:
      "Pídele que use la palabra en una frase nueva y explique qué comprobó al releerla.",
  },
  problemas: {
    label: "Resolver y explicar un problema",
    question:
      "¿Qué pide el problema? Explica qué datos usaste y cómo comprobaste el resultado.",
    together:
      "Dibujen o agrupen lo que cuenta el texto. Separen los datos que necesitan y expliquen el primer paso antes de calcular.",
    independent:
      "Cambia un dato y pídele que explique qué cambia en la solución y cómo puede comprobarla.",
  },
} as const;
export type Skill = keyof typeof weeklySkills;
export const readingSkills = ["sonidos", "vocabulario", "evidencia"] as const;
export const workshopSkills = ["escritura", "ortografia", "problemas"] as const;
export const observationLabels = {
  en_proceso: "Sigue practicando",
  juntos: "Lo hizo con ayuda",
  independiente: "Lo hizo por su cuenta",
} as const;
export type Support = keyof typeof observationLabels;
export type WorkshopEvidence = {
  assignmentId: string;
  skill: WorkshopCriterion;
  support: Support;
};
export type ReadingWeek = {
  minutes?: number;
  id: string;
  target: number | null;
  alone: number;
  books?: number;
  hinted: number;
  review: number;
  observations: { skill: Skill; support: Support }[];
};
export type WeeklyReport = {
  alias: string;
  level: Stage;
  editable: boolean;
  weeks: ReadingWeek[];
  /** What the workspace plan includes: history depth and the printable summary. */
  summary?: { weeks: number; printable: boolean };
  workshopAssignments?: WorkshopAssignment[];
  workshopEvidence?: WorkshopEvidence[];
  workshopGroup?: {
    id: string;
    name: string;
    progress: { stage: Stage; variant: WorkshopVariant; assigned: number; completed: number }[];
  } | null;
};
const stageSkill: Record<Stage, Skill> = {
  inicial: "sonidos",
  fluidez: "vocabulario",
  interpretacion: "evidencia",
};

// Recommendations look at the latest four weeks whatever the plan's history
// depth: a longer history is for reviewing, not for choosing today's practice.
export const recommendationWeeks = 4;
const recent = (report: WeeklyReport) =>
  report.weeks.slice(0, recommendationWeeks);

export function recentPractice(report: WeeklyReport) {
  // The service returns this week's results first, followed by earlier weeks.
  const week = recent(report).find((w) => w.alone + w.hinted + w.review > 0);
  const skill = weeklySkills[stageSkill[report.level]];
  const total = week ? week.alone + week.hinted + week.review : 0;
  const base = { label: skill.label, question: skill.question };
  if (!week || total < 2)
    return {
      ...base,
      evidence: week
        ? "Solo hay una actividad terminada en la última semana con práctica. Hace falta otra lectura para comparar."
        : recent(report).some((row) => row.books)
          ? "Hay libros terminados. Las actividades con pregunta aportarán más información sobre la comprensión."
          : "Todavía no hay actividades terminadas en las últimas cuatro semanas.",
      activity:
        "Elijan un pasaje corto de esta etapa y escuchen cómo explica su respuesta.",
    };
  const support = week.hinted + week.review;
  const counts =
    "Semana del " +
    weekLabel(week.id) +
    ". De " +
    total +
    " actividades, " +
    week.alone +
    " al primer intento, " +
    week.hinted +
    " con pista y " +
    week.review +
    " para conversar.";
  if (week.alone > support)
    return {
      ...base,
      evidence: counts,
      activity:
        "Prueben con un texto nuevo de la misma etapa. " + skill.independent,
    };
  if (support > week.alone)
    return {
      ...base,
      evidence: counts,
      activity:
        "Retomen una lectura que mostró una pista o quedó para conversar. " +
        skill.together,
    };
  return {
    ...base,
    evidence: counts,
    activity:
      "Elijan una lectura resuelta al primer intento y otra que mostró una pista. Comparen qué frase ayudó en cada una.",
  };
}

export function observedConversation(report: WeeklyReport) {
  const latest = recent(report)
    .map(({ id, observations }) => ({
      id,
      observations: observations.filter(({ skill }) =>
        readingSkills.some((readingSkill) => readingSkill === skill),
      ),
    }))
    .find((w) => w.observations.length > 0);
  const observation =
    latest?.observations.find((o) => o.support === "en_proceso") ??
    latest?.observations.find((o) => o.support === "juntos") ??
    latest?.observations[0];
  if (!observation || !latest) return null;
  const skill = weeklySkills[observation.skill];
  return {
    label: skill.label,
    week: weekLabel(latest.id),
    support: observation.support,
    activity:
      observation.support === "independiente"
        ? skill.independent
        : skill.together,
  };
}

export function workshopObservations(report: WeeklyReport) {
  return workshopSkills.map((skill) => {
    const definition = weeklySkills[skill];
    const [latest, previous] = recent(report)
      .flatMap(({ id, observations }) =>
        observations
          .filter((entry) => entry.skill === skill)
          .map(({ support }) => ({ weekId: id, support })),
      )
      .slice(0, 2);
    return {
      skill,
      latest,
      previous,
      next:
        latest?.support === "independiente"
          ? definition.independent
          : definition.together,
    };
  });
}
export function weekLabel(id: string) {
  return new Intl.DateTimeFormat("es-PE", {
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  }).format(new Date(id + "T00:00:00Z"));
}
