import { IdentityError } from "./store.mjs";
import { readingWeek } from "./weekly-reading.mjs";
import plans from "./plan-limits.json" with { type: "json" };

const day = 86_400_000;

export function initializePlanUsage(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS workspace_starter_terms (
      workspace_id TEXT PRIMARY KEY REFERENCES workspaces(id),
      claimant TEXT REFERENCES accounts(id) ON DELETE SET NULL,
      kind TEXT NOT NULL CHECK(kind IN ('family','school')),
      ends_at INTEGER,
      UNIQUE(claimant,kind)
    ) STRICT;
    CREATE TABLE IF NOT EXISTS weekly_workspace_usage (
      workspace_id TEXT NOT NULL REFERENCES workspaces(id), week_start INTEGER NOT NULL,
      assigned INTEGER NOT NULL CHECK(assigned>=0), PRIMARY KEY(workspace_id,week_start)
    ) STRICT;
    CREATE TABLE IF NOT EXISTS weekly_account_usage (
      subject TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE, week_start INTEGER NOT NULL,
      stories INTEGER NOT NULL CHECK(stories>=0), PRIMARY KEY(subject,week_start)
    ) STRICT;
    CREATE INDEX IF NOT EXISTS weekly_account_usage_week ON weekly_account_usage(week_start);
  `);
}

export function starterPlan(kind) {
  return kind === "school" ? plans.schoolTrial : plans.free;
}

function limitsFor(license, kind) {
  if (license.source === "starter") return starterPlan(kind);
  if (
    !license.active ||
    license.personal ||
    license.planId === "individual-month"
  )
    return license.active ? plans.individual : plans.free;
  if (kind === "family") return plans.family;
  const blocks = Math.max(1, Math.ceil(license.capacity / plans.school.seats));
  return {
    ...plans.school,
    weeklyAssignments: plans.school.weeklyAssignments * blocks,
    materials: Math.min(500, plans.school.materials * blocks),
  };
}

export function startPlan(db, workspace, subject, now) {
  const end =
    workspace.kind === "school" ? now + plans.schoolTrial.days * day : null;
  const result = db
    .prepare(
      `INSERT INTO workspace_starter_terms VALUES(?,?,?,?) ON CONFLICT DO NOTHING`,
    )
    .run(workspace.id, subject, workspace.kind, end);
  if (
    !result.changes &&
    !db
      .prepare("SELECT 1 FROM workspace_starter_terms WHERE workspace_id=?")
      .get(workspace.id)
  )
    throw new IdentityError(409, "starter_already_used");
}

export function workspaceUsage(db, id, kind, license, now) {
  const { start } = readingWeek(now);
  const limits = limitsFor(license, kind);
  return {
    label: limits.label,
    assignments: {
      used:
        db
          .prepare(
            "SELECT assigned FROM weekly_workspace_usage WHERE workspace_id=? AND week_start=?",
          )
          .get(id, start)?.assigned ?? 0,
      limit: limits.weeklyAssignments,
      resetAt: start + 7 * day,
    },
    materials: {
      used: db
        .prepare(
          "SELECT count(*) AS n FROM learning_materials WHERE workspace_id=? AND withdrawn_at IS NULL AND NOT EXISTS(SELECT 1 FROM reading_path_materials WHERE material_id=learning_materials.id)",
        )
        .get(id).n,
      limit: limits.materials,
    },
  };
}

export function reserveAssignments(db, id, kind, license, now, count) {
  if (!count) return;
  const { start } = readingWeek(now);
  const limit = limitsFor(license, kind).weeklyAssignments;
  const prior =
    db
      .prepare(
        "SELECT assigned FROM weekly_workspace_usage WHERE workspace_id=? AND week_start=?",
      )
      .get(id, start)?.assigned ?? 0;
  if (prior + count > limit) throw new IdentityError(409, "assignment_quota");
  db.prepare(
    `INSERT INTO weekly_workspace_usage VALUES(?,?,?)
    ON CONFLICT(workspace_id,week_start) DO UPDATE SET assigned=assigned+excluded.assigned`,
  ).run(id, start, count);
  db.prepare(
    "DELETE FROM weekly_workspace_usage WHERE workspace_id=? AND week_start<?",
  ).run(id, start);
}

export function personalUsage(
  db,
  subject,
  now,
  lookupLicense,
  reserve = false,
) {
  const { start } = readingWeek(now);
  const spaces = db
    .prepare(
      `SELECT w.id,w.kind FROM workspaces w JOIN workspace_members m
    ON m.workspace_id=w.id WHERE m.subject=?`,
    )
    .all(subject);
  const limit = spaces.reduce((highest, { id, kind }) => {
    const license = lookupLicense(id);
    return license.active
      ? Math.max(highest, limitsFor(license, kind).weeklyStories)
      : highest;
  }, plans.free.weeklyStories);
  const used =
    db
      .prepare(
        "SELECT stories FROM weekly_account_usage WHERE subject=? AND week_start=?",
      )
      .get(subject, start)?.stories ?? 0;
  const budget = Number(process.env.LEECONTIGO_MAX_STORIES_PER_WEEK ?? 180);
  const pool = Number.isSafeInteger(budget) && budget >= 0 ? budget : 180;
  const platformLimit =
    reserve &&
    used < limit &&
    db
      .prepare(
        "SELECT COALESCE(SUM(stories),0) AS n FROM weekly_account_usage WHERE week_start=?",
      )
      .get(start).n >= pool;
  const allowed = used < limit && !platformLimit;
  if (reserve && allowed) {
    db.prepare(
      `INSERT INTO weekly_account_usage VALUES(?,?,1)
      ON CONFLICT(subject,week_start) DO UPDATE SET stories=stories+1`,
    ).run(subject, start);
    db.prepare(
      "DELETE FROM weekly_account_usage WHERE subject=? AND week_start<?",
    ).run(subject, start);
  }
  return {
    allowed,
    platformLimit,
    used: used + Number(reserve && allowed),
    limit,
    resetAt: start + 7 * day,
  };
}
