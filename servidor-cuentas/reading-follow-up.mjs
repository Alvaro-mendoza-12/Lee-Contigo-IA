import { evidenceWindow } from "./pathway-evidence.mjs";

export const followUpDays = [3, 7];
const day = 86_400_000;
const limaOffset = 5 * 3_600_000;

// Each pair uses the same editorial skill and practice format, with a distinct text.
const pairs = [
  ["agua-para-perro", "paraguas-de-milo"],
  ["tinta-grabado", "papel-con-tiza"],
  ["caja-recuerdos", "album-sonidos-barrio"],
  ["huellas-sin-sendero", "el-cartel-doblado"],
];
const pairedKeys = new Map(
  pairs.flatMap(([first, second]) => [
    [first, second],
    [second, first],
  ]),
);
export const companionText = (key) => pairedKeys.get(key) ?? null;

export function readingOpensAt(at, days) {
  return (Math.floor((at - limaOffset) / day) + days) * day + limaOffset;
}

export function initializeReadingFollowUps(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS reading_follow_ups (
    task_id TEXT PRIMARY KEY NOT NULL REFERENCES learning_tasks(id) ON DELETE CASCADE,
    baseline_task_id TEXT NOT NULL UNIQUE REFERENCES learning_tasks(id) ON DELETE CASCADE,
    opens_at INTEGER NOT NULL CHECK(opens_at>0),
    CHECK(task_id<>baseline_task_id)
  ) STRICT`);
}

export function followUpBaseline(db, id, profileId, workspaceId, at) {
  return db
    .prepare(
      `
    SELECT t.id,m.level,c.activity_key AS key FROM learning_tasks t
    JOIN learning_materials m ON m.id=t.material_id
    JOIN reading_path_materials c ON c.material_id=m.id
    WHERE t.id=? AND t.profile_id=? AND m.workspace_id=? AND m.withdrawn_at IS NULL
      AND t.completed_at BETWEEN ? AND ?
  `,
    )
    .get(id, profileId, workspaceId, at - evidenceWindow, at);
}

export function scheduledReadings(db, profileId, workspaceId, at) {
  return db
    .prepare(
      `
    SELECT m.title,f.opens_at AS opensAt FROM reading_follow_ups f
    JOIN learning_tasks t ON t.id=f.task_id JOIN learning_materials m ON m.id=t.material_id
    WHERE t.profile_id=? AND m.workspace_id=? AND m.withdrawn_at IS NULL AND f.opens_at>?
    ORDER BY f.opens_at,t.id
  `,
    )
    .all(profileId, workspaceId, at);
}

export function followUpReport(db, profileId, workspaceId, at) {
  return db
    .prepare(
      `
    SELECT f.task_id AS id,f.opens_at AS opensAt,f.opens_at<=? AS available,
      bm.title AS baselineTitle,b.completed_at AS baselineCompletedAt,
      b.attempts AS baselineAttempts,b.understood AS baselineUnderstood,
      m.title,t.completed_at AS completedAt,t.attempts,t.understood,c.activity_key AS key
    FROM reading_follow_ups f
    JOIN learning_tasks t ON t.id=f.task_id JOIN learning_materials m ON m.id=t.material_id
    JOIN learning_tasks b ON b.id=f.baseline_task_id AND b.profile_id=t.profile_id
    JOIN learning_materials bm ON bm.id=b.material_id AND bm.workspace_id=m.workspace_id
    LEFT JOIN reading_path_materials c ON c.material_id=m.id
    WHERE t.profile_id=? AND m.workspace_id=? AND m.withdrawn_at IS NULL AND bm.withdrawn_at IS NULL
    ORDER BY f.opens_at DESC,t.id
  `,
    )
    .all(at, profileId, workspaceId);
}
