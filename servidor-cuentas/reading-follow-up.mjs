import { evidenceWindow } from "./pathway-evidence.mjs";
import { IdentityError } from "./store.mjs";

export const followUpDays = [3, 7];
const day = 86_400_000;
const limaOffset = 5 * 3_600_000;

// Each pair uses the same editorial skill and practice format, with a distinct text.
const pairs = [
  ["agua-para-perro", "paraguas-de-milo"],
  ["tinta-grabado", "papel-con-tiza"],
  ["caja-recuerdos", "album-sonidos-barrio"],
  ["huellas-sin-sendero", "el-cartel-doblado"],
  ["taller-lana", "mapa-mateo"],
  ["pan-vecinos", "dibujo-en-la-sala"],
  ["semillas-prueba", "prueba-de-las-rampas"],
  ["feria-oficios", "cartas-del-ensayo"],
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

export function initializeFollowUpObservations(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS reading_follow_up_observations (
    follow_up_id TEXT NOT NULL REFERENCES reading_follow_ups(task_id) ON DELETE CASCADE,
    moment TEXT NOT NULL CHECK(moment IN ('baseline','follow_up')),
    support TEXT NOT NULL CHECK(support IN ('en_proceso','juntos','independiente')),
    observed_at INTEGER NOT NULL CHECK(observed_at>0),
    PRIMARY KEY(follow_up_id,moment)
  ) STRICT`);
}

export function initializeFollowUpLocations(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS reading_follow_up_locations (
    follow_up_id TEXT NOT NULL REFERENCES reading_follow_ups(task_id) ON DELETE CASCADE,
    moment TEXT NOT NULL CHECK(moment IN ('baseline','follow_up')),
    support TEXT NOT NULL CHECK(support IN ('en_proceso','juntos','independiente')),
    observed_at INTEGER NOT NULL CHECK(observed_at>0),
    PRIMARY KEY(follow_up_id,moment)
  ) STRICT`);
}

const pairLinks = `FROM reading_follow_ups f
  JOIN learning_tasks t ON t.id=f.task_id
  JOIN learning_materials m ON m.id=t.material_id
  JOIN learning_tasks b ON b.id=f.baseline_task_id AND b.profile_id=t.profile_id
  JOIN learning_materials bm ON bm.id=b.material_id AND bm.workspace_id=m.workspace_id`;
const pairScope = "WHERE t.profile_id=? AND m.workspace_id=?";
const activePair = "AND m.withdrawn_at IS NULL AND bm.withdrawn_at IS NULL";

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

export function prepareScheduledReadings(db) {
  return db.prepare(
      `
    SELECT m.title,f.opens_at AS opensAt FROM reading_follow_ups f
    JOIN learning_tasks t ON t.id=f.task_id JOIN learning_materials m ON m.id=t.material_id
    WHERE t.profile_id=? AND m.workspace_id=? AND m.withdrawn_at IS NULL AND f.opens_at>?
    ORDER BY f.opens_at,t.id
  `,
  );
}

export function followUpReport(db, profileId, workspaceId, at) {
  return db
    .prepare(
      `
    SELECT f.task_id AS id,f.opens_at AS opensAt,f.opens_at<=? AS available,
      bm.title AS baselineTitle,b.completed_at AS baselineCompletedAt,
      b.attempts AS baselineAttempts,b.understood AS baselineUnderstood,
      m.title,t.completed_at AS completedAt,t.attempts,t.understood,c.activity_key AS key,
      first.support AS baselineSupport,later.support AS followUpSupport,
      first_location.support AS baselineLocationSupport,later_location.support AS followUpLocationSupport
    ${pairLinks}
    LEFT JOIN reading_path_materials c ON c.material_id=m.id
    LEFT JOIN reading_follow_up_observations first ON first.follow_up_id=f.task_id AND first.moment='baseline'
    LEFT JOIN reading_follow_up_observations later ON later.follow_up_id=f.task_id AND later.moment='follow_up'
    LEFT JOIN reading_follow_up_locations first_location ON first_location.follow_up_id=f.task_id AND first_location.moment='baseline'
    LEFT JOIN reading_follow_up_locations later_location ON later_location.follow_up_id=f.task_id AND later_location.moment='follow_up'
    ${pairScope} ${activePair}
    ORDER BY f.opens_at DESC,t.id
  `,
    )
    .all(at, profileId, workspaceId);
}

export function latestGroupObservations(db, profileIds, workspaceId, at, keys) {
  const rows = db.prepare(`
    WITH marked_readings AS (
      SELECT t.profile_id AS profileId,
        CASE moments.moment WHEN 'baseline' THEN bm.title ELSE m.title END AS title,
        CASE moments.moment WHEN 'baseline' THEN b.completed_at ELSE t.completed_at END AS completedAt,
        f.task_id AS followUpId, location.support AS location, explanation.support AS explanation,
        MAX(COALESCE(location.observed_at,0),COALESCE(explanation.observed_at,0)) AS observedAt
      ${pairLinks}
      JOIN json_each(?) profiles ON profiles.value=t.profile_id
      JOIN reading_path_materials catalog ON catalog.material_id=m.id
      JOIN json_each(?) allowed ON allowed.value=catalog.activity_key
      CROSS JOIN (SELECT 'baseline' AS moment UNION ALL SELECT 'follow_up') moments
      LEFT JOIN reading_follow_up_locations location ON location.follow_up_id=f.task_id AND location.moment=moments.moment
      LEFT JOIN reading_follow_up_observations explanation ON explanation.follow_up_id=f.task_id AND explanation.moment=moments.moment
      WHERE m.workspace_id=? ${activePair}
        AND (location.support IS NOT NULL OR explanation.support IS NOT NULL)
        AND (moments.moment='baseline' OR t.completed_at>=f.opens_at)
    )
    SELECT profileId,title,completedAt,location,explanation FROM marked_readings
    WHERE completedAt BETWEEN ? AND ? AND observedAt BETWEEN completedAt AND ?
    ORDER BY completedAt DESC,observedAt DESC,followUpId
  `).all(JSON.stringify(profileIds), JSON.stringify(keys), workspaceId, at - evidenceWindow, at, at);
  const latest = new Map();
  for (const { profileId, ...observation } of rows) {
    if (!latest.has(profileId)) latest.set(profileId, observation);
  }
  return latest;
}

function validSupport(value) {
  return value === undefined || value === null || ["en_proceso", "juntos", "independiente"].includes(value);
}

// Missing fields leave that criterion untouched. The caller checks access and
// consent in the same transaction as both criterion updates.
export function saveFollowUpObservation(db, profileId, workspaceId, at, id, {
  moment, support, locationSupport, expectedSupport, expectedLocationSupport,
}) {
  if (
    !["baseline", "follow_up"].includes(moment) ||
    ![support, locationSupport, expectedSupport, expectedLocationSupport].every(validSupport) ||
    (support === undefined && locationSupport === undefined) ||
    (expectedSupport !== undefined && support === undefined) ||
    (expectedLocationSupport !== undefined && locationSupport === undefined)
  )
    throw new IdentityError(400, "invalid_input");
  const pair = db.prepare(
    `SELECT b.completed_at AS baseline,t.completed_at AS follow_up,f.opens_at AS opensAt,
            explanation.support AS observedSupport,location.support AS observedLocationSupport
     ${pairLinks}
     LEFT JOIN reading_follow_up_observations explanation ON explanation.follow_up_id=f.task_id AND explanation.moment=?
     LEFT JOIN reading_follow_up_locations location ON location.follow_up_id=f.task_id AND location.moment=?
     ${pairScope} ${activePair} AND f.task_id=?`,
  ).get(moment, moment, profileId, workspaceId, id);
  if (!pair) throw new IdentityError(404, "not_found");
  const completedAt = pair[moment];
  if (
    completedAt === null ||
    completedAt > at ||
    (moment === "follow_up" && completedAt < pair.opensAt)
  )
    throw new IdentityError(409, "follow_up_unfinished");
  if (
    (expectedSupport !== undefined && pair.observedSupport !== expectedSupport && pair.observedSupport !== support) ||
    (expectedLocationSupport !== undefined && pair.observedLocationSupport !== expectedLocationSupport && pair.observedLocationSupport !== locationSupport)
  )
    throw new IdentityError(409, "follow_up_changed");

  function saveCriterion(table, value) {
    if (value === undefined) return;
    if (value === null) {
      db.prepare(`DELETE FROM ${table} WHERE follow_up_id=? AND moment=?`).run(id, moment);
    } else {
      db.prepare(
        `INSERT INTO ${table}(follow_up_id,moment,support,observed_at)
         VALUES(?,?,?,?) ON CONFLICT(follow_up_id,moment) DO UPDATE
         SET support=excluded.support,observed_at=excluded.observed_at
         WHERE ${table}.support<>excluded.support`,
      ).run(id, moment, value, at);
    }
  }
  saveCriterion("reading_follow_up_observations", support);
  saveCriterion("reading_follow_up_locations", locationSupport);
  return { ok: true };
}

export function exportFollowUpObservations(db, profileId, workspaceId, kind = "explanation") {
  const table = kind === "location" ? "reading_follow_up_locations" : "reading_follow_up_observations";
  return db.prepare(
    `SELECT bm.title AS baselineTitle,m.title AS followUpTitle,
       o.moment,o.support,o.observed_at AS observedAt
     ${pairLinks} JOIN ${table} o ON o.follow_up_id=f.task_id
     ${pairScope} ORDER BY f.opens_at,t.id,o.moment`,
  ).all(profileId, workspaceId);
}
