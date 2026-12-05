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
