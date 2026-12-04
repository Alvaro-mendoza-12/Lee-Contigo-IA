import { createHash, randomBytes } from "node:crypto";
import { longAccountCode } from "./account-code-format.mjs";
import { parentConsentVersion } from "./parent-consent-policy.mjs";
import { IdentityError } from "./store.mjs";

const expiry = 7 * 24 * 60 * 60_000;
const hash = (value) => createHash("sha256").update(value).digest();
const reference =
  /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i;

export function initializeParentConsent(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS parent_consent_codes (
      digest BLOB PRIMARY KEY NOT NULL,
      workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
      parent TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
      reviewer TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
      evidence_ref TEXT NOT NULL UNIQUE,
      version TEXT NOT NULL,
      issued_at INTEGER NOT NULL,
      expires_at INTEGER NOT NULL
    ) STRICT;
    CREATE INDEX IF NOT EXISTS parent_consent_codes_expiry ON parent_consent_codes(expires_at);
    CREATE TABLE IF NOT EXISTS parent_consents (
      profile_id TEXT PRIMARY KEY NOT NULL REFERENCES learning_profiles(id) ON DELETE CASCADE,
      parent TEXT REFERENCES accounts(id) ON DELETE SET NULL,
      reviewer TEXT REFERENCES accounts(id) ON DELETE SET NULL,
      evidence_ref TEXT NOT NULL UNIQUE,
      verified_at INTEGER NOT NULL,
      version TEXT NOT NULL,
      accepted_at INTEGER NOT NULL,
      revoked_at INTEGER
    ) STRICT;
    CREATE INDEX IF NOT EXISTS parent_consents_parent ON parent_consents(parent);
  `);
}

export function createParentConsent(db, now, enabled, verifiedMailbox) {
  function canCreate(subject, access) {
    return Boolean(
      enabled &&
      access.active &&
      access.kind === "family" &&
      access.role === "owner" &&
      verifiedMailbox(subject),
    );
  }

  function issue(workspaceId, parent, reviewer, evidenceRef, endsAt) {
    if (typeof evidenceRef !== "string" || !reference.test(evidenceRef))
      throw new IdentityError(400, "invalid_input");
    evidenceRef = evidenceRef.toLowerCase();
    const issuedAt = now();
    db.prepare(
      "DELETE FROM parent_consent_codes WHERE expires_at<=? OR version<>?",
    ).run(issuedAt, parentConsentVersion);
    if (
      db
        .prepare(
          `SELECT 1 FROM parent_consent_codes WHERE evidence_ref=?
      UNION ALL SELECT 1 FROM parent_consents WHERE evidence_ref=?`,
        )
        .get(evidenceRef, evidenceRef)
    )
      throw new IdentityError(409, "consent_review_exists");
    const code = randomBytes(32).toString("base64url");
    db.prepare("INSERT INTO parent_consent_codes VALUES(?,?,?,?,?,?,?,?)").run(
      hash(code),
      workspaceId,
      parent,
      reviewer,
      evidenceRef,
      parentConsentVersion,
      issuedAt,
      Math.min(issuedAt + expiry, endsAt ?? Infinity),
    );
    return code;
  }

  function accept(profileId, workspaceId, subject, input) {
    const code = longAccountCode(input.consentCode);
    if (
      !code ||
      input.parentConsent !== true ||
      input.consentVersion !== parentConsentVersion
    )
      throw new IdentityError(400, "parent_consent_required");
    const at = now();
    const review = db
      .prepare(
        `DELETE FROM parent_consent_codes
      WHERE digest=? AND workspace_id=? AND parent=? AND version=? AND expires_at>?
      AND EXISTS (SELECT 1 FROM platform_operators o WHERE o.subject=reviewer)
      RETURNING reviewer,evidence_ref,issued_at,version`,
      )
      .get(hash(code), workspaceId, subject, parentConsentVersion, at);
    if (!review) throw new IdentityError(400, "invalid_consent_code");
    db.prepare(
      `INSERT INTO parent_consents(profile_id,parent,reviewer,evidence_ref,verified_at,version,accepted_at)
      VALUES(?,?,?,?,?,?,?)`,
    ).run(
      profileId,
      subject,
      review.reviewer,
      review.evidence_ref,
      review.issued_at,
      review.version,
      at,
    );
  }

  function revoke(profileId) {
    db.prepare(
      "UPDATE parent_consents SET revoked_at=? WHERE profile_id=? AND revoked_at IS NULL",
    ).run(now(), profileId);
    db.prepare(
      `UPDATE learning_profiles SET archived=1,entry_hash=NULL,entry_until=NULL,
      session_hash=NULL,session_until=NULL WHERE id=?`,
    ).run(profileId);
  }

  function canProcess(consent, subject) {
    return Boolean(
      enabled &&
      consent.accepted_at !== null &&
      consent.revoked_at === null &&
      consent.version === parentConsentVersion &&
      verifiedMailbox(subject),
    );
  }

  return { accept, canCreate, canProcess, issue, revoke };
}
