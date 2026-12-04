import { createHash, randomBytes, randomUUID } from "node:crypto";
import { longAccountCode } from "./account-code-format.mjs";
import { schoolConsentVersion } from "./parent-consent-policy.mjs";
import { IdentityError } from "./store.mjs";

const week = 7 * 24 * 60 * 60_000;
const uuid =
  /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const hash = (code) => createHash("sha256").update(code).digest();
const fail = (status, error) => {
  throw new IdentityError(status, error);
};

export function initializeSchoolConsent(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS school_consent_approvals (
      workspace_id TEXT PRIMARY KEY NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
      director TEXT REFERENCES accounts(id) ON DELETE SET NULL,
      reviewer TEXT REFERENCES accounts(id) ON DELETE SET NULL,
      agreement_ref TEXT NOT NULL UNIQUE, approved_at INTEGER NOT NULL,
      suspended_at INTEGER
    ) STRICT;
    CREATE TABLE IF NOT EXISTS school_consent_codes (
      digest BLOB PRIMARY KEY NOT NULL, workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
      group_id TEXT NOT NULL REFERENCES learning_groups(id) ON DELETE CASCADE,
      parent TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
      reviewer TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
      evidence_ref TEXT NOT NULL UNIQUE, agreement_ref TEXT NOT NULL,
      version TEXT NOT NULL, issued_at INTEGER NOT NULL, expires_at INTEGER NOT NULL
    ) STRICT;
    CREATE INDEX IF NOT EXISTS school_consent_codes_expiry ON school_consent_codes(expires_at);
    CREATE INDEX IF NOT EXISTS school_consent_codes_workspace ON school_consent_codes(workspace_id);
    CREATE TABLE IF NOT EXISTS school_consents (
      profile_id TEXT PRIMARY KEY NOT NULL REFERENCES learning_profiles(id) ON DELETE CASCADE,
      parent TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
      reviewer TEXT REFERENCES accounts(id) ON DELETE SET NULL,
      evidence_ref TEXT NOT NULL UNIQUE, agreement_ref TEXT NOT NULL,
      version TEXT NOT NULL, verified_at INTEGER NOT NULL,
      accepted_at INTEGER NOT NULL, revoked_at INTEGER
    ) STRICT;
    CREATE INDEX IF NOT EXISTS school_consents_parent ON school_consents(parent);
  `);
}

export function createSchoolConsent(
  db,
  now,
  commercial,
  enabled,
  verifiedMailbox,
) {
  const activeApproval =
    db.prepare(`SELECT a.agreement_ref FROM school_consent_approvals a
    JOIN workspace_members m ON m.workspace_id=a.workspace_id AND m.subject=a.director AND m.role='owner'
    JOIN adult_registrations r ON r.subject=a.director AND r.verified_at IS NOT NULL AND r.retired_at IS NULL
    WHERE a.workspace_id=? AND a.suspended_at IS NULL`);
  const membership = db.prepare(
    "SELECT 1 FROM workspace_members WHERE workspace_id=? AND subject=?",
  );
  function approval(workspaceId) {
    return enabled ? activeApproval.get(workspaceId)?.agreement_ref : undefined;
  }
  function canProcess(row, workspaceId) {
    return Boolean(
      row.agreement_ref &&
      row.agreement_ref === approval(workspaceId) &&
      row.version === schoolConsentVersion &&
      row.revoked_at === null &&
      verifiedMailbox(row.parent) &&
      commercial.license(workspaceId).active,
    );
  }
  function approve(workspaceId, director, reviewer, reference) {
    if (!enabled || !uuid.test(reference)) fail(400, "invalid_input");
    const access = commercial.access(director, workspaceId);
    if (
      access.kind !== "school" ||
      access.role !== "owner" ||
      !access.active ||
      !verifiedMailbox(director)
    )
      fail(403, "school_consent_unavailable");
    const prior = db
      .prepare(
        "SELECT agreement_ref,suspended_at FROM school_consent_approvals WHERE workspace_id=?",
      )
      .get(workspaceId);
    const ref = reference.toLowerCase();
    if (prior?.agreement_ref === ref && prior.suspended_at === null)
      return { ok: true };
    if (
      prior?.suspended_at === null ||
      db
        .prepare(
          `SELECT 1 FROM school_consent_approvals WHERE agreement_ref=?
      UNION ALL SELECT 1 FROM school_consents WHERE agreement_ref=? LIMIT 1`,
        )
        .get(ref, ref)
    )
      fail(409, "school_review_exists");
    db.prepare(
      `INSERT INTO school_consent_approvals VALUES(?,?,?,?,?,NULL)
      ON CONFLICT(workspace_id) DO UPDATE SET director=excluded.director,reviewer=excluded.reviewer,
      agreement_ref=excluded.agreement_ref,approved_at=excluded.approved_at,suspended_at=NULL`,
    ).run(workspaceId, director, reviewer, ref, now());
    return { ok: true };
  }
  function issue(workspaceId, groupId, parent, reviewer, reference) {
    const agreement = approval(workspaceId);
    const term = commercial.license(workspaceId);
    if (
      !agreement ||
      !term.active ||
      !verifiedMailbox(parent) ||
      membership.get(workspaceId, parent)
    )
      fail(403, "school_consent_unavailable");
    if (
      !uuid.test(reference) ||
      !db
        .prepare("SELECT 1 FROM learning_groups WHERE id=? AND workspace_id=?")
        .get(groupId, workspaceId)
    )
      fail(400, "invalid_input");
    const ref = reference.toLowerCase();
    const at = now();
    db.prepare(
      "DELETE FROM school_consent_codes WHERE expires_at<=? OR version<>?",
    ).run(at, schoolConsentVersion);
    if (
      db
        .prepare(
          `SELECT 1 FROM school_consent_codes WHERE evidence_ref=?
      UNION ALL SELECT 1 FROM school_consents WHERE evidence_ref=?`,
        )
        .get(ref, ref)
    )
      fail(409, "consent_review_exists");
    const code = randomBytes(32).toString("base64url");
    db.prepare(
      "INSERT INTO school_consent_codes VALUES(?,?,?,?,?,?,?,?,?,?)",
    ).run(
      hash(code),
      workspaceId,
      groupId,
      parent,
      reviewer,
      ref,
      agreement,
      schoolConsentVersion,
      at,
      Math.min(at + week, term.endsAt ?? Infinity),
    );
    return code;
  }
  function preview(subject, input) {
    if (!enabled || !verifiedMailbox(subject))
      fail(403, "school_consent_unavailable");
    const code = longAccountCode(input.code);
    if (!code) fail(400, "invalid_consent_code");
    const row = db
      .prepare(
        `SELECT c.*,w.name AS schoolName,g.name AS groupName
      FROM school_consent_codes c JOIN workspaces w ON w.id=c.workspace_id
      JOIN learning_groups g ON g.id=c.group_id AND g.workspace_id=w.id
      JOIN platform_operators o ON o.subject=c.reviewer
      WHERE c.digest=? AND c.parent=? AND c.version=? AND c.expires_at>?`,
      )
      .get(hash(code), subject, schoolConsentVersion, now());
    if (
      !row ||
      row.agreement_ref !== approval(row.workspace_id) ||
      !commercial.license(row.workspace_id).active ||
      membership.get(row.workspace_id, subject)
    )
      fail(400, "invalid_consent_code");
    return row;
  }
  function accept(subject, input, validateAlias, validateLevel) {
    if (input.accepted !== true || input.version !== schoolConsentVersion)
      fail(400, "parent_consent_required");
    const row = preview(subject, input);
    if (
      row.schoolName !== input.schoolName ||
      row.groupName !== input.groupName
    )
      fail(400, "invalid_consent_code");
    const alias = validateAlias(input.alias, 32, 2);
    const level = validateLevel(input.level);
    commercial.requireSeat(row.workspace_id);
    const id = randomUUID();
    db.prepare(
      "INSERT INTO learning_profiles(id,workspace_id,group_id,alias,level) VALUES(?,?,?,?,?)",
    ).run(id, row.workspace_id, row.group_id, alias, level);
    db.prepare("INSERT INTO school_consents VALUES(?,?,?,?,?,?,?,?,NULL)").run(
      id,
      subject,
      row.reviewer,
      row.evidence_ref,
      row.agreement_ref,
      row.version,
      row.issued_at,
      now(),
    );
    db.prepare("DELETE FROM school_consent_codes WHERE digest=?").run(
      row.digest,
    );
    return { ok: true, id };
  }
  function list(subject) {
    return {
      enabled: Boolean(enabled && verifiedMailbox(subject)),
      records: db
        .prepare(
          `SELECT p.id,p.alias,w.name AS schoolName,
      g.name AS groupName,c.accepted_at AS acceptedAt,c.version,c.revoked_at AS revokedAt
      FROM school_consents c JOIN learning_profiles p ON p.id=c.profile_id JOIN workspaces w ON w.id=p.workspace_id
      LEFT JOIN learning_groups g ON g.id=p.group_id WHERE c.parent=? ORDER BY c.accepted_at DESC,p.id`,
        )
        .all(subject),
    };
  }
  function revoke(profileId) {
    db.prepare(
      "UPDATE school_consents SET revoked_at=? WHERE profile_id=? AND revoked_at IS NULL",
    ).run(now(), profileId);
    db.prepare(
      `UPDATE learning_profiles SET archived=1,entry_hash=NULL,entry_until=NULL,session_hash=NULL,session_until=NULL WHERE id=?`,
    ).run(profileId);
  }
  function withdraw(subject, input) {
    if (
      input.confirm !== true ||
      typeof input.profileId !== "string" ||
      !uuid.test(input.profileId)
    )
      fail(400, "invalid_input");
    if (
      !db
        .prepare(
          "SELECT 1 FROM school_consents WHERE profile_id=? AND parent=?",
        )
        .get(input.profileId, subject)
    )
      fail(404, "not_found");
    revoke(input.profileId);
    return { ok: true };
  }
  function suspend(workspaceId) {
    const result = db
      .prepare(
        "UPDATE school_consent_approvals SET suspended_at=? WHERE workspace_id=? AND suspended_at IS NULL",
      )
      .run(now(), workspaceId);
    if (result.changes) {
      db.prepare("DELETE FROM school_consent_codes WHERE workspace_id=?").run(
        workspaceId,
      );
      for (const { id } of db
        .prepare(
          `SELECT p.id FROM learning_profiles p JOIN school_consents c ON c.profile_id=p.id WHERE p.workspace_id=?`,
        )
        .all(workspaceId))
        revoke(id);
    }
    return { ok: true };
  }
  return {
    accept,
    approval,
    approve,
    canProcess,
    issue,
    list,
    preview,
    suspend,
    withdraw,
    verifiedMailbox,
  };
}
