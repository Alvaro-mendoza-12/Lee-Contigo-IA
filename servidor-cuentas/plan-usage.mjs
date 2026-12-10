import { createHash } from "node:crypto";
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

// Per-adult weekly allowances for the features that cost money per use. Each
// maps to a field of plan-limits.json and to a platform-wide safety pool.
// Counters live in the existing `rate_limits` windows, which end on Monday at
// 00:00 in Lima, so no schema version (and no backup tooling) changes.
const allowanceFeatures = {
  voice: {
    field: "voiceCharacters",
    pool: ["LEECONTIGO_MAX_VOICE_CHARACTERS_PER_WEEK", 1_000_000],
  },
  illustration: {
    field: "illustratedBooks",
    pool: ["LEECONTIGO_MAX_ILLUSTRATED_BOOKS_PER_WEEK", 180],
  },
};

function platformPool(feature) {
  const [name, fallback] = allowanceFeatures[feature].pool;
  // An empty variable (as copied from .env.example) means "use the default",
  // never "zero": a zero pool would silently switch the feature off.
  const raw = process.env[name]?.trim();
  const value = raw ? Number(raw) : fallback;
  return Number.isSafeInteger(value) && value >= 0 ? value : fallback;
}

export function starterPlan(kind) {
  return kind === "school" ? plans.schoolTrial : plans.free;
}

// When the school trial ends the school keeps working on this plan.
export const schoolFreePlan = plans.schoolFree;

// The plan that applies to one workspace (its readers' history, its quotas).
export function workspacePlan(license, kind) {
  return limitsFor(license, kind);
}

// Workspace quotas grow with each reader seat (never below the contract
// minimum). Per-adult allowances do not grow with the school's capacity.
export function schoolPlanFor(seats) {
  const { weeklyAssignmentsPerSeat, materialsPerSeat, maxMaterials, ...plan } =
    plans.school;
  return {
    ...plan,
    weeklyAssignments: Math.max(
      plan.weeklyAssignments,
      weeklyAssignmentsPerSeat * seats,
    ),
    materials: Math.min(
      maxMaterials,
      Math.max(plan.materials, materialsPerSeat * seats),
    ),
  };
}

function limitsFor(license, kind) {
  if (license.source === "starter") return starterPlan(kind);
  if (license.source === "school-free")
    return license.active ? schoolFreePlan : plans.free;
  if (
    !license.active ||
    license.personal ||
    license.planId === "individual-month"
  )
    return license.active ? plans.individual : plans.free;
  if (kind === "family") return plans.family;
  // Separately granted pilot terms and historical block contracts keep their
  // original material and assignment allowances.
  if (license.source === "pilot" || license.planId === "school-month") {
    const block = plans.school.seats;
    return schoolPlanFor(Math.ceil(license.capacity / block) * block);
  }
  return schoolPlanFor(license.capacity);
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
    // Only «Colegio gratuito» limits groups and teachers.
    groups: limits.groups ?? null,
    teachers: limits.teachers ?? null,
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

const maxFields = ["weeklyStories", "voiceCharacters", "illustratedBooks", "historyWeeks"];
// Catalogue order is the plan ladder: free, free school, school trial,
// individual, family, school.
const ladder = Object.values(plans).map((plan) => plan.label);

// What one adult account can do this week. Several workspaces never add up:
// the most generous active plan wins, as it already does for story drafts.
export function accountCapabilities(db, subject, lookupLicense) {
  const spaces = db
    .prepare(
      `SELECT w.id,w.kind FROM workspaces w JOIN workspace_members m
    ON m.workspace_id=w.id WHERE m.subject=?`,
    )
    .all(subject);
  const result = { ...plans.free };
  for (const { id, kind } of spaces) {
    const license = lookupLicense(id);
    if (!license.active) continue;
    const plan = limitsFor(license, kind);
    if (ladder.indexOf(plan.label) > ladder.indexOf(result.label))
      result.label = plan.label;
    for (const key of maxFields) result[key] = Math.max(result[key], plan[key]);
    result.printableSummary ||= plan.printableSummary;
  }
  return result;
}

// Counter bucket for one adult (or the whole platform) and feature.
export function allowanceBucket(scope, feature) {
  return createHash("sha256").update(`allowance:${feature}:${scope}`).digest("hex");
}

export function allowanceBuckets(subject) {
  return Object.keys(allowanceFeatures).map((feature) =>
    allowanceBucket(subject, feature),
  );
}

function windowUsed(db, bucket, time) {
  const row = db
    .prepare("SELECT attempts,until_ms FROM rate_limits WHERE bucket=?")
    .get(bucket);
  return row && row.until_ms > time ? row.attempts : 0;
}

function addToWindow(db, bucket, amount, until, time) {
  db.prepare(
    `INSERT INTO rate_limits (bucket,attempts,until_ms) VALUES (?,?,?)
    ON CONFLICT(bucket) DO UPDATE SET
      attempts=CASE WHEN until_ms<=? THEN excluded.attempts ELSE attempts+excluded.attempts END,
      until_ms=CASE WHEN until_ms<=? THEN excluded.until_ms ELSE until_ms END`,
  ).run(bucket, amount, until, time, time);
}

// Reserves `amount` units of a paid feature (voice characters, illustrated
// books) for the adult. All-or-nothing: a request that does not fit is refused
// whole, and the caller falls back to the free alternative (device voice,
// drawn scenes). Call inside a transaction.
export function reserveFeature(
  db,
  subject,
  now,
  lookupLicense,
  feature,
  amount = 1,
  reserve = true,
) {
  const config = allowanceFeatures[feature];
  if (!config || !Number.isSafeInteger(amount) || amount < 1)
    throw new IdentityError(400, "invalid_input");
  const { start } = readingWeek(now);
  const resetAt = start + 7 * day;
  const limit = accountCapabilities(db, subject, lookupLicense)[config.field];
  const mine = allowanceBucket(subject, feature);
  const shared = allowanceBucket("platform", feature);
  const used = windowUsed(db, mine, now);
  const fits = used + amount <= limit;
  const platformLimit =
    fits &&
    reserve &&
    windowUsed(db, shared, now) + amount > platformPool(feature);
  const allowed = fits && !platformLimit;
  if (reserve && allowed) {
    addToWindow(db, mine, amount, resetAt, now);
    addToWindow(db, shared, amount, resetAt, now);
  }
  return {
    allowed,
    platformLimit,
    used: used + (reserve && allowed ? amount : 0),
    limit,
    resetAt,
  };
}

// Read-only summary for the adult's panel: nothing here consumes an allowance.
export function allowanceSummary(db, subject, now, lookupLicense) {
  const capabilities = accountCapabilities(db, subject, lookupLicense);
  const stories = personalUsage(db, subject, now, lookupLicense);
  const voice = reserveFeature(db, subject, now, lookupLicense, "voice", 1, false);
  const illustrations = reserveFeature(
    db,
    subject,
    now,
    lookupLicense,
    "illustration",
    1,
    false,
  );
  return {
    plan: capabilities.label,
    resetAt: stories.resetAt,
    stories: { used: stories.used, limit: stories.limit },
    voice: { used: voice.used, limit: voice.limit },
    illustrations: { used: illustrations.used, limit: illustrations.limit },
    historyWeeks: capabilities.historyWeeks,
    printableSummary: Boolean(capabilities.printableSummary),
  };
}
