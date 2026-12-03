import assert from "node:assert/strict";
import { test } from "node:test";
import { DatabaseSync } from "node:sqlite";
import {
  initializeWeeklyReading,
  readingWeek,
  weeklyReading,
} from "../servidor-cuentas/weekly-reading.mjs";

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
    "PRAGMA foreign_keys=ON; CREATE TABLE learning_profiles(id TEXT PRIMARY KEY); CREATE TABLE learning_tasks(profile_id TEXT,completed_at INTEGER,attempts INTEGER,understood INTEGER); INSERT INTO learning_profiles VALUES('uno'),('dos')",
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
  const insert = db.prepare("INSERT INTO learning_tasks VALUES(?,?,?,?)");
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
