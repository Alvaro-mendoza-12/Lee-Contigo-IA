import { createHash, randomBytes, randomUUID } from "node:crypto";
import { IdentityError, normalizeEmail } from "./store.mjs";
import { mailboxCode } from "./account-code-format.mjs";
import { accountCodeDigest, shortAccountCode } from "./short-account-code.mjs";

export const reservedMailbox = "@retiradas.leecontigo.invalid";
const digest = (value) => createHash("sha256").update(value).digest();

export function initializeSelfRegistration(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS adult_registrations (
    subject TEXT PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
    workspace_id TEXT NOT NULL REFERENCES workspaces(id),
    institution_type TEXT CHECK(institution_type IN ('school','academy','organization')),
    verified_at INTEGER, proof_hash BLOB, proof_until INTEGER, recovery_hash BLOB, retired_at INTEGER
  ) STRICT;`);
}

export function registrationChoice(input) {
  if (input.kind === "personal") {
    if (
      input.workspaceName !== undefined ||
      input.institutionType !== undefined
    )
      throw new IdentityError(400, "invalid_input");
    return { kind: "family", name: "Mi espacio personal" };
  }
  if (
    !["family", "school"].includes(input.kind) ||
    typeof input.workspaceName !== "string" ||
    !input.workspaceName.trim() ||
    input.workspaceName.trim().length > 80 ||
    /[\u0000-\u001f\u007f]/u.test(input.workspaceName) ||
    (input.kind === "school"
      ? !["school", "academy", "organization"].includes(input.institutionType)
      : input.institutionType !== undefined)
  )
    throw new IdentityError(400, "invalid_input");
  return { kind: input.kind, name: input.workspaceName.trim() };
}

export function createRegistrationService(db, now) {
  const address = db.prepare(
    "SELECT a.id,r.verified_at,r.subject,r.retired_at,r.proof_until FROM accounts a LEFT JOIN adult_registrations r ON a.id=r.subject WHERE a.email=?",
  );
  const pending = db.prepare(
    "SELECT 1 FROM adult_registrations WHERE subject=? AND verified_at IS NULL",
  );
  // An unconfirmed address can belong to someone other than the workspace creator.
  const privateAccess = db.prepare(`
    WITH memberships AS (SELECT workspace_id,role FROM workspace_members WHERE subject=$subject)
    SELECT 1 WHERE
      EXISTS (SELECT 1 FROM platform_operators WHERE subject=$subject)
      OR EXISTS (SELECT 1 FROM memberships WHERE role<>'owner')
      OR EXISTS (SELECT 1 FROM workspace_members m
        JOIN memberships USING (workspace_id) WHERE m.subject<>$subject)
      OR EXISTS (SELECT 1 FROM learning_profiles WHERE guardian=$subject)
      OR EXISTS (SELECT 1 FROM learning_profiles JOIN memberships USING (workspace_id))
      OR EXISTS (SELECT 1 FROM learning_groups JOIN memberships USING (workspace_id))
      OR EXISTS (SELECT 1 FROM learning_materials JOIN memberships USING (workspace_id))
      OR EXISTS (SELECT 1 FROM workspace_access_terms JOIN memberships USING (workspace_id))
      OR EXISTS (SELECT 1 FROM parent_consents WHERE parent=$subject OR reviewer=$subject)
      OR EXISTS (SELECT 1 FROM school_consents WHERE parent=$subject OR reviewer=$subject)
      OR EXISTS (SELECT 1 FROM school_consent_approvals WHERE director=$subject OR reviewer=$subject)
  `);
  function requireMailbox(subject) {
    if (needsMailbox(subject))
      throw new IdentityError(403, "mailbox_unverified");
  }
  const needsMailbox = (subject) => Boolean(pending.get(subject));
  function hasVerifiedMailbox(subject) {
    return Boolean(
      db
        .prepare(
          "SELECT 1 FROM adult_registrations WHERE subject=? AND verified_at IS NOT NULL AND retired_at IS NULL",
        )
        .get(subject),
    );
  }
  function issueProof(input, automatic = false) {
    const row = address.get(normalizeEmail(input));
    if (!row?.subject || row.verified_at !== null || row.retired_at !== null)
      throw new IdentityError(400, "invalid_input");
    if (automatic && row.proof_until > now()) return null;
    const code = automatic ? shortAccountCode() : randomBytes(32).toString("base64url");
    db.prepare(
      "UPDATE adult_registrations SET proof_hash=?,proof_until=? WHERE subject=?",
    ).run(accountCodeDigest("verify", row.id, code), now() + 15 * 60_000, row.id);
    return code;
  }
  function confirm(subject, input) {
    const code = mailboxCode(input);
    if (
      !code ||
      !db
        .prepare(
          "UPDATE adult_registrations SET verified_at=?,proof_hash=NULL,proof_until=NULL,recovery_hash=NULL WHERE subject=? AND retired_at IS NULL AND verified_at IS NULL AND proof_hash=? AND proof_until>?",
        )
        .run(now(), subject, accountCodeDigest("verify", subject, code), now()).changes
    )
      throw new IdentityError(400, "invalid_code");
    return { ok: true };
  }
  function revokeProof(subject, code) {
    db.prepare(
      "UPDATE adult_registrations SET proof_hash=NULL,proof_until=NULL WHERE subject=? AND proof_hash=?",
    ).run(subject, accountCodeDigest("verify", subject, code));
  }
  function issueRecoveryKey(subject) {
    const key = randomBytes(32).toString("base64url");
    if (
      !db
        .prepare(
          "UPDATE adult_registrations SET recovery_hash=? WHERE subject=? AND verified_at IS NULL AND retired_at IS NULL",
        )
        .run(digest(key), subject).changes
    )
      throw new IdentityError(409, "account_unavailable");
    return { key };
  }
  function consumeRecoveryKey(email, key) {
    if (
      typeof key !== "string" ||
      !/^[\w-]{43}$/.test(key) ||
      !db
        .prepare(
          "UPDATE adult_registrations SET recovery_hash=NULL WHERE subject=(SELECT id FROM accounts WHERE email=?) AND verified_at IS NULL AND retired_at IS NULL AND recovery_hash=?",
        )
        .run(normalizeEmail(email), digest(key)).changes
    )
      throw new IdentityError(400, "invalid_code");
  }
  function recoverMailboxFromCode(subject) {
    if (privateAccess.get({ $subject: subject }))
      throw new IdentityError(409, "recovery_assistance_required");
    db.prepare(
      "UPDATE adult_registrations SET verified_at=? WHERE subject=? AND verified_at IS NULL AND retired_at IS NULL",
    ).run(now(), subject);
  }
  function reclaim(input) {
    const email = normalizeEmail(input.email);
    const row = address.get(email);
    if (
      !row?.subject ||
      row.verified_at !== null ||
      row.retired_at !== null ||
      typeof input.operator !== "string" ||
      !/^[A-Z0-9][A-Z0-9.-]{0,47}$/.test(input.operator)
    )
      throw new IdentityError(409, "account_unavailable");
    // Preserve the existing private workspace and its data. The verified claimant starts a separate account.
    db.prepare(
      "UPDATE accounts SET email=?,salt=?,password_hash=? WHERE id=?",
    ).run(
      randomUUID() + reservedMailbox,
      randomBytes(16),
      randomBytes(32),
      row.subject,
    );
    db.prepare(
      "UPDATE adult_registrations SET proof_hash=NULL,proof_until=NULL,recovery_hash=NULL,retired_at=? WHERE subject=?",
    ).run(now(), row.subject);
    db.prepare(
      "UPDATE workspaces SET suspended=1 WHERE id IN (SELECT workspace_id FROM workspace_members WHERE subject=? AND role='owner')",
    ).run(row.subject);
    db.prepare("DELETE FROM sessions WHERE subject=?").run(row.subject);
    db.prepare("DELETE FROM enrollment_codes WHERE email=?").run(email);
    db.prepare("DELETE FROM codes WHERE email=?").run(email);
    db.prepare(
      "INSERT INTO workspace_events(workspace_id,created_at,action,actor,target) VALUES(NULL,?,'unverified_mailbox_released',?,?)",
    ).run(now(), input.operator, row.subject);
  }
  return {
    requireMailbox,
    needsMailbox,
    hasVerifiedMailbox,
    issueProof,
    revokeProof,
    confirm,
    reclaim,
    issueRecoveryKey,
    consumeRecoveryKey,
    recoverMailboxFromCode,
  };
}
