import { workshopAssignments, workshopObservationReport } from "./workshop-assignments.mjs";
import { answerFields, answerJoins, readingAnswerRecord } from "./reading-answers.mjs";
import { exportFollowUpObservations } from "./reading-follow-up.mjs";

// Existing profiles require an explicit review by the workspace owner.
export function initializeProfilePrivacy(db) {
  const columns = db.prepare("PRAGMA table_info(learning_profiles)").all();
  if (columns.some((column) => column.name === "synthetic_declared_at")) return;
  db.exec(`
    ALTER TABLE learning_profiles ADD COLUMN synthetic_declared_at INTEGER;
    ALTER TABLE learning_profiles ADD COLUMN synthetic_declared_by TEXT REFERENCES accounts(id) ON DELETE SET NULL;
    UPDATE learning_profiles SET entry_hash=NULL,entry_until=NULL,session_hash=NULL,session_until=NULL
      WHERE entry_hash IS NOT NULL OR session_hash IS NOT NULL;
  `);
}

export function exportProfile(db, profile, workspaceId) {
  const profileId = profile.id;
  // The export names the reader's sign-in user. The password hash stays private.
  const credential = db
    .prepare("SELECT username FROM reader_credentials WHERE profile_id=?")
    .get(profileId);
  return {
    version: profile.parentConsent ? 3 : 2,
    readingPreferences:
      db
        .prepare(
          "SELECT interest,focus,age_band AS ageBand FROM reading_path_preferences WHERE profile_id=?",
        )
        .get(profileId) ?? null,
    observedMinutes: db
      .prepare(
        "SELECT week_id AS week,minutes FROM reading_path_minutes WHERE profile_id=? ORDER BY week_id",
      )
      .all(profileId),
    profile: {
      alias: profile.alias,
      level: profile.level,
      archived: Boolean(profile.archived),
      syntheticDeclaredAt: profile.syntheticDeclaredAt,
      ...(credential && { username: credential.username }),
      ...(profile.parentConsent && { parentConsent: profile.parentConsent }),
    },
    activities: db
      .prepare(
        `
      SELECT m.title,m.level,m.format,t.attempts,CASE WHEN m.format IS NULL THEN t.understood END AS understood,t.completed_at AS completedAt,c.activity_key AS key,${answerFields},f.opens_at AS opensAt
      FROM learning_tasks t JOIN learning_materials m ON m.id=t.material_id
      LEFT JOIN reading_path_materials c ON c.material_id=m.id
      ${answerJoins}
      LEFT JOIN reading_follow_ups f ON f.task_id=t.id
      WHERE t.profile_id=? AND m.workspace_id=? ORDER BY t.rowid
    `,
      )
      .all(profileId, workspaceId).map((row) => ({
        title: row.title, level: row.level, attempts: row.attempts, understood: row.understood,
        ...(row.format === "book" && { format: row.format }),
        completedAt: row.completedAt, catalogActivity: row.key,
        opensAt: row.opensAt,
        answers: readingAnswerRecord(row),
      })),
    goals: db
      .prepare(
        "SELECT week_id AS week,target FROM reading_week_targets WHERE profile_id=? ORDER BY week_id",
      )
      .all(profileId),
    observations: db
      .prepare(
        "SELECT week_id AS week,skill,support FROM reading_week_observations WHERE profile_id=? ORDER BY week_id,skill",
      )
      .all(profileId),
    followUpObservations: exportFollowUpObservations(db, profileId, workspaceId),
    followUpLocationObservations: exportFollowUpObservations(db, profileId, workspaceId, "location"),
    workshopAssignments: workshopAssignments(db, profileId).map(
      ({ stage, variant, assignedAt, completedAt }) => ({ stage, variant, assignedAt, completedAt }),
    ),
    workshopObservations: workshopObservationReport(db, profileId).map(
      ({ stage, variant, skill, support, observedAt }) => ({ stage, variant, skill, support, observedAt }),
    ),
  };
}
