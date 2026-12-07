import { IdentityError } from "./store.mjs";

// Monday at midnight in Peru (UTC-5). Keep the same week for every adult of the pilot.
const day = 86_400_000;
const limaOffset = 5 * 3_600_000;
const week = 7 * day;
const observationSkills = [
  "sonidos",
  "vocabulario",
  "evidencia",
  "escritura",
  "ortografia",
  "problemas",
];
const observationSupports = ["en_proceso", "juntos", "independiente"];
const choices = (values) => values.map((value) => "'" + value + "'").join(",");

export function readingWeek(timestamp) {
  const local = new Date(timestamp - limaOffset);
  const monday = new Date(
    Date.UTC(
      local.getUTCFullYear(),
      local.getUTCMonth(),
      local.getUTCDate() - ((local.getUTCDay() + 6) % 7),
    ),
  );
  return {
    id: monday.toISOString().slice(0, 10),
    start: monday.getTime() + limaOffset,
  };
}

export function initializeObservedMinutes(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS reading_path_minutes (
    profile_id TEXT NOT NULL REFERENCES learning_profiles(id) ON DELETE CASCADE,
    week_id TEXT NOT NULL,minutes INTEGER NOT NULL CHECK(minutes BETWEEN 1 AND 600),
    PRIMARY KEY(profile_id,week_id)
  ) STRICT;`);
}

function observationTable(name) {
  return `CREATE TABLE IF NOT EXISTS ${name} (
      profile_id TEXT NOT NULL REFERENCES learning_profiles(id) ON DELETE CASCADE,
      week_id TEXT NOT NULL,
      skill TEXT NOT NULL CHECK (skill IN (${choices(observationSkills)})),
      support TEXT NOT NULL CHECK (support IN (${choices(observationSupports)})),
      PRIMARY KEY(profile_id,week_id,skill)
    ) STRICT;`;
}

export function initializeWeeklyReading(db) {
  initializeObservedMinutes(db);
  db.exec(`
    CREATE TABLE IF NOT EXISTS reading_week_targets (
      profile_id TEXT NOT NULL REFERENCES learning_profiles(id) ON DELETE CASCADE,
      week_id TEXT NOT NULL,
      target INTEGER NOT NULL CHECK (target BETWEEN 1 AND 5),
      PRIMARY KEY(profile_id,week_id)
    ) STRICT;
    ${observationTable("reading_week_observations")}
  `);
}

// SQLite requires rebuilding the table to expand CHECK constraints. The caller
// wraps this with the version update in the same transaction.
export function migrateWeeklyObservations(db) {
  initializeWeeklyReading(db);
  db.exec(`
    ${observationTable("reading_week_observations_v12")}
    INSERT INTO reading_week_observations_v12 (profile_id,week_id,skill,support)
      SELECT profile_id,week_id,skill,support FROM reading_week_observations;
    DROP TABLE reading_week_observations;
    ALTER TABLE reading_week_observations_v12 RENAME TO reading_week_observations;
  `);
}

// The caller resolves the profile against the adult's own groups or family and opens the transaction.
export function weeklyReading(
  db,
  timestamp,
  operation,
  profile,
  active,
  input,
  span = 4,
) {
  const current = readingWeek(timestamp);
  // History depth comes from the workspace plan (4 weeks free, 12 paid).
  const count = Math.max(1, Math.min(52, Math.trunc(span) || 4));
  if (operation === "weekly-save") {
    if (!active || profile.archived) throw new IdentityError(403, "read_only");
    if (input.weekId !== current.id)
      throw new IdentityError(409, "week_changed");
    if (input.part === "target") {
      if (input.target === null) {
        db.prepare(
          "DELETE FROM reading_week_targets WHERE profile_id=? AND week_id=?",
        ).run(profile.id, current.id);
      } else {
        if (
          !Number.isInteger(input.target) ||
          input.target < 1 ||
          input.target > 5
        )
          throw new IdentityError(400, "invalid_input");
        db.prepare(
          `INSERT INTO reading_week_targets(profile_id,week_id,target) VALUES(?,?,?)
          ON CONFLICT(profile_id,week_id) DO UPDATE SET target=excluded.target`,
        ).run(profile.id, current.id, input.target);
      }
    } else if (
      input.part === "observation" &&
      observationSkills.includes(input.skill)
    ) {
      if (input.support === null) {
        db.prepare(
          "DELETE FROM reading_week_observations WHERE profile_id=? AND week_id=? AND skill=?",
        ).run(profile.id, current.id, input.skill);
      } else {
        if (!observationSupports.includes(input.support))
          throw new IdentityError(400, "invalid_input");
        db.prepare(
          `INSERT INTO reading_week_observations(profile_id,week_id,skill,support) VALUES(?,?,?,?)
          ON CONFLICT(profile_id,week_id,skill) DO UPDATE SET support=excluded.support`,
        ).run(profile.id, current.id, input.skill, input.support);
      }
    } else {
      throw new IdentityError(400, "invalid_input");
    }
    return { ok: true };
  }
  const weeks = Array.from({ length: count }, (_, i) => ({
    id: readingWeek(current.start - i * week).id,
    target: null,
    alone: 0,
    hinted: 0,
    review: 0,
    observations: [],
  }));
  const byWeek = new Map(weeks.map((row) => [row.id, row]));
  for (const row of db
    .prepare(
      "SELECT week_id,minutes FROM reading_path_minutes WHERE profile_id=? AND week_id BETWEEN ? AND ?",
    )
    .all(profile.id, weeks[count - 1].id, current.id)) {
    const record = byWeek.get(row.week_id);
    if (record) record.minutes = row.minutes;
  }
  const earliest = current.start - (count - 1) * week;
  const results = db
    .prepare(
      `SELECT t.completed_at,t.attempts,t.understood,m.format FROM learning_tasks t
    JOIN learning_materials m ON m.id=t.material_id
    WHERE t.profile_id=? AND t.completed_at BETWEEN ? AND ?`,
    )
    .all(profile.id, earliest, timestamp);
  for (const task of results) {
    const row = byWeek.get(readingWeek(task.completed_at).id);
    if (task.format === "book") row.books = (row.books ?? 0) + 1;
    else if (!task.understood) row.review++;
    else if (task.attempts === 1) row.alone++;
    else row.hinted++;
  }
  for (const record of db
    .prepare(
      "SELECT week_id,target FROM reading_week_targets WHERE profile_id=? AND week_id BETWEEN ? AND ?",
    )
    .all(profile.id, weeks[count - 1].id, current.id)) {
    byWeek.get(record.week_id).target = record.target;
  }
  for (const record of db
    .prepare(
      "SELECT week_id,skill,support FROM reading_week_observations WHERE profile_id=? AND week_id BETWEEN ? AND ? ORDER BY skill",
    )
    .all(profile.id, weeks[count - 1].id, current.id)) {
    byWeek
      .get(record.week_id)
      .observations.push({ skill: record.skill, support: record.support });
  }
  return {
    alias: profile.alias,
    level: profile.level,
    editable: Boolean(active && !profile.archived),
    weeks,
  };
}
