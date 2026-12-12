import { individualPath, type Evidence } from "./reader-path";
import { pathwayCatalog, stageSkills } from "./pathway-catalog.mjs";
import type { Stage } from "./learning";
export const storage = "leecontigo-aula-local-v2";
export const day = 86400000;
export type Result = Evidence & {
  completedAt: number;
  key: string;
  note: string;
  quote: string;
};
export type Reader = {
  alias: string;
  group: string;
  level: Stage;
  goal: number;
  interest: string;
  focus: string;
  assigned: string[];
  results: Result[];
  notes: Record<string, string>;
  minutes: Record<string, number>;
  marks: Record<string, string>;
};
export type Material = { title: string; passage: string; key: string };
export type Room = {
  readers: Reader[];
  materials: Material[];
  current: number;
};
export function reader(alias: string, group: string, level: Stage): Reader {
  return {
    alias,
    group,
    level,
    goal: 3,
    interest: "",
    focus: "",
    assigned: [],
    results: [],
    notes: {},
    minutes: {},
    marks: {},
  };
}
export function emptyRoom(): Room {
  return {
    readers: [reader("Mi lectura", "Casa", "inicial")],
    current: 0,
    materials: [],
  };
}
export function demoRoom(now: number): Room {
  const readers = [
    reader("Luna", "Colibrí", "inicial"),
    reader("Sol", "Colibrí", "inicial"),
    reader("Río", "Bosque", "fluidez"),
    reader("Nube", "Bosque", "interpretacion"),
  ];
  readers.forEach((r, i) => {
    r.results = pathwayCatalog
      .filter((a) => a.level === r.level)
      .slice(0, 5)
      .map((a, j) => ({
        key: a.key,
        completedAt: now - [0, 1, 7, 10, 15][j] * day,
        attempts: ((i + j) % 2) + 1,
        understood: j === 2 ? 0 : 1,
        quote: "",
        note: "Ejemplo de práctica",
      }));
  });
  return { current: 0, materials: [], readers };
}
export function monday(now: number) {
  const d = new Date(now);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d.getTime();
}
export function recommend(r: Reader, now: number) {
  const evidence = r.results.filter((e) => now - e.completedAt < 28 * day);
  const assigned = Array.from(new Set(evidence.map((e) => e.key)));
  const preferences = {
    interest: r.interest,
    focus: stageSkills[r.level].includes(r.focus) ? r.focus : null,
    ageBand: { inicial: "6-7", fluidez: "8-9", interpretacion: "10-12" }[
      r.level
    ],
  };
  return individualPath({
    alias: r.alias,
    level: r.level,
    editable: true,
    weekId: String(monday(now)),
    preferences,
    minutes: null,
    target: r.goal,
    observation: null,
    history: [],
    evidence,
    assigned,
    withdrawn: [],
  });
}
