import { IdentityError } from "./store.mjs";
import { readingWeek, initializeObservedMinutes } from "./weekly-reading.mjs";
import { interests, stageSkills } from "./pathway-catalog.mjs";
import { evidenceWindow } from "./pathway-evidence.mjs";
import { answerFields, answerJoins, readingAnswerRecord } from "./reading-answers.mjs";
import { followUpReport } from "./reading-follow-up.mjs";

export function initializePathway(db) {
  initializeObservedMinutes(db);
  db.exec(`
    CREATE TABLE IF NOT EXISTS reading_path_preferences (
      profile_id TEXT PRIMARY KEY REFERENCES learning_profiles(id) ON DELETE CASCADE,
      interest TEXT, focus TEXT, age_band TEXT
    ) STRICT;
    CREATE TABLE IF NOT EXISTS reading_path_materials (
      material_id TEXT PRIMARY KEY REFERENCES learning_materials(id) ON DELETE CASCADE,
      activity_key TEXT NOT NULL
    ) STRICT;
    CREATE TABLE IF NOT EXISTS reading_path_withdrawals (
      workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
      activity_key TEXT NOT NULL, PRIMARY KEY(workspace_id,activity_key)
    ) STRICT;
    CREATE INDEX IF NOT EXISTS reading_path_activity ON reading_path_materials(activity_key);
  `);
}

export function pathwayReport(db, profile, workspaceId, now, editable) {
  const { id: weekId } = readingWeek(now);
  const base = `FROM learning_tasks t JOIN learning_materials m ON m.id=t.material_id
    LEFT JOIN reading_path_materials c ON c.material_id=m.id`;
  const scope = "WHERE t.profile_id=? AND m.workspace_id=? AND m.withdrawn_at IS NULL";
  const responses = (row) => ({
    key: row.key,
    completedAt: row.completedAt,
    attempts: row.attempts,
    understood: row.understood,
    answers: readingAnswerRecord(row),
  });
  const history = db
    .prepare(
      `SELECT t.id,c.activity_key AS key,m.title,t.completed_at AS completedAt,t.attempts,t.understood,${answerFields},f.opens_at AS opensAt
    ${base} ${answerJoins} LEFT JOIN reading_follow_ups f ON f.task_id=t.id ${scope}
    ORDER BY t.completed_at IS NULL DESC,t.completed_at DESC,t.rowid DESC LIMIT 20`,
    )
    .all(profile.id, workspaceId)
    .map((row) => ({ id: row.id, title: row.title, opensAt: row.opensAt, ...responses(row) }));
  // Pending items never displace recent completed evidence that informs the next reading.
  const evidence = db
    .prepare(
      `SELECT c.activity_key AS key,t.completed_at AS completedAt,t.attempts,t.understood,${answerFields} ${base} ${answerJoins} ${scope}
    AND c.activity_key IS NOT NULL AND t.completed_at BETWEEN ? AND ? ORDER BY t.completed_at DESC,t.rowid DESC`,
    )
    .all(profile.id, workspaceId, now - evidenceWindow, now)
    .map(responses);
  const assigned = db
    .prepare(
      `SELECT DISTINCT c.activity_key AS key ${base} ${scope} AND c.activity_key IS NOT NULL`,
    )
    .all(profile.id, workspaceId)
    .map((row) => row.key);
  const withdrawn = db
    .prepare(
      "SELECT activity_key FROM reading_path_withdrawals WHERE workspace_id=?",
    )
    .all(workspaceId)
    .map((row) => row.activity_key);
  const preferences = db
    .prepare(
      "SELECT interest,focus,age_band AS ageBand FROM reading_path_preferences WHERE profile_id=?",
    )
    .get(profile.id) ?? { interest: null, focus: null, ageBand: null };
  const minutes =
    db
      .prepare(
        "SELECT minutes FROM reading_path_minutes WHERE profile_id=? AND week_id=?",
      )
      .get(profile.id, weekId)?.minutes ?? null;
  const target =
    db
      .prepare(
        "SELECT target FROM reading_week_targets WHERE profile_id=? AND week_id=?",
      )
      .get(profile.id, weekId)?.target ?? null;
  const observation =
    db
      .prepare(
        "SELECT week_id AS week,skill,support FROM reading_week_observations WHERE profile_id=? ORDER BY week_id DESC,skill LIMIT 1",
      )
      .get(profile.id) ?? null;
  return {
    alias: profile.alias,
    level: profile.level,
    weekId,
    editable,
    preferences,
    minutes,
    target,
    observation,
    history,
    followUps: followUpReport(db, profile.id, workspaceId, now),
    readAt: now,
    evidence,
    assigned,
    withdrawn,
  };
}

export function savePathway(db, profile, now, input) {
  if (input.part === "minutes") {
    if (input.weekId !== readingWeek(now).id)
      throw new IdentityError(409, "week_changed");
    if (input.minutes === null)
      db.prepare(
        "DELETE FROM reading_path_minutes WHERE profile_id=? AND week_id=?",
      ).run(profile.id, input.weekId);
    else {
      if (
        !Number.isInteger(input.minutes) ||
        input.minutes < 1 ||
        input.minutes > 600
      )
        throw new IdentityError(400, "invalid_input");
      db.prepare(
        "INSERT INTO reading_path_minutes VALUES(?,?,?) ON CONFLICT(profile_id,week_id) DO UPDATE SET minutes=excluded.minutes",
      ).run(profile.id, input.weekId, input.minutes);
    }
  } else if (input.part === "preferences") {
    if (
      !(input.interest === null || interests.includes(input.interest)) ||
      !(
        input.ageBand === null ||
        ["6-7", "8-9", "10-12"].includes(input.ageBand)
      ) ||
      !(
        input.focus === null || stageSkills[profile.level].includes(input.focus)
      )
    )
      throw new IdentityError(400, "invalid_input");
    db.prepare(
      `INSERT INTO reading_path_preferences(profile_id,interest,focus,age_band) VALUES(?,?,?,?)
      ON CONFLICT(profile_id) DO UPDATE SET interest=excluded.interest,focus=excluded.focus,age_band=excluded.age_band`,
    ).run(profile.id, input.interest, input.focus, input.ageBand);
  } else throw new IdentityError(400, "invalid_input");
  return { ok: true };
}
