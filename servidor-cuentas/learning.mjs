import {
  reserveAssignments,
  workspacePlan,
  workspaceUsage,
} from "./plan-usage.mjs";
import {
  classroomBookMaxCharacters,
  classroomBookMaxPages,
  paginateClassroomBook,
} from "./classroom-book.mjs";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { IdentityError } from "./store.mjs";
import { initializeReaderCredentials } from "./direct-accounts.mjs";
import {
  initializeWeeklyReading,
  readingWeek,
  weeklyReading,
} from "./weekly-reading.mjs";
import { exportProfile, initializeProfilePrivacy } from "./profile-privacy.mjs";
import { initializePathway, pathwayReport, savePathway } from "./pathway.mjs";
import { pathwayCatalog, skillNames, stageSkills } from "./pathway-catalog.mjs";
import {
  createParentConsent,
  initializeParentConsent,
} from "./parent-consent.mjs";
import { initializeSchoolConsent } from "./school-consent.mjs";
import { groupPathway } from "./group-pathway.mjs";
import {
  initializeReadingAnswers,
  readingFeedback,
} from "./reading-answers.mjs";
import {
  companionText,
  followUpBaseline,
  followUpDays,
  initializeFollowUpLocations,
  initializeFollowUpObservations,
  initializeReadingFollowUps,
  readingOpensAt,
  prepareScheduledReadings,
  saveFollowUpObservation,
} from "./reading-follow-up.mjs";
import {
  assignWorkshop,
  initializeWorkshopAssignments,
  initializeWorkshopObservations,
  saveWorkshopObservations,
  workshopAssignment,
  prepareWorkshopAssignments,
  workshopGroupProgress,
  workshopObservationSkills,
  workshopObservationReport,
} from "./workshop-assignments.mjs";

export function migrateLearningLibrary(db) {
  const columns = db
    .prepare("PRAGMA table_info(learning_materials)")
    .all()
    .map((row) => row.name);
  if (!columns.includes("author"))
    db.exec(
      "ALTER TABLE learning_materials ADD COLUMN author TEXT REFERENCES accounts(id) ON DELETE SET NULL",
    );
  if (!columns.includes("withdrawn_at"))
    db.exec("ALTER TABLE learning_materials ADD COLUMN withdrawn_at INTEGER");
  if (!columns.includes("fingerprint"))
    db.exec("ALTER TABLE learning_materials ADD COLUMN fingerprint TEXT");
  db.exec(`
    CREATE INDEX IF NOT EXISTS learn_task_material_profile ON learning_tasks(material_id,profile_id);
    CREATE INDEX IF NOT EXISTS learn_library_scope ON learning_materials(workspace_id,author,withdrawn_at);
    CREATE UNIQUE INDEX IF NOT EXISTS learn_library_content ON learning_materials(workspace_id,author,fingerprint)
      WHERE withdrawn_at IS NULL AND fingerprint IS NOT NULL;
  `);
  initializeWeeklyReading(db);
}

export function initializeClassroomBooks(db) {
  const columns = db.prepare("PRAGMA table_info(learning_materials)").all();
  if (!columns.some(({ name }) => name === "format"))
    db.exec(
      "ALTER TABLE learning_materials ADD COLUMN format TEXT CHECK(format IS NULL OR format='book')",
    );
}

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
  migrateLearningLibrary(db);
  initializeClassroomBooks(db);
  initializeProfilePrivacy(db);
  initializeParentConsent(db);
  initializeSchoolConsent(db);
  initializePathway(db);
  initializeWorkshopAssignments(db);
  initializeWorkshopObservations(db);
  initializeReadingAnswers(db);
  initializeReadingFollowUps(db);
  initializeFollowUpObservations(db);
  initializeFollowUpLocations(db);
  initializeReaderCredentials(db);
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
function materialFields(input) {
  const title = text(input.title, 100);
  const format = input.format;
  if (format !== undefined && format !== "book") fail(400, "invalid_input");
  if (format === "book") {
    const passage = text(input.passage, classroomBookMaxCharacters, 12);
    if (paginateClassroomBook(passage).length > classroomBookMaxPages)
      fail(400, "book_too_long");
    // The legacy table keeps these columns NOT NULL even without a question.
    return [title, passage, "", "[]", 0, "", level(input.level)];
  }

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
  return [
    title,
    text(input.passage, 12000, 12),
    text(input.question, 250, 4),
    JSON.stringify(choices),
    input.correct,
    text(input.hint, 250, 4),
    level(input.level),
  ];
}

function withMaterialFormat({ format, ...item }) {
  return format === "book" ? { ...item, format } : item;
}

const hash = (value) => createHash("sha256").update(value).digest("hex");
function creationId(key, workspace, subject, operation) {
  if (key === undefined) return randomUUID();
  if (
    typeof key !== "string" ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      key,
    )
  )
    fail(400, "invalid_input");
  // A retry identifies the same record only within this adult, workspace and operation.
  return hash(
    JSON.stringify([workspace, subject, operation, key.toLowerCase()]),
  );
}
const adultReadOperations = new Set(["dashboard", "report", "group-path-report"]);
const studentReadOperations = new Set(["student-session", "student-work", "workshop-open"]);

function atomic(db, action, readOnly = false) {
  // WAL can give readers a committed snapshot while another connection writes.
  const nested = db.isTransaction;
  db.exec(nested ? "SAVEPOINT learning_action" : readOnly ? "BEGIN" : "BEGIN IMMEDIATE");
  try {
    const result = action();
    db.exec(nested ? "RELEASE learning_action" : "COMMIT");
    return result;
  } catch (error) {
    if (db.isTransaction)
      db.exec(nested ? "ROLLBACK TO learning_action; RELEASE learning_action" : "ROLLBACK");
    throw error;
  }
}

function deniedStudentAccess(entering, status, reason) {
  if (entering) return { entryFailure: { status, reason } };
  fail(status, reason);
}

export function createLearning(
  db,
  now,
  commercial,
  parentConsent = createParentConsent(db, now, false, () => false),
  schoolConsent = null,
) {
  const taskProgressColumns =
    "t.id,t.attempts,CASE WHEN m.format IS NULL THEN t.understood END AS understood,t.completed_at AS completedAt";
  const taskMaterialJoin =
    "FROM learning_tasks t JOIN learning_materials m ON m.id=t.material_id LEFT JOIN reading_follow_ups f ON f.task_id=t.id";
  const visibleTasks =
    "WHERE t.profile_id=? AND m.workspace_id=? AND m.withdrawn_at IS NULL AND (f.opens_at IS NULL OR f.opens_at<=?) ORDER BY t.rowid DESC";
  const studentProgress = db.prepare(
    `SELECT ${taskProgressColumns} ${taskMaterialJoin} ${visibleTasks}`,
  );
  const studentTasks = db.prepare(
    `SELECT ${taskProgressColumns},m.title,m.level,m.format,c.activity_key AS editorialKey
    ${taskMaterialJoin} LEFT JOIN reading_path_materials c ON c.material_id=m.id
    ${visibleTasks}`,
  );
  const studentWeekGoal = db.prepare(
    `SELECT target,(SELECT count(*) FROM learning_tasks t
      WHERE t.profile_id=g.profile_id AND t.completed_at BETWEEN ? AND ?) AS finished
    FROM reading_week_targets g WHERE g.profile_id=? AND g.week_id=?`,
  );
  const failedEntryCount = db.prepare(`
    INSERT INTO rate_limits(bucket,attempts,until_ms)
    VALUES('student-entry',1,?) ON CONFLICT(bucket) DO UPDATE SET
    attempts=CASE WHEN until_ms<=? THEN 1 ELSE attempts+1 END,
    until_ms=CASE WHEN until_ms<=? THEN excluded.until_ms ELSE until_ms END
    RETURNING attempts,until_ms
  `);
  const studentProfile = (condition) => db.prepare(`
    SELECT p.id,p.workspace_id,p.alias,p.level,p.synthetic_declared_at,
    c.parent,c.version,c.accepted_at,c.revoked_at,
    sc.parent AS schoolParent,sc.agreement_ref AS agreement,sc.version AS schoolVersion,sc.revoked_at AS schoolRevokedAt,
    EXISTS(SELECT 1 FROM workspace_members m WHERE m.workspace_id=p.workspace_id AND m.subject=c.parent AND m.role='owner') AS parentOwnsSpace
    FROM learning_profiles p LEFT JOIN parent_consents c ON c.profile_id=p.id
    LEFT JOIN school_consents sc ON sc.profile_id=p.id
    WHERE ${condition} AND p.archived=0
  `);
  const profileByCode = studentProfile("p.entry_hash=? AND p.entry_until>?");
  const profileBySession = studentProfile("p.session_hash=? AND p.session_until>?");
  const profileById = studentProfile("p.id=?");
  const credentialByUsername = db.prepare(
    "SELECT profile_id,password_hash FROM reader_credentials WHERE username=?",
  );
  const saveCredential = db.prepare(
    `INSERT INTO reader_credentials(profile_id,username,salt,password_hash,set_by,updated_at) VALUES(?,?,?,?,?,?)
    ON CONFLICT(profile_id) DO UPDATE SET username=excluded.username,salt=excluded.salt,
    password_hash=excluded.password_hash,set_by=excluded.set_by,updated_at=excluded.updated_at`,
  );
  const groupCount = db.prepare(
    "SELECT count(*) AS n FROM learning_groups WHERE workspace_id=?",
  );
  // «Colegio gratuito» allows one group. Existing groups are never removed.
  function groupsFull(ws, access) {
    const { groups } = workspacePlan(access, access.kind);
    return groups !== undefined && groupCount.get(ws).n >= groups;
  }
  function storeCredential(profileId, credential, subject) {
    const taken = credentialByUsername.get(credential.username);
    if (taken && taken.profile_id !== profileId) fail(409, "username_taken");
    saveCredential.run(
      profileId,
      credential.username,
      credential.salt,
      credential.hash,
      subject,
      now(),
    );
  }
  function studentConsentMissing(profile) {
    return (
      profile.synthetic_declared_at === null &&
      !(profile.schoolParent
        ? schoolConsent?.canProcess(
            {
              parent: profile.schoolParent,
              agreement_ref: profile.agreement,
              version: profile.schoolVersion,
              revoked_at: profile.schoolRevokedAt,
            },
            profile.workspace_id,
          )
        : profile.parentOwnsSpace &&
          parentConsent.canProcess(profile, profile.parent))
    );
  }
  function openStudentSession(profile, term) {
    const studentToken = randomBytes(32).toString("base64url");
    db.prepare(
      "UPDATE learning_profiles SET entry_hash=NULL,entry_until=NULL,session_hash=?,session_until=? WHERE id=?",
    ).run(
      hash(studentToken),
      Math.min(now() + 30 * 60_000, term.endsAt ?? Infinity),
      profile.id,
    );
    return { studentToken };
  }
  const assignedWorkshops = prepareWorkshopAssignments(db);
  const upcomingReadings = prepareScheduledReadings(db);
  const taskForStudent = db.prepare(`
    SELECT t.id,t.attempts,t.completed_at,m.correct,m.format ${taskMaterialJoin}
    WHERE t.id=? AND t.profile_id=? AND m.workspace_id=? AND m.withdrawn_at IS NULL
      AND (f.opens_at IS NULL OR f.opens_at<=?)
  `);
  const finishBook = db.prepare(
    "UPDATE learning_tasks SET completed_at=? WHERE id=? AND completed_at IS NULL",
  );
  const saveAnswer = db.prepare("INSERT INTO reading_task_answers(task_id,revision,choice) VALUES(?,?,?)");
  const saveAttempt = db.prepare("UPDATE learning_tasks SET attempts=attempts+1,understood=?,completed_at=? WHERE id=?");

  // `credential` holds a reader password the caller already derived ({ username, salt, hash }).
  function adult(subject, operation, input = {}, credential = null) {
    if (!input || typeof input !== "object" || Array.isArray(input))
      fail(400, "invalid_input");
    if (credential && operation !== "profile" && operation !== "reader-credentials")
      fail(400, "invalid_input");
    if (operation === "school-consent-list") return schoolConsent.list(subject);
    if (operation === "preview-school-consent") {
      const { schoolName, groupName } = schoolConsent.preview(subject, input);
      return { schoolName, groupName };
    }
    if (operation === "accept-school-consent")
      return atomic(db, () =>
        schoolConsent.accept(subject, input, text, level),
      );
    if (operation === "withdraw-school-consent")
      return atomic(db, () => schoolConsent.withdraw(subject, input));
    if (operation === "export-school-consent") {
      const profile = schoolConsent
        .list(subject)
        .records.find((record) => record.id === input.profileId);
      if (!profile) fail(404, "not_found");
      const row = db
        .prepare(
          "SELECT workspace_id,level,archived FROM learning_profiles WHERE id=?",
        )
        .get(profile.id);
      const { acceptedAt, revokedAt, version, ...identity } = profile;
      return {
        ...exportProfile(
          db,
          {
            ...identity,
            ...row,
            syntheticDeclaredAt: null,
            parentConsent: { acceptedAt, revokedAt, version },
          },
          row.workspace_id,
        ),
        school: identity.schoolName,
        group: identity.groupName,
      };
    }
    const ws = text(input.workspaceId, 64);
    const readOnly = adultReadOperations.has(operation);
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
          `SELECT p.id,p.alias,p.level,p.group_id AS groupId,p.guardian AS guardianId,p.archived,p.synthetic_declared_at AS syntheticDeclaredAt,
        c.version,c.accepted_at,c.revoked_at,
        sc.profile_id IS NOT NULL AS schoolReader,sc.parent AS schoolParent,sc.agreement_ref AS agreement,
        sc.version AS schoolVersion,sc.accepted_at AS schoolAcceptedAt,sc.revoked_at AS schoolRevokedAt,
        COUNT(t.id) AS assigned, COUNT(t.completed_at) AS finished, COALESCE(SUM(t.understood),0) AS understood,
        COUNT(CASE WHEN m.format='book' THEN t.completed_at END) AS booksFinished,
        (SELECT rc.username FROM reader_credentials rc WHERE rc.profile_id=p.id) AS username
        FROM learning_profiles p LEFT JOIN learning_groups g ON g.id=p.group_id AND g.workspace_id=p.workspace_id
        LEFT JOIN learning_tasks t ON t.profile_id=p.id
        LEFT JOIN learning_materials m ON m.id=t.material_id
        LEFT JOIN parent_consents c ON c.profile_id=p.id
        LEFT JOIN school_consents sc ON sc.profile_id=p.id
        WHERE p.workspace_id=? AND (?=1 OR (?=1 AND g.teacher=?) OR (?=0 AND p.guardian=?))
        AND (c.profile_id IS NULL OR (?=1 AND c.parent=?))
        GROUP BY p.id ORDER BY p.alias,p.id`,
        )
        .all(
          ws,
          Number(owner),
          Number(school),
          subject,
          Number(school),
          subject,
          Number(owner),
          subject,
        )
        .flatMap(
          ({
            version,
            accepted_at,
            revoked_at,
            schoolReader,
            schoolParent,
            agreement,
            schoolVersion,
            schoolAcceptedAt,
            schoolRevokedAt,
            booksFinished,
            username,
            ...fields
          }) => {
            // The reader's sign-in name is shown to the adults who manage the profile. Never the password.
            const profile = username === null ? fields : { ...fields, username };
            if (schoolReader) {
              const processingAllowed = Boolean(
                schoolConsent?.canProcess(
                  {
                    parent: schoolParent,
                    agreement_ref: agreement,
                    version: schoolVersion,
                    revoked_at: schoolRevokedAt,
                  },
                  ws,
                ),
              );
              if (
                !owner &&
                (!processingAllowed ||
                  !access.active ||
                  profile.archived ||
                  !schoolConsent?.verifiedMailbox(subject))
              )
                return [];
              return [
                {
                  ...profile,
                  schoolReader: true,
                  processingAllowed,
                  ...(processingAllowed && booksFinished > 0 && { booksFinished }),
                  ...(!processingAllowed && {
                    assigned: 0,
                    finished: 0,
                    understood: 0,
                  }),
                  ...(owner && {
                    schoolConsent: {
                      version: schoolVersion,
                      acceptedAt: schoolAcceptedAt,
                      revokedAt: schoolRevokedAt,
                    },
                  }),
                },
              ];
            }
            if (accepted_at === null)
              return booksFinished > 0 ? { ...profile, booksFinished } : profile;
            const processingAllowed = parentConsent.canProcess(
              { version, accepted_at, revoked_at },
              subject,
            );
            return {
              ...profile,
              ...(processingAllowed && booksFinished > 0 && { booksFinished }),
              ...(!processingAllowed && {
                assigned: 0,
                finished: 0,
                understood: 0,
              }),
              processingAllowed,
              parentConsent: {
                version,
                acceptedAt: accepted_at,
                revokedAt: revoked_at,
              },
            };
          },
        );
      function allowsProcessing(profile) {
        return profile.parentConsent || profile.schoolReader
          ? Boolean(profile.processingAllowed)
          : profile.syntheticDeclaredAt !== null;
      }
      function requireProcessing(profile) {
        if (profile.parentConsent || profile.schoolReader) {
          if (!profile.processingAllowed) fail(403, "processing_blocked");
        } else if (profile.syntheticDeclaredAt === null)
          fail(403, "synthetic_required");
      }
      const getProfile = () => {
        const profile = profiles.find((p) => p.id === input.profileId);
        if (!profile) fail(404, "not_found");
        return profile;
      };
      const ownGroup = (id) => {
        if (!groups.some((g) => g.id === id)) fail(404, "not_found");
        return id;
      };
      const groupFromInput = () => {
        if (!school) fail(403, "forbidden");
        const id = text(input.groupId, 64);
        const group = groups.find((item) => item.id === id);
        if (!group) fail(404, "not_found");
        return group;
      };
      const groupReaders = (id) =>
        profiles.filter(
          (reader) =>
            reader.groupId === id &&
            !reader.archived &&
            allowsProcessing(reader),
        );
      if (operation === "group-path-report") {
        const group = groupFromInput();
        const focus = input.focus;
        const workshopFocus = input.workshopFocus;
        if (
          focus !== undefined &&
          (!focus ||
            typeof focus.stage !== "string" ||
            !Object.hasOwn(stageSkills, focus.stage) ||
            !stageSkills[focus.stage].includes(focus.skill))
        )
          fail(400, "invalid_input");
        if (
          workshopFocus !== undefined &&
          (focus !== undefined || !workshopFocus ||
            typeof workshopFocus.stage !== "string" ||
            !Object.hasOwn(stageSkills, workshopFocus.stage) ||
            !["primera", "nuevo"].includes(workshopFocus.variant) ||
            !workshopObservationSkills.includes(workshopFocus.skill))
        ) fail(400, "invalid_input");
        return groupPathway(
          db,
          group,
          groupReaders(group.id),
          ws,
          now(),
          access.active,
          focus,
          workshopFocus,
        );
      }
      const catalogForAssignment = (key) => {
        const item = pathwayCatalog.find((entry) => entry.key === key);
        if (
          !item ||
          db
            .prepare(
              "SELECT 1 FROM reading_path_withdrawals WHERE workspace_id=? AND activity_key=?",
            )
            .get(ws, item.key)
        )
          fail(404, "not_found");
        return item;
      };
      let catalogEntry;
      let followUp;
      let selectedReaders;
      const assignToSelection = operation === "group-path-assign-selected";
      const fromGroupPath = operation === "group-path-assign" || assignToSelection;
      if (fromGroupPath) {
        const group = groupFromInput();
        if (!access.active) fail(403, "license_inactive");
        if (input.rights !== true) fail(400, "rights_required");
        catalogEntry = catalogForAssignment(input.activityKey);
        if (assignToSelection) {
          if (!Array.isArray(input.readerIds) || !input.readerIds.length)
            fail(400, "invalid_input");
          selectedReaders = new Set(
            input.readerIds.map((id) => text(id, 64)),
          );
        } else if (input.readerIds !== undefined) fail(400, "invalid_input");
        input = { ...catalogEntry, groupId: group.id, rights: true };
        operation = "assign";
      }
      if (
        ["path-report", "path-save", "path-assign", "path-follow-up", "path-follow-up-observe"].includes(
          operation,
        )
      ) {
        const profile = getProfile();
        if (profile.parentConsent || profile.schoolReader)
          requireProcessing(profile);
        const editable = Boolean(
          access.active &&
          !profile.archived &&
          (profile.processingAllowed || profile.syntheticDeclaredAt !== null),
        );
        if (operation === "path-report")
          return {
            ...pathwayReport(db, profile, ws, now(), editable),
            groupName:
              groups.find((group) => group.id === profile.groupId)?.name ??
              null,
          };
        if (!editable) fail(403, "read_only");
        if (operation === "path-save")
          return savePathway(db, profile, now(), input);
        if (operation === "path-follow-up-observe")
          return saveFollowUpObservation(
            db, profile.id, ws, now(), text(input.followUpId, 64), input,
          );
        if (operation === "path-follow-up") {
          if (input.rights !== true || !followUpDays.includes(input.days))
            fail(400, "invalid_input");
          const at = now();
          const baseline = followUpBaseline(
            db,
            text(input.baselineId, 64),
            profile.id,
            ws,
            at,
          );
          const paired = baseline && companionText(baseline.key);
          if (!baseline || baseline.level !== profile.level || !paired)
            fail(404, "not_found");
          catalogEntry = catalogForAssignment(paired);
          const opensAt = readingOpensAt(at, input.days);
          followUp = { baselineId: baseline.id, opensAt };
          input = { ...catalogEntry, profileId: profile.id, rights: true };
          operation = "assign";
        } else {
          if (
            input.rights !== true ||
            input.groupId ||
            !["profile", "group"].includes(input.target)
          )
            fail(400, "invalid_input");
          if (input.target === "group" && (!school || !profile.groupId))
            fail(403, "forbidden");
          catalogEntry = catalogForAssignment(input.activityKey);
          // The server owns the original passage and answer. Ignore any content from the client.
          input = {
            ...catalogEntry,
            ...(input.target === "group"
              ? { groupId: ownGroup(profile.groupId) }
              : { profileId: profile.id }),
            rights: true,
          };
          operation = "assign";
        }
      }
      if (
        ["export-profile", "rectify-alias", "confirm-synthetic"].includes(
          operation,
        )
      ) {
        if (!owner) fail(403, "forbidden");
        const profile = getProfile();
        if (operation === "export-profile")
          return exportProfile(db, profile, ws);
        if (operation === "rectify-alias") {
          db.prepare(
            "UPDATE learning_profiles SET alias=? WHERE id=? AND workspace_id=?",
          ).run(text(input.alias, 32, 2), profile.id, ws);
        } else {
          if (profile.parentConsent || profile.schoolReader)
            fail(403, "processing_blocked");
          if (input.synthetic !== true) fail(400, "synthetic_required");
          db.prepare(
            "UPDATE learning_profiles SET synthetic_declared_at=?,synthetic_declared_by=?,entry_hash=NULL,entry_until=NULL,session_hash=NULL,session_until=NULL WHERE id=? AND workspace_id=? AND synthetic_declared_at IS NULL",
          ).run(now(), subject, profile.id, ws);
        }
        return { ok: true };
      }
      if (operation === "revoke-parent-consent") {
        const profile = getProfile();
        if (!owner || !profile.parentConsent || input.confirm !== true)
          fail(403, "forbidden");
        parentConsent.revoke(profile.id);
        return { ok: true };
      }
      if (operation === "weekly-report" || operation === "weekly-save") {
        const profile = getProfile();
        if (
          profile.parentConsent ||
          profile.schoolReader ||
          operation === "weekly-save"
        )
          requireProcessing(profile);
        const plan = workspacePlan(access, access.kind);
        const report = weeklyReading(
          db,
          now(),
          operation,
          profile,
          access.active,
          input,
          plan.historyWeeks,
        );
        if (operation === "weekly-save") return report;
        const group = groups.find(({ id }) => id === profile.groupId);
        const readers = group && groupReaders(group.id);
        const canReviewWorkshop = allowsProcessing(profile);
        return {
          ...report,
          summary: {
            weeks: plan.historyWeeks,
            printable: Boolean(plan.printableSummary),
          },
          workshopAssignments: canReviewWorkshop
            ? assignedWorkshops.all(profile.id)
            : [],
          workshopEvidence: canReviewWorkshop
            ? workshopObservationReport(db, profile.id)
            : [],
          workshopGroup:
            group && readers && access.active
              ? {
                  id: group.id,
                  name: group.name,
                  progress: workshopGroupProgress(db, readers),
                }
              : null,
        };
      }
      if (operation === "workshop-observe") {
        const profile = getProfile();
        requireProcessing(profile);
        if (!access.active || profile.archived) fail(403, "read_only");
        return saveWorkshopObservations(
          db, profile.id, text(input.assignmentId, 64), now(), input.changes,
        );
      }
      if (
        operation === "workshop-assign" ||
        operation === "group-workshop-assign" ||
        operation === "group-workshop-assign-selected"
      ) {
        if (!access.active) fail(403, "read_only");
        const stage = level(input.stage);
        if (!["primera", "nuevo"].includes(input.variant))
          fail(400, "invalid_input");
        let targets;
        if (operation !== "workshop-assign") {
          const group = groupFromInput();
          if (input.rights !== true) fail(400, "rights_required");
          targets = groupReaders(group.id).filter(
            (reader) => reader.level === stage,
          );
          if (operation === "group-workshop-assign-selected") {
            if (!Array.isArray(input.readerIds) || !input.readerIds.length)
              fail(400, "invalid_input");
            const selected = new Set(input.readerIds.map((id) => text(id, 64)));
            targets = targets.filter((reader) => selected.has(reader.id));
            if (targets.length !== selected.size)
              fail(409, "group_selection_changed");
          } else if (input.readerIds !== undefined) fail(400, "invalid_input");
        } else {
          const profile = getProfile();
          requireProcessing(profile);
          if (profile.archived) fail(403, "read_only");
          if (!["profile", "group"].includes(input.target))
            fail(400, "invalid_input");
          if (profile.level !== stage) fail(409, "workshop_scope_changed");
          targets = [profile];
          if (input.target === "group") {
            if (!school || !profile.groupId) fail(403, "forbidden");
            if (profile.groupId !== input.groupId)
              fail(409, "workshop_scope_changed");
            ownGroup(profile.groupId);
            targets = groupReaders(profile.groupId);
          }
        }
        if (!targets.length) fail(409, "empty_target");
        const at = now();
        const assigned = assignWorkshop(
          db,
          targets,
          stage,
          input.variant,
          at,
          randomUUID,
        );
        reserveAssignments(db, ws, access.kind, access, at, assigned);
        return { assigned };
      }
      const materialForAdult = () => {
        const item = db
          .prepare(
            `SELECT id,title,level,passage,question,choices,correct,hint,format FROM learning_materials
          WHERE workspace_id=? AND id=? AND withdrawn_at IS NULL AND (?=1 OR author=?)`,
          )
          .get(ws, text(input.materialId, 64), Number(owner), subject);
        if (!item) fail(404, "not_found");
        if (item.format === "book")
          return { id: item.id, title: item.title, level: item.level, passage: item.passage, format: item.format };
        return withMaterialFormat({ ...item, choices: JSON.parse(item.choices) });
      };
      if (operation === "material") return { material: materialForAdult() };
      if (operation === "withdraw-material") {
        if (input.confirm !== true) fail(400, "confirmation_required");
        const { id } = materialForAdult();
        db.prepare(
          "INSERT OR IGNORE INTO reading_path_withdrawals SELECT ?,activity_key FROM reading_path_materials WHERE material_id=?",
        ).run(ws, id);
        db.prepare(
          "DELETE FROM reading_path_materials WHERE material_id=?",
        ).run(id);
        db.prepare(
          "DELETE FROM reading_task_answers WHERE task_id IN (SELECT id FROM learning_tasks WHERE material_id=?)",
        ).run(id);
        db.prepare(
          "DELETE FROM learning_tasks WHERE material_id=? AND completed_at IS NULL",
        ).run(id);
        if (
          db
            .prepare("SELECT 1 FROM learning_tasks WHERE material_id=? LIMIT 1")
            .get(id)
        ) {
          db.prepare(
            `UPDATE learning_materials SET title='Lectura retirada',passage='',question='',choices='[]',correct=0,hint='',
            fingerprint=NULL,author=NULL,withdrawn_at=? WHERE id=?`,
          ).run(now(), id);
        } else db.prepare("DELETE FROM learning_materials WHERE id=?").run(id);
        return { ok: true };
      }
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
          personal: access.personal,
          active: access.active,
          ...(school && { booksEnabled: true }),
          ...(school && groupsFull(ws, access) && { groupsFull: true }),
          realReadersEnabled: parentConsent.canCreate(subject, access),
          schoolReadersEnabled: Boolean(
            school &&
            owner &&
            access.active &&
            schoolConsent?.approval(ws) &&
            schoolConsent.verifiedMailbox(subject),
          ),
          groups,
          profiles,
          team,
          materials: db
            .prepare(
              `SELECT id,title,level,format,CASE WHEN author=? THEN 'mine'
            WHEN EXISTS(SELECT 1 FROM reading_path_materials c WHERE c.material_id=learning_materials.id) THEN 'editorial'
            WHEN author IS NULL THEN 'unattributed' ELSE 'workspace' END AS origin FROM learning_materials
            WHERE workspace_id=? AND withdrawn_at IS NULL AND (?=1 OR author=?) ORDER BY rights_at DESC,rowid DESC`,
            )
            .all(subject, ws, Number(owner), subject)
            .map(withMaterialFormat),
        };
      }
      if (operation === "report") {
        const profile = getProfile();
        if (profile.parentConsent || profile.schoolReader)
          requireProcessing(profile);
        const tasks = db
          .prepare(
            `SELECT m.title,m.level,m.format,t.attempts,CASE WHEN m.format IS NULL THEN t.understood END AS understood,t.completed_at AS completedAt
          FROM learning_tasks t JOIN learning_materials m ON m.id=t.material_id
          WHERE t.profile_id=? AND m.workspace_id=? ORDER BY t.rowid DESC`,
          )
          .all(profile.id, ws).map(withMaterialFormat);
        return { profile, tasks };
      }
      if (operation === "archive") {
        const profile = getProfile();
        if (profile.schoolReader && !owner) fail(403, "forbidden");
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
          `DELETE FROM learning_materials WHERE workspace_id=? AND withdrawn_at IS NOT NULL AND NOT EXISTS
          (SELECT 1 FROM learning_tasks WHERE material_id=learning_materials.id)`,
        ).run(ws);
        return { ok: true };
      }
      if (!access.active) fail(403, "license_inactive");
      if (operation === "transfer") {
        if (!owner) fail(403, "forbidden");
        const profile = getProfile();
        if (profile.parentConsent || profile.schoolReader)
          fail(403, "processing_blocked");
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
        if (profile.guardianId === guardian && profile.groupId === groupId)
          return { ok: true };
        db.prepare(
          "UPDATE learning_profiles SET group_id=?,guardian=?,entry_hash=NULL,session_hash=NULL,entry_until=NULL,session_until=NULL WHERE id=?",
        ).run(groupId, guardian, profile.id);
        return { ok: true };
      }
      if (operation === "group" || operation === "update-group") {
        if (!school) fail(403, "forbidden");
        const name = text(input.name, 64),
          course = text(input.course, 80);
        const previous =
          operation === "update-group"
            ? groups.find((g) => g.id === input.groupId)
            : null;
        if (operation === "update-group" && !previous) fail(404, "not_found");
        if (!owner && input.responsible && input.responsible !== subject)
          fail(403, "forbidden");
        const teacher =
          previous && input.responsible === undefined
            ? previous.teacher
            : owner && input.responsible
              ? text(input.responsible, 64)
              : subject;
        if (
          teacher &&
          teacher !== subject &&
          commercial.access(teacher, ws).role !== "teacher"
        )
          fail(403, "forbidden");
        if (previous) {
          db.prepare(
            "UPDATE learning_groups SET teacher=?,name=?,course=? WHERE id=? AND workspace_id=?",
          ).run(teacher, name, course, previous.id, ws);
          if (previous.teacher !== teacher)
            db.prepare(
              "UPDATE learning_profiles SET entry_hash=NULL,entry_until=NULL,session_hash=NULL,session_until=NULL WHERE workspace_id=? AND group_id=?",
            ).run(ws, previous.id);
          return { id: previous.id };
        }
        const id = creationId(input.creationId, ws, subject, operation);
        const prior = db
          .prepare(
            "SELECT teacher,name,course FROM learning_groups WHERE workspace_id=? AND id=?",
          )
          .get(ws, id);
        if (prior) {
          if (
            prior.teacher !== teacher ||
            prior.name !== name ||
            prior.course !== course
          )
            fail(409, "creation_conflict");
          return { id };
        }
        if (groupsFull(ws, access)) fail(409, "group_limit");
        if (groupCount.get(ws).n >= 120) fail(409, "limit_reached");
        db.prepare("INSERT INTO learning_groups VALUES(?,?,?,?,?)").run(
          id,
          ws,
          teacher,
          name,
          course,
        );
        return { id };
      }
      if (operation === "profile") {
        const real = ["parentConsent", "consentCode", "consentVersion"].some(
          (key) => Object.hasOwn(input, key),
        );
        if (real) {
          if (!parentConsent.canCreate(subject, access))
            fail(403, "parent_consent_unavailable");
          if (
            ["synthetic", "groupId", "responsible"].some((key) =>
              Object.hasOwn(input, key),
            )
          )
            fail(400, "invalid_input");
        } else if (input.synthetic !== true) fail(400, "synthetic_required");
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
        const alias = text(input.alias, 32, 2),
          stage = level(input.level);
        const id = creationId(input.creationId, ws, subject, operation);
        const prior = db
          .prepare(
            `SELECT p.guardian,p.group_id,p.alias,p.level,c.profile_id IS NOT NULL AS hasConsent,
            (SELECT username FROM reader_credentials WHERE profile_id=p.id) AS username
            FROM learning_profiles p LEFT JOIN parent_consents c ON c.profile_id=p.id WHERE p.workspace_id=? AND p.id=?`,
          )
          .get(ws, id);
        if (prior) {
          if (
            prior.guardian !== guardian ||
            prior.group_id !== groupId ||
            prior.alias !== alias ||
            prior.level !== stage ||
            Boolean(prior.hasConsent) !== real ||
            prior.username !== (credential?.username ?? null)
          )
            fail(409, "creation_conflict");
          return credential ? { id, username: credential.username } : { id };
        }
        commercial.requireSeat(ws);
        db.prepare(
          "INSERT INTO learning_profiles(id,workspace_id,guardian,group_id,alias,level,synthetic_declared_at,synthetic_declared_by) VALUES(?,?,?,?,?,?,?,?)",
        ).run(
          id,
          ws,
          guardian,
          groupId,
          alias,
          stage,
          real ? null : now(),
          real ? null : subject,
        );
        if (real) parentConsent.accept(id, ws, subject, input);
        if (!credential) return { id };
        storeCredential(id, credential, subject);
        return { id, username: credential.username };
      }
      if (operation === "reader-credentials") {
        // Same scope as a student code: an adult who manages this active profile.
        const profile = getProfile();
        requireProcessing(profile);
        if (profile.archived) fail(409, "archived");
        if (!credential) fail(400, "invalid_input");
        const username = credential.username ?? profile.username;
        if (!username) fail(400, "username_required");
        storeCredential(profile.id, { ...credential, username }, subject);
        // A reset closes the reader's open session. A first password leaves it alone.
        if (profile.username)
          db.prepare(
            "UPDATE learning_profiles SET session_hash=NULL,session_until=NULL WHERE id=?",
          ).run(profile.id);
        return { ok: true, username };
      }
      if (
        operation === "level" ||
        operation === "entry" ||
        operation === "restore"
      ) {
        const profile = getProfile();
        requireProcessing(profile);
        if (operation === "restore") {
          if (profile.schoolReader && !owner) fail(403, "forbidden");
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
        ).run(
          hash(code),
          Math.min(now() + 15 * 60_000, access.endsAt ?? Infinity),
          profile.id,
        );
        return { code };
      }
      if (!["assign", "save-material", "reuse-material"].includes(operation))
        fail(400, "invalid_input");
      if (input.rights !== true) fail(400, "rights_required");
      if (input.format === "book" && !school) fail(403, "forbidden");
      const groupId = input.groupId ? ownGroup(input.groupId) : null;
      if (groupId && input.profileId) fail(400, "invalid_input");
      let targets =
        operation === "save-material"
          ? []
          : groupId
            ? profiles.filter((p) => p.groupId === groupId && !p.archived)
            : [getProfile()].filter((p) => !p.archived);
      if (fromGroupPath)
        targets = targets.filter(
          (reader) =>
            reader.level === catalogEntry.level && allowsProcessing(reader),
        );
      if (selectedReaders) {
        targets = targets.filter((reader) => selectedReaders.has(reader.id));
        if (targets.length !== selectedReaders.size)
          fail(409, "group_selection_changed");
      }
      if (!targets.length && operation !== "save-material")
        fail(409, "empty_target");
      for (const profile of targets) requireProcessing(profile);
      let id;
      if (operation === "reuse-material") id = materialForAdult().id;
      if (catalogEntry)
        id = db
          .prepare(
            `SELECT m.id FROM reading_path_materials c JOIN learning_materials m ON m.id=c.material_id
        WHERE m.workspace_id=? AND m.withdrawn_at IS NULL AND c.activity_key=? LIMIT 1`,
          )
          .get(ws, catalogEntry.key)?.id;
      if (!id) {
        const fields = materialFields(input);
        const format = input.format ?? null;
        const fingerprint = hash(JSON.stringify(format ? [...fields, format] : fields));
        if (!catalogEntry)
          id = db
            .prepare(
              "SELECT id FROM learning_materials WHERE workspace_id=? AND author=? AND fingerprint=? AND withdrawn_at IS NULL",
            )
            .get(ws, subject, fingerprint)?.id;
        if (!id) {
          const materials = workspaceUsage(
            db,
            ws,
            access.kind,
            access,
            now(),
          ).materials;
          if (!catalogEntry && materials.used >= materials.limit)
            fail(409, "material_quota");
          id = randomUUID();
          db.prepare(
            `INSERT INTO learning_materials(id,workspace_id,title,passage,question,choices,correct,hint,level,rights_at,author,fingerprint,format)
            VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)`,
          ).run(
            id,
            ws,
            ...fields,
            now(),
            catalogEntry ? null : subject,
            fingerprint,
            format,
          );
        }
        if (catalogEntry)
          db.prepare(
            "INSERT OR IGNORE INTO reading_path_materials VALUES(?,?)",
          ).run(id, catalogEntry.key);
      }
      const insert = db.prepare(
        `INSERT INTO learning_tasks(id,profile_id,material_id)
        SELECT ?,?,? WHERE NOT EXISTS(SELECT 1 FROM learning_tasks WHERE profile_id=? AND material_id=?)`,
      );
      if (followUp) {
        const profile = targets[0];
        const prior = db
          .prepare(
            `
          SELECT f.baseline_task_id AS baselineId,f.opens_at AS opensAt
          FROM learning_tasks t LEFT JOIN reading_follow_ups f ON f.task_id=t.id
          WHERE t.profile_id=? AND t.material_id=?
        `,
          )
          .get(profile.id, id);
        if (prior) {
          if (prior.baselineId !== followUp.baselineId)
            fail(409, "already_assigned");
          return { materialId: id, assigned: 0, opensAt: prior.opensAt };
        }
        if (followUp.opensAt >= (access.endsAt ?? Infinity))
          fail(409, "follow_up_outside_term");
        const taskId = randomUUID();
        insert.run(taskId, profile.id, id, profile.id, id);
        db.prepare(
          "INSERT INTO reading_follow_ups(task_id,baseline_task_id,opens_at) VALUES(?,?,?)",
        ).run(taskId, followUp.baselineId, followUp.opensAt);
        reserveAssignments(db, ws, access.kind, access, now(), 1);
        return { materialId: id, assigned: 1, opensAt: followUp.opensAt };
      }
      let assigned = 0;
      for (const p of targets)
        assigned += insert.run(randomUUID(), p.id, id, p.id, id).changes;
      reserveAssignments(db, ws, access.kind, access, now(), assigned);
      return { materialId: id, assigned };
    }, readOnly);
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
    const readOnly = studentReadOperations.has(operation);
    const result = atomic(db, () => {
      const profile = (entering ? profileByCode : profileBySession).get(hash(credential), now());
      if (!profile) return deniedStudentAccess(entering, 401, "invalid_credentials");
      if (studentConsentMissing(profile))
        return deniedStudentAccess(entering, 401, "invalid_credentials");
      if (operation === "student-logout") {
        db.prepare(
          "UPDATE learning_profiles SET session_hash=NULL,session_until=NULL WHERE id=?",
        ).run(profile.id);
        return { ok: true };
      }
      const term = commercial.licenseTerm(profile.workspace_id);
      if (!term.active) return deniedStudentAccess(entering, 403, "license_inactive");
      if (operation === "student-session")
        return { scope: hash("leecontigo/library/" + profile.id) };
      if (entering) return openStudentSession(profile, term);
      if (operation === "workshop-open" || operation === "workshop-complete") {
        const assignment = workshopAssignment(
          db,
          profile.id,
          text(input.assignmentId, 64),
          operation === "workshop-complete" ? now() : undefined,
        );
        if (!assignment) fail(404, "not_found");
        return assignment;
      }
      if (operation === "complete-reading") {
        const at = now();
        const task = taskForStudent.get(text(input.taskId, 64), profile.id, profile.workspace_id, at);
        if (task?.format !== "book") fail(404, "not_found");
        finishBook.run(at, task.id);
        return { ok: true };
      }
      if (operation === "submit") {
        if (
          !Number.isInteger(input.choice) ||
          input.choice < 0 ||
          input.choice > 2 ||
          ![0, 1].includes(input.revision)
        )
          fail(400, "invalid_input");
        const at = now();
        const task = taskForStudent.get(text(input.taskId, 64), profile.id, profile.workspace_id, at);
        if (!task || task.format === "book") fail(404, "not_found");
        if (task.completed_at === null && task.attempts === input.revision) {
          const right = input.choice === task.correct;
          saveAnswer.run(task.id, input.revision, input.choice);
          saveAttempt.run(
            Number(right),
            right || task.attempts === 1 ? at : null,
            task.id,
          );
        }
        return { ok: true };
      }
      if (operation !== "student-work") fail(400, "invalid_input");
      const checkOnly = input.checkOnly === true;
      const at = now();
      const rows = (checkOnly ? studentProgress : studentTasks).all(
        profile.id,
        profile.workspace_id,
        at,
      );
      const workshops = assignedWorkshops.all(profile.id);
      const upcoming = upcomingReadings.all(
        profile.id,
        profile.workspace_id,
        at,
      );
      const week = readingWeek(at);
      const weekGoal =
        studentWeekGoal.get(week.start, at, profile.id, week.id) ?? null;
      const revision = hash(
        JSON.stringify([
          profile.id,
          profile.alias,
          profile.level,
          weekGoal,
          workshops,
          upcoming,
          rows.map(({ id, attempts, understood, completedAt }) => [
            id,
            attempts,
            understood,
            completedAt,
          ]),
        ]),
      );
      if (checkOnly) return { revision };

      const tasks = rows.map(({ editorialKey, ...row }) => {
        const task = withMaterialFormat(row);
        const entry = pathwayCatalog.find((item) => item.key === editorialKey);
        if (!entry) return task;
        return {
          ...task,
          skill: skillNames[entry.skill],
          ...(task.completedAt !== null && {
            vocabulary: { word: entry.word, meaning: entry.meaning },
          }),
        };
      });
      const selected = input.taskId
        ? tasks.find((t) => t.id === input.taskId)
        : (tasks.find((t) => t.completedAt === null && t.attempts > 0) ??
          tasks.find((t) => t.completedAt === null) ??
          tasks[0]);
      if (input.taskId && !selected) fail(404, "not_found");
      const detail =
        selected &&
        db
          .prepare(
            `SELECT m.passage,m.question,m.choices,c.activity_key AS key,first_answer.choice AS firstChoice,
        f.task_id IS NOT NULL AS isFollowUp,
        CASE WHEN t.attempts>0 THEN m.hint END AS hint,
        CASE WHEN t.completed_at IS NOT NULL AND c.activity_key IS NOT NULL THEN m.correct END AS reviewChoice
        FROM learning_tasks t JOIN learning_materials m ON m.id=t.material_id
        LEFT JOIN reading_path_materials c ON c.material_id=m.id
        LEFT JOIN reading_task_answers first_answer ON first_answer.task_id=t.id AND first_answer.revision=0
        LEFT JOIN reading_follow_ups f ON f.task_id=t.id
        WHERE t.id=? AND t.profile_id=? AND m.workspace_id=? AND m.withdrawn_at IS NULL`,
          )
          .get(selected.id, profile.id, profile.workspace_id);
      let activity = null;
      if (detail && selected.format === "book") {
        activity = { ...selected, passage: detail.passage };
      } else if (detail) {
        const { passage, question, hint, key, firstChoice, reviewChoice, isFollowUp } =
          detail;
        const choices = JSON.parse(detail.choices);
        const feedback = readingFeedback(key);
        activity = {
          ...selected,
          passage,
          question,
          hint,
          choices,
          ...(key && selected.completedAt !== null && { reviewedEditorialKey: key }),
          isFollowUp: Boolean(isFollowUp),
          guide: childGuide(key),
          retryPrompt:
            selected.completedAt === null && hint && firstChoice != null
              ? (feedback?.prompts[firstChoice] ?? null)
              : null,
          review:
            reviewChoice === null
              ? null
              : {
                  expected: choices[reviewChoice],
                  explanation: feedback?.explanation ?? hint,
                },
        };
      }
      return {
        alias: profile.alias,
        level: profile.level,
        scope: hash("leecontigo/library/" + profile.id),
        weekGoal,
        workshopAssignments: workshops,
        upcoming,
        tasks,
        revision,
        activity,
      };
    }, readOnly);
    if (result.entryFailure) {
      // Count unsuccessful entries after the credential transaction ends. A valid code is consumed atomically above.
      const at = now();
      const window = failedEntryCount.get(at + 60_000, at, at);
      if (window.attempts > 240)
        throw new IdentityError(429, "rate_limited", Math.ceil((window.until_ms - at) / 1000));
      fail(result.entryFailure.status, result.entryFailure.reason);
    }
    return result;
  }

  // The caller derives the password outside the transaction. `matches` compares it
  // with the stored hash read here, so a concurrent reset cannot be bypassed.
  function readerEnter(username, matches) {
    return atomic(db, () => {
      const row = credentialByUsername.get(username);
      const profile = row && matches(row.password_hash) && profileById.get(row.profile_id);
      // Unknown users, wrong passwords and closed profiles share one answer.
      if (!profile || studentConsentMissing(profile))
        fail(401, "invalid_credentials");
      const term = commercial.licenseTerm(profile.workspace_id);
      if (!term.active) fail(403, "license_inactive");
      return openStudentSession(profile, term);
    });
  }
  return { adult, student, readerEnter };
}

function childGuide(key) {
  const entry = pathwayCatalog.find((item) => item.key === key);
  return entry
    ? {
        skill: skillNames[entry.skill],
        genre: entry.genre,
        word: entry.word,
        meaning: entry.meaning,
        extension: entry.extension,
      }
    : null;
}
