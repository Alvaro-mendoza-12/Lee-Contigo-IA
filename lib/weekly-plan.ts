import type { Stage } from "./learning";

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
} as const;
export type Skill = keyof typeof weeklySkills;
export type Support = "juntos" | "independiente";
export type ReadingWeek = {
  id: string;
  target: number | null;
  alone: number;
  hinted: number;
  review: number;
  observations: { skill: Skill; support: Support }[];
};
export type WeeklyReport = {
  alias: string;
  level: Stage;
  editable: boolean;
  weeks: ReadingWeek[];
};
const stageSkill: Record<Stage, Skill> = {
  inicial: "sonidos",
  fluidez: "vocabulario",
  interpretacion: "evidencia",
};

export function nextConversation(report: WeeklyReport) {
  // Start with the latest recorded week. Within one week, revisit a skill practised together.
  const latest = report.weeks.find((w) => w.observations.length > 0);
  const observation =
    latest?.observations.find((o) => o.support === "juntos") ??
    latest?.observations[0];
  const skill = weeklySkills[observation?.skill ?? stageSkill[report.level]];
  return {
    label: skill.label,
    question: skill.question,
    activity:
      observation?.support === "independiente"
        ? skill.independent
        : skill.together,
  };
}
export function weekLabel(id: string) {
  return new Intl.DateTimeFormat("es-PE", {
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  }).format(new Date(id + "T00:00:00Z"));
}
