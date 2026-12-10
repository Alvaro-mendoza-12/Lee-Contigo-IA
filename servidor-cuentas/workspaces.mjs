import { createHash, randomBytes, randomUUID } from "node:crypto";
import {
  allowanceSummary,
  personalUsage,
  reserveFeature,
  schoolFreePlan,
  startPlan,
  starterPlan,
  workspacePlan,
  workspaceUsage,
} from "./plan-usage.mjs";
import offers from "./offers.json" with { type: "json" };
import { IdentityError, normalizeEmail } from "./store.mjs";
import { initializeTemporaryPasswords } from "./direct-accounts.mjs";

const day = 86_400_000;
const digest = (code) => createHash("sha256").update(code).digest();
function fail(status, key) {
  throw new IdentityError(status, key);
}
function label(value, max) {
  if (
    typeof value !== "string" ||
    !value.trim() ||
    value.trim().length > max ||
    /[\u0000-\u001f\u007f]/u.test(value)
  )
    fail(400, "invalid_input");
  return value.trim();
}
function reference(value) {
  const ref = label(value, 96).toUpperCase();
  if (!/^[A-Z0-9][A-Z0-9._:/-]*$/.test(ref)) fail(400, "invalid_input");
  return ref;
}

export function initializePilots(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS workspace_pilots (
      reference TEXT PRIMARY KEY, workspace_id TEXT NOT NULL REFERENCES workspaces(id),
      seats INTEGER NOT NULL CHECK(seats>0), days INTEGER NOT NULL CHECK(days BETWEEN 1 AND 365),
      starts_at INTEGER NOT NULL, ends_at INTEGER NOT NULL CHECK(ends_at>starts_at),
      operator TEXT NOT NULL
    ) STRICT;
    CREATE INDEX IF NOT EXISTS workspace_pilot_end ON workspace_pilots(workspace_id,ends_at);
    CREATE TABLE IF NOT EXISTS workspace_pilot_revocations (
      reference TEXT PRIMARY KEY REFERENCES workspace_pilots(reference),
      revoked_at INTEGER NOT NULL, operator TEXT NOT NULL
    ) STRICT;
    DROP VIEW IF EXISTS workspace_access_terms;
    CREATE VIEW workspace_access_terms AS
      SELECT workspace_id,plan_id,seats,starts_at,ends_at,'paid' AS source FROM workspace_cycles
      UNION ALL
      SELECT p.workspace_id,NULL,p.seats,p.starts_at,MIN(p.ends_at,COALESCE(r.revoked_at,p.ends_at)),'pilot'
      FROM workspace_pilots p LEFT JOIN workspace_pilot_revocations r USING (reference);
  `);
}

export function initializeWorkspaces(db) {
  db.exec(`
    CREATE TABLE workspaces (
      id TEXT PRIMARY KEY, name TEXT NOT NULL, kind TEXT NOT NULL CHECK(kind IN ('family','school')),
      suspended INTEGER NOT NULL DEFAULT 0 CHECK(suspended IN (0,1)), created_at INTEGER NOT NULL
    ) STRICT;
    CREATE TABLE workspace_members (
      workspace_id TEXT NOT NULL REFERENCES workspaces(id), subject TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
      role TEXT NOT NULL CHECK(role IN ('owner','teacher','guardian')), PRIMARY KEY(workspace_id,subject)
    ) STRICT;
    CREATE UNIQUE INDEX workspace_owner ON workspace_members(workspace_id) WHERE role='owner';
    CREATE INDEX memberships_by_account ON workspace_members(subject);
    CREATE TABLE workspace_invitations (
      workspace_id TEXT NOT NULL REFERENCES workspaces(id), email TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('teacher','guardian')), digest BLOB UNIQUE NOT NULL, expires_at INTEGER NOT NULL,
      PRIMARY KEY(workspace_id,email)
    ) STRICT;
    CREATE INDEX workspace_invites_expiry ON workspace_invitations(expires_at);
    CREATE TABLE enrollment_codes (digest BLOB PRIMARY KEY, email TEXT NOT NULL, expires_at INTEGER NOT NULL) STRICT;
    CREATE INDEX enrollment_email ON enrollment_codes(email);
    CREATE INDEX enrollment_expires ON enrollment_codes(expires_at);
    CREATE TABLE workspace_orders (
      id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL REFERENCES workspaces(id), plan_id TEXT NOT NULL,
      quantity INTEGER NOT NULL, seats INTEGER NOT NULL, amount_minor INTEGER NOT NULL, currency TEXT NOT NULL,
      type TEXT NOT NULL CHECK(type IN ('cycle','expansion')), status TEXT NOT NULL CHECK(status IN ('pending','paid','cancelled')),
      created_at INTEGER NOT NULL, quote_until INTEGER NOT NULL, target_cycle TEXT, starts_at INTEGER, ends_at INTEGER,
      payment_ref TEXT UNIQUE, receipt_ref TEXT, operator TEXT, paid_at INTEGER, request_id TEXT,
      UNIQUE(workspace_id,request_id)
    ) STRICT;
    CREATE UNIQUE INDEX workspace_pending_order ON workspace_orders(workspace_id) WHERE status='pending';
    CREATE INDEX workspace_orders_history ON workspace_orders(workspace_id,created_at);
    CREATE TABLE workspace_cycles (
      id TEXT PRIMARY KEY REFERENCES workspace_orders(id), workspace_id TEXT NOT NULL REFERENCES workspaces(id),
      plan_id TEXT NOT NULL, seats INTEGER NOT NULL, starts_at INTEGER NOT NULL, ends_at INTEGER NOT NULL,
      anchor_day INTEGER NOT NULL, UNIQUE(workspace_id,starts_at)
    ) STRICT;
    CREATE INDEX workspace_cycle_dates ON workspace_cycles(workspace_id,ends_at);
    CREATE TABLE workspace_events (
      id INTEGER PRIMARY KEY, workspace_id TEXT REFERENCES workspaces(id), created_at INTEGER NOT NULL,
      action TEXT NOT NULL, actor TEXT, target TEXT
    ) STRICT;
  `);
  initializePilots(db);
  initializePersonalWorkspaces(db);
  initializeTemporaryPasswords(db);
}

export function initializePersonalWorkspaces(db) {
  if (
    !db
      .prepare("PRAGMA table_info(workspaces)")
      .all()
      .some((col) => col.name === "personal")
  ) {
    db.exec(
      "ALTER TABLE workspaces ADD COLUMN personal INTEGER NOT NULL DEFAULT 0 CHECK(personal=0 OR (personal=1 AND kind='family'))",
    );
  }
}

const orderColumns = `id,plan_id AS planId,quantity,seats,amount_minor AS amountMinor,currency,
  status,type,created_at AS createdAt,quote_until AS quoteUntil,starts_at AS startsAt,ends_at AS endsAt,
  receipt_ref AS receiptRef,paid_at AS paidAt`;

export function createWorkspaces(db, now, write) {
  const member =
    db.prepare(`SELECT w.id,w.name,w.kind,w.personal,w.suspended,m.role FROM workspaces w
    JOIN workspace_members m ON m.workspace_id=w.id WHERE w.id=? AND m.subject=?`);
  const current = db.prepare(
    "SELECT * FROM workspace_access_terms WHERE workspace_id=? AND starts_at<=? AND ends_at>? ORDER BY starts_at DESC LIMIT 1",
  );
  const licenseWorkspace = db.prepare("SELECT suspended,personal FROM workspaces WHERE id=?");
  const previousTerm = db.prepare(
    "SELECT plan_id,ends_at,source FROM workspace_access_terms WHERE workspace_id=? AND starts_at<=? ORDER BY ends_at DESC LIMIT 1",
  );
  const starterTerm = db.prepare("SELECT kind,ends_at FROM workspace_starter_terms WHERE workspace_id=?");
  const event = db.prepare(
    "INSERT INTO workspace_events(workspace_id,created_at,action,actor,target) VALUES (?,?,?,?,?)",
  );
  const usedSeats = db.prepare(
    "SELECT COUNT(*) AS n FROM learning_profiles WHERE workspace_id=? AND archived=0",
  );
  function requireMember(subject, id, ownerOnly = false) {
    if (typeof id !== "string" || id.length > 64) fail(400, "invalid_input");
    const result = member.get(id, subject);
    if (!result || (ownerOnly && result.role !== "owner"))
      fail(403, "forbidden");
    return result;
  }
  function licenseTerm(id) {
    const space = licenseWorkspace.get(id);
    const t = now();
    const term = current.get(id, t, t);
    const last = term ?? previousTerm.get(id, t);
    const starter = !last && starterTerm.get(id);
    if (starter) {
      const running = starter.ends_at === null || t < starter.ends_at;
      // A school whose trial ended keeps its data and keeps working on
      // «Colegio gratuito». A paid or pilot term always takes precedence.
      if (!running && starter.kind === "school")
        return {
          source: "school-free",
          active: !space.suspended,
          capacity: space.suspended ? 0 : schoolFreePlan.seats,
          planId: null,
          endsAt: null,
          trialEndedAt: starter.ends_at,
          suspended: Boolean(space.suspended),
        };
      const active = !space.suspended && running;
      return {
        source: "starter",
        active,
        capacity: active
          ? space.personal
            ? 1
            : starterPlan(starter.kind).seats
          : 0,
        planId: null,
        endsAt: starter.ends_at,
        suspended: Boolean(space.suspended),
      };
    }
    return {
      source: last?.source ?? null,
      active: Boolean(space && !space.suspended && term),
      capacity: space?.personal
        ? Math.min(1, term?.seats ?? 0)
        : (term?.seats ?? 0),
      ...(space?.personal ? { personal: true } : {}),
      planId: last?.plan_id ?? null,
      endsAt: last?.ends_at ?? null,
      suspended: Boolean(space?.suspended),
    };
  }
  function license(id) {
    return { ...licenseTerm(id), used: usedSeats.get(id).n };
  }
  function access(subject, id) {
    const row = requireMember(subject, id);
    return {
      role: row.role,
      kind: row.kind,
      personal: Boolean(row.personal),
      ...license(id),
    };
  }
  function requireSeat(id) {
    const value = license(id);
    if (!value.active) fail(402, "license_inactive");
    const min = db
      .prepare(
        "SELECT MIN(seats) AS n FROM workspace_access_terms WHERE workspace_id=? AND ends_at>?",
      )
      .get(id, now()).n;
    if (value.used >= Math.min(value.capacity, min ?? value.capacity))
      fail(409, "capacity_exceeded");
  }
  // «Colegio gratuito» admits one teacher besides the owner. When an adult is
  // added, pending invitations to other addresses count as taken places.
  function requireTeacherPlace(id, kind, email, countInvitations = true) {
    if (kind !== "school") return;
    const { teachers } = workspacePlan(license(id), kind);
    if (teachers === undefined) return;
    const taken = db
      .prepare(
        `SELECT (SELECT COUNT(*) FROM workspace_members WHERE workspace_id=? AND role='teacher')
        + (SELECT COUNT(*) FROM workspace_invitations WHERE ?=1 AND workspace_id=? AND role='teacher'
        AND expires_at>? AND email<>?) AS n`,
      )
      .get(id, Number(countInvitations), id, now(), email).n;
    if (taken >= teachers) fail(409, "teacher_limit");
  }
  const pilotFields = `workspace_id AS workspaceId,reference,seats,days,operator,
    starts_at AS startsAt,ends_at AS endsAt,'pilot' AS source,
    (SELECT revoked_at FROM workspace_pilot_revocations r WHERE r.reference=workspace_pilots.reference) AS revokedAt,
    (SELECT operator FROM workspace_pilot_revocations r WHERE r.reference=workspace_pilots.reference) AS revokedBy`;
  const pilotByRef = db.prepare(
    "SELECT " + pilotFields + " FROM workspace_pilots WHERE reference=?",
  );
  const pilots = () =>
    db
      .prepare(
        "SELECT " +
          pilotFields +
          " FROM workspace_pilots ORDER BY starts_at,reference",
      )
      .all();

  function grantPilot(input) {
    const fields = ["workspaceId", "reference", "seats", "days", "operator"];
    if (
      !input ||
      typeof input !== "object" ||
      Array.isArray(input) ||
      Object.keys(input).some((key) => !fields.includes(key))
    )
      fail(400, "invalid_input");
    const workspaceId = label(input.workspaceId, 64);
    const ref = reference(input.reference);
    const actor = reference(input.operator);
    const { seats, days } = input;
    if (
      !Number.isSafeInteger(days) ||
      days < 1 ||
      days > 365 ||
      !Number.isSafeInteger(seats) ||
      seats < 1
    )
      fail(400, "invalid_input");
    return write(() => {
      const prior = pilotByRef.get(ref);
      if (prior) {
        if (
          prior.workspaceId !== workspaceId ||
          prior.seats !== seats ||
          prior.days !== days ||
          prior.operator !== actor
        )
          fail(409, "pilot_reference_conflict");
        return prior;
      }
      const space = db
        .prepare("SELECT kind,suspended,personal FROM workspaces WHERE id=?")
        .get(workspaceId);
      if (!space) fail(404, "not_found");
      if (space.suspended) fail(409, "workspace_suspended");
      const maximumSeats = space.personal
        ? 1
        : space.kind === "family"
          ? 3
          : 2500;
      if (seats > maximumSeats) fail(400, "invalid_input");
      if (usedSeats.get(workspaceId).n > seats) fail(409, "capacity_exceeded");
      const startsAt = now();
      const endsAt = startsAt + days * day;
      const overlap = db
        .prepare(
          "SELECT 1 FROM workspace_access_terms WHERE workspace_id=? AND ends_at>? AND starts_at<?",
        )
        .get(workspaceId, startsAt, endsAt);
      if (overlap) fail(409, "license_overlap");
      db.prepare(
        "INSERT INTO workspace_pilots(reference,workspace_id,seats,days,starts_at,ends_at,operator) VALUES(?,?,?,?,?,?,?)",
      ).run(ref, workspaceId, seats, days, startsAt, endsAt, actor);
      db.prepare(
        "UPDATE workspace_invitations SET expires_at=MIN(expires_at,?) WHERE workspace_id=?",
      ).run(endsAt, workspaceId);
      event.run(workspaceId, startsAt, "pilot_granted", actor, ref);
      return pilotByRef.get(ref);
    });
  }
  function invalidateWorkspaceCredentials(id) {
    db.prepare("DELETE FROM workspace_invitations WHERE workspace_id=?").run(
      id,
    );
    db.prepare("DELETE FROM parent_consent_codes WHERE workspace_id=?").run(id);
    db.prepare("DELETE FROM school_consent_codes WHERE workspace_id=?").run(id);
    db.prepare(
      `UPDATE learning_profiles SET entry_hash=NULL,entry_until=NULL,session_hash=NULL,session_until=NULL
      WHERE workspace_id=? AND (entry_hash IS NOT NULL OR session_hash IS NOT NULL)`,
    ).run(id);
  }
  function revokePilot(input) {
    if (
      !input ||
      typeof input !== "object" ||
      Array.isArray(input) ||
      Object.keys(input).some(
        (key) => !["workspaceId", "reference", "operator"].includes(key),
      )
    )
      fail(400, "invalid_input");
    const id = label(input.workspaceId, 64);
    const ref = reference(input.reference);
    const actor = reference(input.operator);
    return write(() => {
      const grant = pilotByRef.get(ref);
      if (!grant || grant.workspaceId !== id) fail(404, "not_found");
      if (grant.revokedAt !== null) return grant;
      const t = now();
      if (t < grant.startsAt) fail(409, "pilot_not_started");
      if (grant.endsAt <= t) fail(409, "pilot_expired");
      db.prepare(
        "INSERT INTO workspace_pilot_revocations(reference,revoked_at,operator) VALUES(?,?,?)",
      ).run(ref, t, actor);
      invalidateWorkspaceCredentials(id);
      event.run(id, t, "pilot_revoked", actor, ref);
      return pilotByRef.get(ref);
    });
  }
  function memberAction(subject, op, input) {
    const space = requireMember(subject, input.workspaceId, true);
    if (op === "remove-member") {
      if (input.subject === subject) fail(409, "owner_required");
      const deleted = db
        .prepare(
          "DELETE FROM workspace_members WHERE workspace_id=? AND subject=? AND role<>'owner'",
        )
        .run(space.id, label(input.subject, 64));
      if (!deleted.changes) fail(404, "not_found");
      // Removing and later re-inviting a teacher/guardian must not restore prior assignments.
      db.prepare(
        `UPDATE learning_profiles SET entry_hash=NULL,entry_until=NULL,session_hash=NULL,session_until=NULL
        WHERE workspace_id=? AND (guardian=? OR group_id IN (SELECT id FROM learning_groups WHERE workspace_id=? AND teacher=?))`,
      ).run(space.id, input.subject, space.id, input.subject);
      db.prepare(
        "UPDATE learning_groups SET teacher=NULL WHERE workspace_id=? AND teacher=?",
      ).run(space.id, input.subject);
      db.prepare(
        "UPDATE learning_profiles SET guardian=NULL WHERE workspace_id=? AND guardian=?",
      ).run(space.id, input.subject);
      db.prepare(
        "UPDATE learning_materials SET author=NULL WHERE workspace_id=? AND author=?",
      ).run(space.id, input.subject);
      // The person who leaves knows the passwords they chose for readers.
      db.prepare(
        "DELETE FROM reader_credentials WHERE set_by=? AND profile_id IN (SELECT id FROM learning_profiles WHERE workspace_id=?)",
      ).run(input.subject, space.id);
      event.run(space.id, now(), "member_removed", subject, input.subject);
      return { ok: true };
    }
    const email = normalizeEmail(input.email);
    if (op === "revoke-invite") {
      const removed = db
        .prepare(
          "DELETE FROM workspace_invitations WHERE workspace_id=? AND email=?",
        )
        .run(space.id, email);
      if (removed.changes)
        event.run(space.id, now(), "invite_revoked", subject, null);
      return { ok: true };
    }
    if (op !== "invite") fail(400, "invalid_input");
    if (space.suspended) fail(403, "workspace_suspended");
    const term = license(space.id);
    if (term.source && !term.active) fail(403, "license_inactive");
    if (input.role !== (space.kind === "school" ? "teacher" : "guardian"))
      fail(400, "invalid_input");
    const existing = db
      .prepare(
        "SELECT 1 FROM accounts a JOIN workspace_members m ON m.subject=a.id WHERE a.email=? AND m.workspace_id=?",
      )
      .get(email, space.id);
    if (existing) fail(409, "already_member");
    requireTeacherPlace(space.id, space.kind, email);
    const count = db
      .prepare(
        "SELECT COUNT(*) AS n FROM workspace_invitations WHERE workspace_id=? AND expires_at>? AND email<>?",
      )
      .get(space.id, now(), email).n;
    if (count >= 100) fail(429, "rate_limited");
    const code = randomBytes(32).toString("base64url"),
      expiresAt = Math.min(now() + 3 * day, term.endsAt ?? Infinity);
    db.prepare(
      `INSERT INTO workspace_invitations VALUES(?,?,?,?,?) ON CONFLICT(workspace_id,email)
      DO UPDATE SET role=excluded.role,digest=excluded.digest,expires_at=excluded.expires_at`,
    ).run(space.id, email, input.role, digest(code), expiresAt);
    event.run(space.id, now(), "invite_created", subject, null);
    return { code, expiresAt };
  }
  // Same rules as an invitation, with an active licence for the account the owner creates.
  function memberAdmission(subject, workspaceId, email, role) {
    const space = requireMember(subject, workspaceId, true);
    if (space.suspended) fail(403, "workspace_suspended");
    if (!license(space.id).active) fail(403, "license_inactive");
    if (role !== (space.kind === "school" ? "teacher" : "guardian"))
      fail(400, "invalid_input");
    if (
      db
        .prepare(
          "SELECT 1 FROM accounts a JOIN workspace_members m ON m.subject=a.id WHERE a.email=? AND m.workspace_id=?",
        )
        .get(email, space.id)
    )
      fail(409, "already_member");
    requireTeacherPlace(space.id, space.kind, email);
    // Accounts that never signed in count like pending invitations.
    const waiting = db
      .prepare(
        `SELECT COUNT(*) AS n FROM workspace_members m
        JOIN account_temporary_passwords t ON t.subject=m.subject WHERE m.workspace_id=?`,
      )
      .get(space.id).n;
    if (waiting >= 100) fail(429, "rate_limited");
    return { workspaceId: space.id, email, role };
  }
  function addMember({ workspaceId, email, role }, member, actor, created) {
    db.prepare("INSERT INTO workspace_members VALUES(?,?,?)").run(
      workspaceId,
      member,
      role,
    );
    db.prepare(
      "DELETE FROM workspace_invitations WHERE workspace_id=? AND email=?",
    ).run(workspaceId, email);
    event.run(
      workspaceId,
      now(),
      created ? "member_created" : "member_added",
      actor,
      member,
    );
  }
  function execute(subject, op, input) {
    const fields = {
      list: [],
      "activate-starter": ["workspaceId"],
      "story-usage": [],
      "reserve-story": [],
      "plan-allowances": [],
      "reserve-illustration": [],
      create: ["name", "kind"],
      summary: ["workspaceId"],
      invite: ["workspaceId", "email", "role"],
      "revoke-invite": ["workspaceId", "email"],
      accept: ["code"],
      "remove-member": ["workspaceId", "subject"],
    };
    if (
      !Object.hasOwn(fields, op) ||
      !input ||
      typeof input !== "object" ||
      Array.isArray(input) ||
      Object.keys(input).some((k) => !fields[op].includes(k))
    )
      fail(400, "invalid_input");
    if (op === "list")
      return {
        offers,
        workspaces: db
          .prepare(
            `SELECT w.id,w.kind,w.personal,w.name,m.role FROM workspaces w JOIN workspace_members m ON m.workspace_id=w.id WHERE m.subject=? ORDER BY w.created_at,w.id`,
          )
          .all(subject)
          .map((space) => ({ ...space, personal: Boolean(space.personal) })),
      };
    return write(() => {
      if (op === "story-usage" || op === "reserve-story")
        return personalUsage(
          db,
          subject,
          now(),
          license,
          op === "reserve-story",
        );
      if (op === "plan-allowances")
        return allowanceSummary(db, subject, now(), license);
      if (op === "reserve-illustration")
        return reserveFeature(db, subject, now(), license, "illustration");
      if (op === "activate-starter") {
        const space = requireMember(subject, input.workspaceId, true);
        if (space.suspended) fail(409, "workspace_suspended");
        const current = license(space.id);
        if (current.source && !["starter", "school-free"].includes(current.source))
          fail(409, "existing_license");
        startPlan(db, space, subject, now());
        return { workspaceId: space.id };
      }
      if (op === "create") {
        const name = label(input.name, 80),
          kind = input.kind;
        if (kind !== "school" && kind !== "family") fail(400, "invalid_input");
        const existing = db
          .prepare(
            "SELECT w.id FROM workspaces w JOIN workspace_members m ON m.workspace_id=w.id WHERE m.subject=? AND m.role='owner' AND w.kind=? AND w.name=? AND w.personal=0",
          )
          .get(subject, kind, name);
        if (existing) return { workspaceId: existing.id };
        if (
          db
            .prepare(
              "SELECT COUNT(*) AS n FROM workspace_members WHERE subject=? AND role='owner'",
            )
            .get(subject).n >= 20
        )
          fail(429, "rate_limited");
        const id = randomUUID();
        db.prepare(
          "INSERT INTO workspaces(id,name,kind,created_at) VALUES(?,?,?,?)",
        ).run(id, name, kind, now());
        db.prepare("INSERT INTO workspace_members VALUES(?,?,'owner')").run(
          id,
          subject,
        );
        event.run(id, now(), "workspace_created", subject, null);
        return { workspaceId: id };
      }
      if (op === "accept") {
        if (
          typeof input.code !== "string" ||
          !/^[A-Za-z0-9_-]{43}$/.test(input.code)
        )
          fail(400, "invalid_code");
        const invite = db
          .prepare(
            `SELECT i.*,w.kind FROM workspace_invitations i JOIN accounts a ON a.email=i.email JOIN workspaces w ON w.id=i.workspace_id
          WHERE a.id=? AND i.digest=? AND i.expires_at>? AND w.suspended=0`,
          )
          .get(subject, digest(input.code), now());
        if (!invite) fail(400, "invalid_code");
        const term = license(invite.workspace_id);
        if (term.source && !term.active) fail(400, "invalid_code");
        requireTeacherPlace(invite.workspace_id, invite.kind, invite.email, false);
        db.prepare(
          "INSERT INTO workspace_members VALUES(?,?,?) ON CONFLICT(workspace_id,subject) DO NOTHING",
        ).run(invite.workspace_id, subject, invite.role);
        db.prepare("DELETE FROM workspace_invitations WHERE digest=?").run(
          invite.digest,
        );
        event.run(invite.workspace_id, now(), "member_joined", subject, null);
        return { workspaceId: invite.workspace_id };
      }
      if (op === "summary") {
        const w = requireMember(subject, input.workspaceId);
        const entitlement = license(w.id);
        return {
          usage: entitlement.active
            ? workspaceUsage(db, w.id, w.kind, entitlement, now())
            : null,
          workspace: {
            id: w.id,
            kind: w.kind,
            personal: Boolean(w.personal),
            name: w.name,
            role: w.role,
          },
          license: entitlement,
          orders:
            w.role === "owner"
              ? db
                  .prepare(
                    "SELECT " +
                      orderColumns +
                      " FROM workspace_orders WHERE workspace_id=? ORDER BY created_at DESC,rowid DESC LIMIT 100",
                  )
                  .all(w.id)
              : [],
          members:
            w.role === "owner"
              ? db
                  .prepare(
                    `SELECT a.id AS subject,a.email,m.role,
                    EXISTS(SELECT 1 FROM account_temporary_passwords t WHERE t.subject=a.id) AS waiting
                    FROM workspace_members m JOIN accounts a ON m.subject=a.id WHERE m.workspace_id=? ORDER BY a.email`,
                  )
                  .all(w.id)
                  .map(({ waiting, ...person }) =>
                    waiting ? { ...person, firstSignInPending: true } : person,
                  )
              : [],
          invitations:
            w.role === "owner"
              ? db
                  .prepare(
                    "SELECT email,role,expires_at AS expiresAt FROM workspace_invitations WHERE workspace_id=? AND expires_at>? ORDER BY expires_at,email",
                  )
                  .all(w.id, now())
              : [],
          activity:
            w.role === "owner"
              ? db
                  .prepare(
                    "SELECT id,action,created_at AS createdAt FROM workspace_events WHERE workspace_id=? ORDER BY id DESC LIMIT 8",
                  )
                  .all(w.id)
              : [],
        };
      }
      return memberAction(subject, op, input);
    });
  }
  function setSuspension(id, suspended, operator) {
    const actor = reference(operator);
    return write(() => {
      const currentSpace = db
        .prepare("SELECT suspended FROM workspaces WHERE id=?")
        .get(label(id, 64));
      if (!currentSpace) fail(404, "not_found");
      if (Boolean(currentSpace.suspended) === suspended) return { ok: true };
      db.prepare("UPDATE workspaces SET suspended=? WHERE id=?").run(
        suspended ? 1 : 0,
        id,
      );
      if (suspended) invalidateWorkspaceCredentials(id);
      event.run(id, now(), suspended ? "suspended" : "resumed", actor, null);
      return { ok: true };
    });
  }
  function transferOwner(id, email, operator) {
    const actor = reference(operator);
    const address = normalizeEmail(email);
    return write(() => {
      const space = db
        .prepare("SELECT kind FROM workspaces WHERE id=?")
        .get(label(id, 64));
      const next = db
        .prepare("SELECT id FROM accounts WHERE email=?")
        .get(address);
      if (!space || !next) fail(404, "not_found");
      const prior = db
        .prepare(
          "SELECT subject FROM workspace_members WHERE workspace_id=? AND role='owner'",
        )
        .get(id);
      if (prior?.subject === next.id) return { ok: true };
      if (db.prepare(`SELECT 1 FROM parent_consents c JOIN learning_profiles p ON p.id=c.profile_id
        WHERE p.workspace_id=? LIMIT 1`).get(id)) fail(409, "processing_blocked");
      if (db.prepare("SELECT 1 FROM school_consent_approvals WHERE workspace_id=? AND suspended_at IS NULL").get(id))
        fail(409, "processing_blocked");
      // The previous owner could issue a learner credential for any group. There is no issuer on legacy credentials.
      db.prepare(
        "UPDATE learning_profiles SET entry_hash=NULL,entry_until=NULL,session_hash=NULL,session_until=NULL WHERE workspace_id=?",
      ).run(id);
      db.prepare("DELETE FROM workspace_invitations WHERE workspace_id=?").run(
        id,
      );
      db.prepare("DELETE FROM parent_consent_codes WHERE workspace_id=?").run(id);
      // This CLI belongs to the trusted operator who independently verifies representation.
      if (prior)
        db.prepare(
          "UPDATE workspace_members SET role=? WHERE workspace_id=? AND subject=?",
        ).run(
          space.kind === "school" ? "teacher" : "guardian",
          id,
          prior.subject,
        );
      db.prepare(
        "INSERT INTO workspace_members VALUES(?,?,'owner') ON CONFLICT(workspace_id,subject) DO UPDATE SET role='owner'",
      ).run(id, next.id);
      event.run(id, now(), "owner_transferred", actor, next.id);
      return { ok: true };
    });
  }
  function forget(email, subject) {
    db.prepare("DELETE FROM enrollment_codes WHERE email=?").run(email);
    db.prepare("DELETE FROM workspace_invitations WHERE email=?").run(email);
    if (subject) {
      db.prepare(
        `UPDATE learning_profiles SET entry_hash=NULL,entry_until=NULL,session_hash=NULL,session_until=NULL
        WHERE guardian=? OR group_id IN (SELECT id FROM learning_groups WHERE teacher=?)
        OR workspace_id IN (SELECT workspace_id FROM workspace_members WHERE subject=? AND role='owner')`,
      ).run(subject, subject, subject);
      // Passwords chosen by this adult, and those of readers in workspaces left without an owner.
      db.prepare(
        `DELETE FROM reader_credentials WHERE set_by=? OR profile_id IN (SELECT p.id FROM learning_profiles p
        JOIN workspace_members m ON m.workspace_id=p.workspace_id WHERE m.subject=? AND m.role='owner')`,
      ).run(subject, subject);
      db.prepare(
        "DELETE FROM workspace_invitations WHERE workspace_id IN (SELECT workspace_id FROM workspace_members WHERE subject=? AND role='owner')",
      ).run(subject);
      db.prepare("UPDATE workspace_events SET actor=NULL WHERE actor=?").run(
        subject,
      );
      db.prepare("UPDATE workspace_events SET target=NULL WHERE target=?").run(
        subject,
      );
      db.prepare(
        "UPDATE workspaces SET suspended=1 WHERE id IN (SELECT workspace_id FROM workspace_members WHERE subject=? AND role='owner')",
      ).run(subject);
    }
  }
  return {
    execute,
    // Caller owns the transaction: used by the provider quota so the weekly
    // allowance and the short rate window commit or roll back together.
    reserveAllowance: (subject, feature, amount) =>
      reserveFeature(db, subject, now(), license, feature, amount),
    license,
    licenseTerm,
    access,
    memberAdmission,
    addMember,
    requireSeat,
    grantPilot,
    revokePilot,
    pilots,
    setSuspension,
    transferOwner,
    forget,
  };
}
