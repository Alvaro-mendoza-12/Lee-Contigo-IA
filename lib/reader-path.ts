import {
  pathwayCatalog,
  skillNames,
  stageSkills,
} from "../servidor-cuentas/pathway-catalog.mjs";
import {
  firstTry,
  practiceMode,
} from "../servidor-cuentas/pathway-evidence.mjs";
import type { Stage } from "./learning";
import type { Skill, Support } from "./weekly-plan";

export type PathSkill = keyof typeof skillNames;
export type Mode = "modelo" | "practica" | "reto";
export type CatalogItem = (typeof pathwayCatalog)[number] & {
  choices: string[];
};
export type Evidence = {
  key: string | null;
  completedAt: number | null;
  attempts: number;
  understood: number;
  answers?: ReadingAnswerTrace | null;
};
export type ReadingAnswerTrace = {
  question: string;
  first: string | null;
  retry: string | null;
  expected: string;
  coach: string | null;
  focus?: keyof typeof practicePatterns | null;
};
export type PathReport = {
  alias: string;
  level: Stage;
  editable: boolean;
  weekId: string;
  groupName?: string | null;
  preferences: {
    interest: string | null;
    focus: string | null;
    ageBand: string | null;
  };
  minutes: number | null;
  target: number | null;
  observation: { week: string; skill: Skill; support: Support } | null;
  history: PathHistoryRow[];
  evidence: Evidence[];
  assigned: string[];
  withdrawn: string[];
  followUps?: FollowUpReading[];
  readAt?: number;
};
export type PathHistoryRow = Evidence & {
  id: string;
  title: string;
  opensAt?: number | null;
};
export type FollowUpReading = Evidence & {
  id: string;
  title: string;
  opensAt: number;
  available: number;
  baselineTitle: string;
  baselineCompletedAt: number;
  baselineAttempts: number;
  baselineUnderstood: number;
  baselineSupport?: Support | null;
  followUpSupport?: Support | null;
  baselineLocationSupport?: Support | null;
  followUpLocationSupport?: Support | null;
};
const readingDay = new Intl.DateTimeFormat("es-PE", {
  weekday: "long",
  day: "numeric",
  month: "long",
  timeZone: "America/Lima",
});
export const readingDate = (timestamp: number) => readingDay.format(timestamp);
export const skillTitle = (skill: string) => skillNames[skill as PathSkill];
const catalog = new Map(pathwayCatalog.map((item) => [item.key, item]));
const limaDay = new Intl.DateTimeFormat("es-PE", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "America/Lima",
});

export const teaching = {
  sonidos: {
    cue: "Pronuncien dos palabras en voz alta y marquen con una palmada su primera sílaba.",
    check:
      "En otra frase, pídele que encuentre una palabra que empiece igual y diga qué sonido comparte.",
  },
  secuencia: {
    cue: "Elijan tres acciones y represéntenlas con dibujos en el orden del texto.",
    check:
      "Con otro cuento, pídele que ordene tres acciones y señale una palabra que le ayudó, como «antes» o «después».",
  },
  literal: {
    cue: "Lean la pregunta, busquen su palabra clave y señalen la frase que da el dato.",
    check:
      "En un texto nuevo, pídele que encuentre la respuesta y muestre dónde la leyó.",
  },
  vocabulario: {
    cue: "Relean la frase con la palabra y la siguiente. Prueben una palabra conocida en su lugar.",
    check:
      "En un texto nuevo, pídele que explique una palabra y señale qué frase le dio la pista.",
  },
  idea: {
    cue: "Pregunten de quién o de qué se habla y qué dice el texto sobre eso. Comparen una idea que abarca el texto con un detalle.",
    check:
      "En otro texto breve, pídele que diga en una frase de qué trata y elija un detalle que respalde esa idea.",
  },
  evidencia: {
    cue: "Lean dos explicaciones. Busquen en el texto una frase o un dato que permita elegir entre ellas.",
    check:
      "Con otro texto, pídele que justifique su explicación y señale el dato o la frase antes de ofrecerle una pista.",
  },
  perspectiva: {
    cue: "Anoten qué pensaba cada personaje y señalen qué parte del texto lo muestra.",
    check:
      "En otro relato, pídele que explique por qué dos personajes ven la misma situación de forma distinta.",
  },
  inferencia: {
    cue: "Lean dos pistas, piensen qué explicación encaja con ambas y nombren qué parte tuvieron que deducir.",
    check:
      "Con otro texto, pídele que deduzca qué ocurrió y señale dos detalles que apoyan su explicación.",
  },
} satisfies Record<PathSkill, { cue: string; check: string }>;

export const outcome = (row: Evidence) =>
  row.completedAt === null
    ? row.attempts
      ? "En práctica con pista"
      : "Pendiente"
    : !row.understood
      ? "Para conversar"
      : row.attempts === 1
        ? "Al primer intento"
        : "Con pista";

type RecentAnswer = { item: CatalogItem; result: Evidence; day: string };

const practicePatterns = {
  elemento_cercano: {
    finding:
      "Eligió un elemento cercano en el texto cuando la pregunta pedía explicar qué significaba una palabra.",
    cue: "Tapen la palabra y lean lo que hay alrededor. Prueben dos palabras en ese lugar y expliquen cuál conserva el sentido.",
  },
  detalle_aislado: {
    finding:
      "Eligió un detalle del texto cuando la pregunta pedía una idea que reuniera varios datos.",
    cue: "Elijan dos detalles y pregúntense qué tienen en común. Usen esa relación para escribir un título nuevo.",
  },
};

function repeatedChoice(recent: RecentAnswer[]) {
  const focus = recent[0]?.result.answers?.focus;
  if (!focus || !Object.hasOwn(practicePatterns, focus)) return null;
  const count = recent.filter(
    ({ result }) => result.answers?.focus === focus,
  ).length;
  return count >= 2 ? { ...practicePatterns[focus], count } : null;
}

function followUp(recent: RecentAnswer[]) {
  const latest = recent[0];
  if (!latest) return null;
  const earlier = recent.find(
    ({ item, day }) => item.mode === latest.item.mode && day !== latest.day,
  );
  return earlier ? { earlier, latest } : null;
}

export function individualPath(report: PathReport) {
  const skills = stageSkills[report.level];
  const assessed = (skill: PathSkill) => {
    const distinct = new Map<string, RecentAnswer>();
    for (const result of report.evidence) {
      if (
        !result.key ||
        result.completedAt === null ||
        distinct.has(result.key)
      )
        continue;
      const item = catalog.get(result.key);
      if (!item || item.skill !== skill) continue;
      distinct.set(result.key, {
        item,
        result,
        day: limaDay.format(result.completedAt),
      });
      if (distinct.size === 3) break;
    }
    const recent = [...distinct.values()];
    const alone = recent.filter(({ result }) => firstTry(result)).length;
    const withHint = recent.filter(
      ({ result }) => result.understood && result.attempts > 1,
    ).length;
    const review = recent.length - alone - withHint;
    const mode: Mode = practiceMode(recent.map(({ result }) => result));
    return {
      skill,
      recent,
      alone,
      withHint,
      review,
      mode,
      followUp: followUp(recent),
      repeatedChoice: repeatedChoice(recent),
    };
  };
  const signals = skills.map((skill) => assessed(skill as PathSkill));
  const eligible = (skill: string, mode: Mode) =>
    pathwayCatalog.filter(
      (a) =>
        a.skill === skill &&
        !report.assigned.includes(a.key) &&
        !report.withdrawn.includes(a.key) &&
        (mode === "reto" || a.mode !== "reto"),
    );
  const explicit = signals.find((s) => s.skill === report.preferences.focus);
  const needsSupport = signals.find((s) => s.mode === "modelo");
  const byInterest = signals.find((s) =>
    eligible(s.skill, s.mode).some(
      (a) => a.topic === report.preferences.interest,
    ),
  );
  const signal =
    explicit ??
    needsSupport ??
    signals.find(
      (s) => s.mode === "reto" && eligible(s.skill, s.mode).length,
    ) ??
    byInterest ??
    signals.find((s) => eligible(s.skill, s.mode).length) ??
    signals[0];
  const candidates = eligible(signal.skill, signal.mode);
  const next =
    [...candidates].sort(
      (a, b) =>
        Number(b.mode === signal.mode) - Number(a.mode === signal.mode) ||
        Number(b.topic === report.preferences.interest) -
          Number(a.topic === report.preferences.interest),
    )[0] ?? null;
  const basis =
    signal.recent.length < 2
      ? (signal.recent.length === 0
          ? "Todavía no hay respuestas recientes para esta habilidad."
          : "Solo hay una lectura reciente para esta habilidad.") +
        " Una lectura nueva permitirá observar cómo responde."
      : signal.mode === "modelo"
        ? "En las dos lecturas más recientes necesitó una pista o quedó una pregunta por conversar. Conviene resolver un ejemplo juntos."
        : signal.mode === "reto"
          ? "Resolvió al primer intento las dos últimas preguntas de esta habilidad. Una tarea distinta permite observar si aplica lo aprendido."
          : "Las respuestas recientes son variadas. Propón otra lectura de esta habilidad antes de ajustar la dificultad.";
  const age = report.preferences.ageBand;
  const support =
    age === "6-7"
      ? "Por turnos, lean una frase y representen la idea con un gesto."
      : age === "10-12"
        ? "Invita al lector a explicar su elección y a hacer una pregunta propia."
        : "Ofrece releer la frase clave y contarla con sus propias palabras.";
  return {
    signals,
    signal,
    next,
    basis,
    support,
    teaching: teaching[signal.skill],
  };
}
