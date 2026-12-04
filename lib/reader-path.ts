import {
  pathwayCatalog,
  skillNames,
  stageSkills,
} from "../servidor-cuentas/pathway-catalog.mjs";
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
  history: (Evidence & { id: string; title: string })[];
  evidence: Evidence[];
  assigned: string[];
  withdrawn: string[];
};
export const skillTitle = (skill: string) => skillNames[skill as PathSkill];
const catalog = new Map(pathwayCatalog.map((item) => [item.key, item]));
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

export function individualPath(report: PathReport) {
  const skills = stageSkills[report.level];
  const assessed = (skill: string) => {
    const distinct = new Map<string, Evidence>();
    for (const result of report.evidence) {
      if (
        result.completedAt === null ||
        !result.key ||
        catalog.get(result.key)?.skill !== skill ||
        distinct.has(result.key)
      )
        continue;
      distinct.set(result.key, result);
      if (distinct.size === 3) break;
    }
    const recent = [...distinct.values()];
    const alone = recent.filter(
      (row) => row.understood && row.attempts === 1,
    ).length;
    const withHint = recent.filter((row) => row.understood && row.attempts > 1).length;
    const review = recent.length - alone - withHint;
    const mode: Mode =
      withHint + review >= 2
        ? "modelo"
        : alone >= 2 &&
            recent
              .slice(0, 2)
              .every((row) => row.understood && row.attempts === 1)
          ? "reto"
          : "practica";
    return { skill, recent, alone, withHint, review, mode };
  };
  const signals = skills.map(assessed);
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
        ? "En " +
          (signal.withHint + signal.review) +
          " de las últimas " +
          signal.recent.length +
          " lecturas de esta habilidad necesitó una pista o quedó una pregunta por conversar. Conviene modelar un ejemplo."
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
  return { signals, signal, next, basis, support };
}
