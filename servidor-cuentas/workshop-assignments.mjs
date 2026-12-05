import { IdentityError } from "./store.mjs";

export function initializeWorkshopAssignments(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS workshop_assignments (
      id TEXT PRIMARY KEY NOT NULL,
      profile_id TEXT NOT NULL REFERENCES learning_profiles(id) ON DELETE CASCADE,
      stage TEXT NOT NULL CHECK(stage IN ('inicial','fluidez','interpretacion')),
      variant TEXT NOT NULL CHECK(variant IN ('primera','nuevo')),
      assigned_at INTEGER NOT NULL,
      completed_at INTEGER,
      UNIQUE(profile_id,stage,variant)
    ) STRICT;
  `);
}

export function initializeWorkshopObservations(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS workshop_observations (
      assignment_id TEXT NOT NULL REFERENCES workshop_assignments(id) ON DELETE CASCADE,
      skill TEXT NOT NULL CHECK(skill IN ('reading','writing','spelling','problem')),
      support TEXT NOT NULL CHECK(support IN ('en_proceso','juntos','independiente')),
      observed_at INTEGER NOT NULL CHECK(observed_at>0),
      PRIMARY KEY(assignment_id,skill)
    ) STRICT;
  `);
}

const fields =
  "id,stage,variant,assigned_at AS assignedAt,completed_at AS completedAt";

export function prepareWorkshopAssignments(db) {
  return db.prepare(
    `SELECT ${fields} FROM workshop_assignments WHERE profile_id=? ORDER BY assigned_at DESC,rowid DESC`,
  );
}

export function workshopAssignments(db, profileId) {
  return prepareWorkshopAssignments(db).all(profileId);
}

export function workshopObservationReport(db, profileId) {
  return db.prepare(`
    SELECT w.id AS assignmentId,w.stage,w.variant,o.skill,o.support,o.observed_at AS observedAt
    FROM workshop_assignments w JOIN workshop_observations o ON o.assignment_id=w.id
    WHERE w.profile_id=? ORDER BY w.assigned_at,w.id,o.skill
  `).all(profileId);
}

export function workshopGroupProgress(db, profiles) {
  return db
    .prepare(
      `
    SELECT stage,variant,COUNT(*) AS assigned,COUNT(completed_at) AS completed
    FROM workshop_assignments WHERE profile_id IN (SELECT value FROM json_each(?))
    GROUP BY stage,variant ORDER BY stage,variant
  `,
    )
    .all(JSON.stringify(profiles.map(({ id }) => id)));
}

export function assignWorkshop(db, profiles, stage, variant, at, newId) {
  const insert = db.prepare(`
    INSERT INTO workshop_assignments(id,profile_id,stage,variant,assigned_at)
    VALUES(?,?,?,?,?) ON CONFLICT(profile_id,stage,variant) DO NOTHING
  `);
  let assigned = 0;
  for (const profile of profiles)
    assigned += insert.run(newId(), profile.id, stage, variant, at).changes;
  return assigned;
}

export function workshopAssignment(db, profileId, id, completedAt) {
  if (completedAt !== undefined) {
    db.prepare(
      `UPDATE workshop_assignments SET completed_at=?
      WHERE profile_id=? AND id=? AND completed_at IS NULL`,
    ).run(completedAt, profileId, id);
  }
  return db
    .prepare(
      `SELECT ${fields} FROM workshop_assignments WHERE profile_id=? AND id=?`,
    )
    .get(profileId, id);
}

export const workshopObservationSkills = ["reading", "writing", "spelling", "problem"];
const observedSupport = [null, "en_proceso", "juntos", "independiente"];

function validObservation(change) {
  return change && workshopObservationSkills.includes(change.skill) &&
    observedSupport.includes(change.support) && observedSupport.includes(change.previous);
}

// The caller authorizes and applies this change in the adult's transaction.
export function saveWorkshopObservations(db, profileId, id, at, changes) {
  if (
    !Array.isArray(changes) || !changes.length || changes.length > workshopObservationSkills.length ||
    !changes.every(validObservation) ||
    new Set(changes.map(({ skill }) => skill)).size !== changes.length
  ) throw new IdentityError(400, "invalid_input");

  const assignment = workshopAssignment(db, profileId, id);
  if (!assignment) throw new IdentityError(404, "not_found");
  if (assignment.completedAt === null || assignment.completedAt > at)
    throw new IdentityError(409, "workshop_unfinished");

  const current = new Map(db.prepare(
    "SELECT skill,support FROM workshop_observations WHERE assignment_id=?",
  ).all(id).map(({ skill, support }) => [skill, support]));
  // Accept retries of an applied value without overwriting another adult's edit.
  const updates = changes.filter(({ skill, support, previous }) => {
    const saved = current.get(skill) ?? null;
    if (saved === support) return false;
    if (saved !== previous) throw new IdentityError(409, "workshop_observation_changed");
    return true;
  });
  const remove = db.prepare("DELETE FROM workshop_observations WHERE assignment_id=? AND skill=?");
  const save = db.prepare(`
    INSERT INTO workshop_observations(assignment_id,skill,support,observed_at)
    VALUES(?,?,?,?) ON CONFLICT(assignment_id,skill) DO UPDATE
    SET support=excluded.support,observed_at=excluded.observed_at
  `);
  for (const { skill, support } of updates) {
    if (support === null) remove.run(id, skill);
    else save.run(id, skill, support, at);
  }
  return { ok: true };
}
