import assert from "node:assert/strict";
import { test } from "node:test";
import { DatabaseSync } from "node:sqlite";
import {
  recentPractice,
  observedConversation,
  weeklySkills,
  workshopObservations,
  type WeeklyReport,
  type ReadingWeek,
} from "../lib/weekly-plan.ts";
import {
  initializeWeeklyReading,
  readingWeek,
  weeklyReading,
} from "../servidor-cuentas/weekly-reading.mjs";

function sampleWeek(
  id: string,
  alone = 0,
  hinted = 0,
  review = 0,
): ReadingWeek {
  return { id, alone, hinted, review, target: null, observations: [] };
}
function sampleReport(...weeks: ReadingWeek[]): WeeklyReport {
  return { alias: "Nube", level: "fluidez", editable: true, weeks };
}

test("una dificultad anterior deja de determinar la práctica tras varias respuestas recientes al primer intento", () => {
  const recent = sampleWeek("2026-11-30", 3);
  const prior = sampleWeek("2026-11-23", 0, 1, 2);
  prior.observations.push({ skill: "evidencia", support: "juntos" });
  const report = sampleReport(sampleWeek("2026-12-07"), recent, prior);
  const practice = recentPractice(report);
  assert.match(practice.evidence, /3 al primer intento, 0 con pista/);
  assert.ok(practice.activity.includes(weeklySkills.vocabulario.independent));
  const observed = observedConversation(report);
  assert.equal(observed?.activity, weeklySkills.evidencia.together);
  prior.observations = [];
  assert.deepEqual(recentPractice(report), practice);
  assert.equal(observedConversation(report), null);
});
test("cero o una actividad en la última semana con práctica invitan a observar otra lectura", () => {
  const empty = recentPractice(sampleReport(sampleWeek("2026-12-07")));
  assert.match(empty.evidence, /Todavía no hay/);
  const one = recentPractice(
    sampleReport(
      sampleWeek("2026-12-07", 0, 1),
      sampleWeek("2026-11-30", 0, 0, 6),
    ),
  );
  assert.match(one.evidence, /Solo hay una actividad/);
  assert.equal(one.activity, empty.activity);
});
test("las pistas recientes proponen apoyo y los resultados mixtos invitan a comparar dos textos", () => {
  const helped = recentPractice(
    sampleReport(sampleWeek("2026-12-07", 1, 2, 1)),
  );
  assert.ok(helped.activity.includes(weeklySkills.vocabulario.together));
  const mixed = recentPractice(sampleReport(sampleWeek("2026-12-07", 1, 0, 1)));
  assert.match(mixed.activity, /Comparen qué frase/);
});

test("cada habilidad del taller compara sus últimas dos observaciones sin sustituir la guía de lectura", () => {
  const current = sampleWeek("2026-12-07");
  current.observations.push({ skill: "problemas", support: "en_proceso" });
  current.observations.push({ skill: "escritura", support: "independiente" });
  const previous = sampleWeek("2026-11-30");
  previous.observations.push({ skill: "escritura", support: "juntos" });
  previous.observations.push({ skill: "vocabulario", support: "juntos" });
  const report = sampleReport(current, previous, sampleWeek("2026-11-23"));
  const [writing, spelling, problems] = workshopObservations(report);
  assert.equal(observedConversation(report)?.label, weeklySkills.vocabulario.label);
  assert.deepEqual(writing.latest, { weekId: current.id, support: "independiente" });
  assert.deepEqual(writing.previous, { weekId: previous.id, support: "juntos" });
  assert.equal(writing.next, weeklySkills.escritura.independent);
  assert.equal(spelling.latest, undefined);
  assert.deepEqual(problems.latest, { weekId: current.id, support: "en_proceso" });
  assert.equal(problems.next, weeklySkills.problemas.together);
});

test("la semana del piloto cambia el lunes a medianoche de Lima, incluso al cambiar de año", () => {
  assert.equal(
    readingWeek(Date.parse("2027-01-04T04:59:59Z")).id,
    "2026-12-28",
  );
  assert.equal(
    readingWeek(Date.parse("2027-01-04T05:00:00Z")).id,
    "2027-01-04",
  );
});
test("el plan conserva las semanas previas y separa las observaciones de los intentos", (t) => {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  db.exec(
    "PRAGMA foreign_keys=ON; CREATE TABLE learning_profiles(id TEXT PRIMARY KEY); CREATE TABLE learning_materials(id TEXT PRIMARY KEY,format TEXT); CREATE TABLE learning_tasks(profile_id TEXT,completed_at INTEGER,attempts INTEGER,understood INTEGER,material_id TEXT REFERENCES learning_materials(id)); INSERT INTO learning_materials VALUES('cuento',NULL); INSERT INTO learning_profiles VALUES('uno'),('dos')",
  );
  initializeWeeklyReading(db);
  const profile = {
    id: "uno",
    alias: "Colibrí",
    level: "fluidez",
    archived: false,
  };
  const time = Date.parse("2027-01-04T05:00:00Z");
  const opts = { weekId: "2027-01-04", part: "target", target: 2 };
  weeklyReading(db, time, "weekly-save", profile, true, opts);
  weeklyReading(db, time, "weekly-save", profile, true, {
    ...opts,
    part: "observation",
    skill: "vocabulario",
    support: "juntos",
  });
  const insert = db.prepare("INSERT INTO learning_tasks VALUES(?,?,?,?,'cuento')");
  insert.run("uno", time - 1, 1, 1);
  insert.run("uno", time, 2, 1);
  insert.run("dos", time, 2, 0);
  const result = weeklyReading(db, time, "weekly-report", profile, false, {});
  assert.equal(result.editable, false);
  assert.deepEqual(result.weeks[0], {
    id: "2027-01-04",
    alone: 0,
    hinted: 1,
    review: 0,
    target: 2,
    observations: [{ skill: "vocabulario", support: "juntos" }],
  });
  assert.equal(result.weeks[1].alone, 1);
  assert.throws(
    () => weeklyReading(db, time, "weekly-save", profile, false, opts),
    { status: 403 },
  );
  assert.throws(
    () =>
      weeklyReading(db, time, "weekly-save", profile, true, {
        ...opts,
        weekId: "2026-12-28",
      }),
    { status: 409 },
  );
  weeklyReading(db, time, "weekly-save", profile, true, {
    ...opts,
    target: null,
  });
  assert.equal(
    weeklyReading(db, time, "weekly-report", profile, true, {}).weeks?.[0]
      .target,
    null,
  );
  db.prepare("DELETE FROM learning_profiles WHERE id=?").run("uno");
  assert.equal(
    db.prepare("SELECT COUNT(*) AS n FROM reading_week_observations").get()?.n,
    0,
  );
});
