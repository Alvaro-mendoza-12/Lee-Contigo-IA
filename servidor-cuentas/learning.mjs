import { createHash, randomBytes, randomUUID } from "node:crypto";
import { IdentityError } from "./store.mjs";

export function initializeLearning(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS learning_groups (
      id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
      teacher TEXT REFERENCES accounts(id) ON DELETE SET NULL, name TEXT NOT NULL, course TEXT NOT NULL
    ) STRICT;
    CREATE TABLE IF NOT EXISTS learning_profiles (
      id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
      guardian TEXT REFERENCES accounts(id) ON DELETE SET NULL, group_id TEXT REFERENCES learning_groups(id) ON DELETE SET NULL,
      alias TEXT NOT NULL, level TEXT NOT NULL, archived INTEGER NOT NULL DEFAULT 0,
      entry_hash TEXT UNIQUE, entry_until INTEGER, session_hash TEXT UNIQUE, session_until INTEGER
    ) STRICT;
    CREATE INDEX IF NOT EXISTS learn_profiles_workspace ON learning_profiles(workspace_id,archived);
    CREATE TABLE IF NOT EXISTS learning_materials (
      id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
      title TEXT NOT NULL, passage TEXT NOT NULL, question TEXT NOT NULL, choices TEXT NOT NULL,
      correct INTEGER NOT NULL, hint TEXT NOT NULL, level TEXT NOT NULL, rights_at INTEGER NOT NULL
    ) STRICT;
    CREATE TABLE IF NOT EXISTS learning_tasks (
      id TEXT PRIMARY KEY, profile_id TEXT NOT NULL REFERENCES learning_profiles(id) ON DELETE CASCADE,
      material_id TEXT NOT NULL REFERENCES learning_materials(id) ON DELETE CASCADE,
      attempts INTEGER NOT NULL DEFAULT 0, understood INTEGER NOT NULL DEFAULT 0, completed_at INTEGER
    ) STRICT;
    CREATE INDEX IF NOT EXISTS learn_tasks_profile ON learning_tasks(profile_id);
    CREATE INDEX IF NOT EXISTS learn_materials_workspace ON learning_materials(workspace_id);
  `);
}

function fail(status, key) {
  throw new IdentityError(status, key);
}
function text(value, max, min = 1) {
  if (typeof value !== "string") fail(400, "invalid_input");
  const result = value.trim();
  if (
    result.length < min ||
    result.length > max ||
    /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u.test(result)
  )
    fail(400, "invalid_input");
  return result;
}
function level(value) {
  if (!["inicial", "fluidez", "interpretacion"].includes(value))
    fail(400, "invalid_level");
  return value;
}
const hash = (value) => createHash("sha256").update(value).digest("hex");
function atomic(db, action) {
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = action();
    db.exec("COMMIT");
    return result;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

export function createLearning(db, now, commercial) {
  function adult(subject, operation, input = {}) {
    if (!input || typeof input !== "object" || Array.isArray(input))
      fail(400, "invalid_input");
    const ws = text(input.workspaceId, 64);
    return atomic(db, () => {
      const access = commercial.access(subject, ws);
      const owner = access.role === "owner";
      const school = access.kind === "school";
      if (!owner && access.role !== (school ? "teacher" : "guardian"))
        fail(403, "forbidden");
      const groups = db
        .prepare(
          `SELECT id,name,course,teacher FROM learning_groups
        WHERE workspace_id=? AND (?=1 OR teacher=?) ORDER BY name,id`,
        )
        .all(ws, Number(owner), subject);
      const profiles = db
        .prepare(
          `SELECT p.id,p.alias,p.level,p.group_id AS groupId,p.archived,
        COUNT(t.id) AS assigned, COUNT(t.completed_at) AS finished, COALESCE(SUM(t.understood),0) AS understood
        FROM learning_profiles p LEFT JOIN learning_groups g ON g.id=p.group_id AND g.workspace_id=p.workspace_id
        LEFT JOIN learning_tasks t ON t.profile_id=p.id
        WHERE p.workspace_id=? AND (?=1 OR (?=1 AND g.teacher=?) OR (?=0 AND p.guardian=?))
        GROUP BY p.id ORDER BY p.alias,p.id`,
        )
        .all(
          ws,
          Number(owner),
          Number(school),
          subject,
          Number(school),
          subject,
        );
      const getProfile = () => {
        const profile = profiles.find((p) => p.id === input.profileId);
        if (!profile) fail(404, "not_found");
        return profile;
      };
      const ownGroup = (id) => {
        if (!groups.some((g) => g.id === id)) fail(404, "not_found");
        return id;
      };
      if (operation === "dashboard") {
        const team = owner
          ? db
              .prepare(
                `SELECT m.subject,a.email FROM workspace_members m JOIN accounts a ON a.id=m.subject
          WHERE m.workspace_id=? AND m.role=? ORDER BY a.email`,
              )
              .all(ws, school ? "teacher" : "guardian")
          : [];
        return {
          role: access.role,
          kind: access.kind,
          active: access.active,
          groups,
          profiles,
          team,
        };
      }
      if (operation === "report") {
        const profile = getProfile();
        const tasks = db
          .prepare(
            `SELECT m.title,m.level,t.attempts,t.understood,t.completed_at AS completedAt
          FROM learning_tasks t JOIN learning_materials m ON m.id=t.material_id
          WHERE t.profile_id=? AND m.workspace_id=? ORDER BY t.rowid DESC`,
          )
          .all(profile.id, ws);
        return { profile, tasks };
      }
      if (operation === "archive") {
        const profile = getProfile();
        db.prepare(
          "UPDATE learning_profiles SET archived=1, session_hash=NULL,entry_hash=NULL,session_until=NULL,entry_until=NULL WHERE id=?",
        ).run(profile.id);
        return { ok: true };
      }
      if (operation === "delete-profile") {
        const profile = getProfile();
        if (!owner || !profile.archived || input.confirm !== true)
          fail(403, "forbidden");
        db.prepare("DELETE FROM learning_profiles WHERE id=?").run(profile.id);
        db.prepare(
          `DELETE FROM learning_materials WHERE workspace_id=? AND NOT EXISTS
          (SELECT 1 FROM learning_tasks WHERE material_id=learning_materials.id)`,
        ).run(ws);
        return { ok: true };
      }
      if (!access.active) fail(403, "license_inactive");
      if (operation === "transfer") {
        if (!owner) fail(403, "forbidden");
        const profile = getProfile();
        const groupId = school ? ownGroup(input.groupId) : null;
        const guardian = school
          ? null
          : input.responsible
            ? text(input.responsible, 64)
            : subject;
        if (
          guardian &&
          guardian !== subject &&
          commercial.access(guardian, ws).role !== "guardian"
        )
          fail(403, "forbidden");
        db.prepare(
          "UPDATE learning_profiles SET group_id=?,guardian=?,entry_hash=NULL,session_hash=NULL,entry_until=NULL,session_until=NULL WHERE id=?",
        ).run(groupId, guardian, profile.id);
        return { ok: true };
      }
      if (operation === "group") {
        if (!school) fail(403, "forbidden");
        if (
          db
            .prepare(
              "SELECT count(*) AS n FROM learning_groups WHERE workspace_id=?",
            )
            .get(ws).n >= 120
        )
          fail(409, "limit_reached");
        const teacher =
          owner && input.responsible ? text(input.responsible, 64) : subject;
        if (
          teacher !== subject &&
          commercial.access(teacher, ws).role !== "teacher"
        )
          fail(403, "forbidden");
        const id = randomUUID();
        db.prepare("INSERT INTO learning_groups VALUES(?,?,?,?,?)").run(
          id,
          ws,
          teacher,
          text(input.name, 64),
          text(input.course, 80),
        );
        return { id };
      }
      if (operation === "profile") {
        commercial.requireSeat(ws);
        const groupId = school ? ownGroup(input.groupId) : null;
        const guardian = school
          ? null
          : owner && input.responsible
            ? text(input.responsible, 64)
            : subject;
        if (
          guardian &&
          guardian !== subject &&
          commercial.access(guardian, ws).role !== "guardian"
        )
          fail(403, "forbidden");
        const id = randomUUID();
        db.prepare(
          "INSERT INTO learning_profiles(id,workspace_id,guardian,group_id,alias,level) VALUES(?,?,?,?,?,?)",
        ).run(
          id,
          ws,
          guardian,
          groupId,
          text(input.alias, 32, 2),
          level(input.level),
        );
        return { id };
      }
      if (
        operation === "level" ||
        operation === "entry" ||
        operation === "restore"
      ) {
        const profile = getProfile();
        if (operation === "restore") {
          if (profile.archived) {
            commercial.requireSeat(ws);
            db.prepare(
              "UPDATE learning_profiles SET archived=0 WHERE id=?",
            ).run(profile.id);
          }
          return { ok: true };
        }
        if (profile.archived) fail(409, "archived");
        if (operation === "level") {
          db.prepare("UPDATE learning_profiles SET level=? WHERE id=?").run(
            level(input.level),
            profile.id,
          );
          return { ok: true };
        }
        const code = randomBytes(8).toString("hex").toUpperCase();
        db.prepare(
          "UPDATE learning_profiles SET entry_hash=?,entry_until=?,session_hash=NULL,session_until=NULL WHERE id=?",
        ).run(hash(code), now() + 15 * 60_000, profile.id);
        return { code };
      }
      if (operation !== "assign") fail(400, "invalid_input");
      if (input.rights !== true) fail(400, "rights_required");
      const groupId = input.groupId ? ownGroup(input.groupId) : null;
      const targets = groupId
        ? profiles.filter((p) => p.groupId === groupId && !p.archived)
        : [getProfile()].filter((p) => !p.archived);
      if (!targets.length) fail(409, "empty_target");
      if (
        db
          .prepare(
            "SELECT count(*) AS n FROM learning_materials WHERE workspace_id=?",
          )
          .get(ws).n >= 500
      )
        fail(409, "limit_reached");
      const choices = Array.isArray(input.choices)
        ? input.choices.map((item) => text(item, 160))
        : [];
      if (
        choices.length !== 3 ||
        new Set(choices.map((item) => item.toLowerCase())).size !== 3 ||
        !Number.isInteger(input.correct) ||
        input.correct < 0 ||
        input.correct > 2
      )
        fail(400, "invalid_input");
      const id = randomUUID();
      db.prepare(
        "INSERT INTO learning_materials VALUES(?,?,?,?,?,?,?,?,?,?)",
      ).run(
        id,
        ws,
        text(input.title, 100),
        text(input.passage, 12000, 12),
        text(input.question, 250, 4),
        JSON.stringify(choices),
        input.correct,
        text(input.hint, 250, 4),
        level(input.level),
        now(),
      );
      const insert = db.prepare(
        "INSERT INTO learning_tasks(id,profile_id,material_id) VALUES(?,?,?)",
      );
      for (const p of targets) insert.run(randomUUID(), p.id, id);
      return { assigned: targets.length };
    });
  }

  function student(token, operation, input = {}) {
    if (typeof token !== "string" || !input || typeof input !== "object")
      fail(401, "invalid_credentials");
    const entering = operation === "enter";
    const credential = entering
      ? token.replace(/[ -]/g, "").toUpperCase()
      : token;
    if (!(entering ? /^[A-F0-9]{16}$/ : /^[A-Za-z0-9_-]{43}$/).test(credential))
      fail(401, "invalid_credentials");
    if (entering) {
      const at = now();
      const window = db
        .prepare(
          `INSERT INTO rate_limits(bucket,attempts,until_ms)
        VALUES('student-entry',1,?) ON CONFLICT(bucket) DO UPDATE SET
        attempts=CASE WHEN until_ms<=? THEN 1 ELSE attempts+1 END,
        until_ms=CASE WHEN until_ms<=? THEN excluded.until_ms ELSE until_ms END
        RETURNING attempts,until_ms`,
        )
        .get(at + 60000, at, at);
      if (window.attempts > 240)
        throw new IdentityError(
          429,
          "rate_limited",
          Math.ceil((window.until_ms - at) / 1000),
        );
    }
    return atomic(db, () => {
      const statement = entering
        ? "SELECT id,workspace_id,alias,level FROM learning_profiles WHERE entry_hash=? AND entry_until>? AND archived=0"
        : "SELECT id,workspace_id,alias,level FROM learning_profiles WHERE session_hash=? AND session_until>? AND archived=0";
      const profile = db.prepare(statement).get(hash(credential), now());
      if (!profile) fail(401, "invalid_credentials");
      if (operation === "student-logout") {
        db.prepare(
          "UPDATE learning_profiles SET session_hash=NULL,session_until=NULL WHERE id=?",
        ).run(profile.id);
        return { ok: true };
      }
      if (!commercial.license(profile.workspace_id).active)
        fail(403, "license_inactive");
      if (entering) {
        const studentToken = randomBytes(32).toString("base64url");
        db.prepare(
          "UPDATE learning_profiles SET entry_hash=NULL,entry_until=NULL,session_hash=?,session_until=? WHERE id=?",
        ).run(hash(studentToken), now() + 30 * 60_000, profile.id);
        return { studentToken };
      }
      if (operation === "submit") {
        if (
          !Number.isInteger(input.choice) ||
          input.choice < 0 ||
          input.choice > 2 ||
          ![0, 1].includes(input.revision)
        )
          fail(400, "invalid_input");
        const task = db
          .prepare(
            `SELECT t.id,t.attempts,t.completed_at,m.correct FROM learning_tasks t
          JOIN learning_materials m ON m.id=t.material_id WHERE t.id=? AND t.profile_id=? AND m.workspace_id=?`,
          )
          .get(text(input.taskId, 64), profile.id, profile.workspace_id);
        if (!task) fail(404, "not_found");
        if (task.completed_at === null && task.attempts === input.revision) {
          const right = input.choice === task.correct;
          db.prepare(
            "UPDATE learning_tasks SET attempts=attempts+1,understood=?,completed_at=? WHERE id=?",
          ).run(
            Number(right),
            right || task.attempts === 1 ? now() : null,
            task.id,
          );
        }
        return { ok: true };
      }
      if (operation !== "student-work") fail(400, "invalid_input");
      const tasks = db
        .prepare(
          `SELECT t.id,m.title,m.level,t.attempts,t.understood,t.completed_at AS completedAt
        FROM learning_tasks t JOIN learning_materials m ON m.id=t.material_id
        WHERE t.profile_id=? AND m.workspace_id=? ORDER BY t.rowid DESC`,
        )
        .all(profile.id, profile.workspace_id);
      const selected = input.taskId
        ? tasks.find((t) => t.id === input.taskId)
        : (tasks.find((t) => t.completedAt === null) ?? tasks[0]);
      if (input.taskId && !selected) fail(404, "not_found");
      const detail =
        selected &&
        db
          .prepare(
            `SELECT m.passage,m.question,m.choices,
        CASE WHEN t.attempts>0 THEN m.hint END AS hint FROM learning_tasks t JOIN learning_materials m ON m.id=t.material_id
        WHERE t.id=? AND t.profile_id=? AND m.workspace_id=?`,
          )
          .get(selected.id, profile.id, profile.workspace_id);
      return {
        alias: profile.alias,
        level: profile.level,
        tasks,
        activity: detail
          ? { ...selected, ...detail, choices: JSON.parse(detail.choices) }
          : null,
      };
    });
  }
  return { adult, student };
}
