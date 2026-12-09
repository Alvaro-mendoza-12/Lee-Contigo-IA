import {
  createHash,
  randomBytes,
  randomUUID,
  scrypt,
  timingSafeEqual,
} from "node:crypto";
import { isAbsolute } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { promisify } from "node:util";
import {
  initializeWorkspaces,
  initializePersonalWorkspaces,
  createWorkspaces,
  initializePilots,
} from "./workspaces.mjs";
import {
  initializeLearning,
  initializeClassroomBooks,
  createLearning,
  migrateLearningLibrary,
} from "./learning.mjs";
import { accountMailer } from "./mail.mjs";
import { operatorStatus } from "./operator-status.mjs";
import { initializeProfilePrivacy } from "./profile-privacy.mjs";
import { createParentConsent, initializeParentConsent } from "./parent-consent.mjs";
import { createSchoolConsent, initializeSchoolConsent } from "./school-consent.mjs";
import {
  initializeSelfRegistration,
  createRegistrationService,
  registrationChoice,
  reservedMailbox,
} from "./self-registration.mjs";
import { initializePathway } from "./pathway.mjs";
import { migrateWeeklyObservations } from "./weekly-reading.mjs";
import { initializeWorkshopAssignments, initializeWorkshopObservations } from "./workshop-assignments.mjs";
import { initializeReadingAnswers } from "./reading-answers.mjs";
import {
  initializeFollowUpLocations,
  initializeFollowUpObservations,
  initializeReadingFollowUps,
} from "./reading-follow-up.mjs";
import { initializePlanUsage, startPlan } from "./plan-usage.mjs";
import { createProviderQuota } from "./provider-quota.mjs";
import { registrationPolicies } from "./registration-policies.mjs";
import { longAccountCode, mailboxCode } from "./account-code-format.mjs";
import { accountCodeDigest, shortAccountCode } from "./short-account-code.mjs";
import {
  initializeOperators,
  createWorkspaceAccess,
} from "./workspace-access.mjs";
import {
  initializeDirectAccounts,
  passwordLength,
  passwordMax,
  readerPasswordMin,
  readerUsername,
  temporaryPasswordMin,
} from "./direct-accounts.mjs";

const derive = promisify(scrypt);
const kdf = { N: 32768, r: 8, p: 3, maxmem: 48 * 1024 * 1024 };
const concurrentDerivations = 2;
const waitingDerivations = 8;
const passwordWaitMs = 3500;
const dummySalt = randomBytes(16);
const dummyHash = randomBytes(32);
const minute = 60_000;
const sessionSeconds = 1800;
const appId = 0x4c434941;
const digest = (text) => createHash("sha256").update(text).digest();
const randomToken = () => randomBytes(32).toString("base64url");

export class IdentityError extends Error {
  constructor(status, message, retryAfter) {
    super(message);
    this.status = status;
    this.retryAfter = retryAfter;
  }
}

export function normalizeEmail(value) {
  if (typeof value !== "string" || value.length > 254)
    throw new IdentityError(400, "invalid_input");
  const email = value.trim().toLowerCase();
  if (
    !/^[^\s@\x00-\x1f\x7f]+@[^\s@\x00-\x1f\x7f]+\.[^\s@\x00-\x1f\x7f]+$/u.test(
      email,
    )
  )
    throw new IdentityError(400, "invalid_input");
  return email;
}

function transaction(db, work) {
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = work();
    db.exec("COMMIT");
    return result;
  } catch (error) {
    if (db.isTransaction) db.exec("ROLLBACK");
    throw error;
  }
}

function validateOperation(body, authField) {
  if (
    typeof body.operation !== "string" ||
    Object.keys(body).some((key) => ![authField, "operation", "input"].includes(key))
  )
    throw new IdentityError(400, "invalid_input");
}

export function isStudentWorkSave(action, body) {
  return action === "learning" &&
    ["submit", "workshop-complete", "complete-reading"].includes(body?.operation);
}

function initialize(db) {
  db.exec("PRAGMA busy_timeout=3000; PRAGMA foreign_keys=ON");
  transaction(db, () => {
    const marker = db.prepare("PRAGMA application_id").get().application_id;
    const version = db.prepare("PRAGMA user_version").get().user_version;
    if (marker === appId && version === 20) return;
    function upgradeDirectAccounts() {
      initializeDirectAccounts(db);
      db.exec("PRAGMA user_version = 20");
    }
    if (marker === appId && version === 19) return upgradeDirectAccounts();
    function upgradeClassroomBooks() {
      initializeClassroomBooks(db);
      upgradeDirectAccounts();
    }
    if (marker === appId && version === 18) return upgradeClassroomBooks();
    function upgradeFollowUpLocations() {
      initializeFollowUpLocations(db);
      upgradeClassroomBooks();
    }
    if (marker === appId && version === 17) return upgradeFollowUpLocations();
    function upgradeWorkshopObservations() {
      initializeWorkshopObservations(db);
      upgradeFollowUpLocations();
    }
    if (marker === appId && version === 16) return upgradeWorkshopObservations();
    function upgradeFollowUpObservations() {
      initializeFollowUpObservations(db);
      upgradeWorkshopObservations();
    }
    if (marker === appId && version === 15) return upgradeFollowUpObservations();
    function upgradeReadingFollowUps() {
      initializeReadingFollowUps(db);
      upgradeFollowUpObservations();
    }
    if (marker === appId && version === 14) return upgradeReadingFollowUps();
    function upgradeReadingAnswers() {
      initializeReadingAnswers(db);
      upgradeReadingFollowUps();
    }
    if (marker === appId && version === 13) return upgradeReadingAnswers();
    function upgradeWorkshopAssignments() {
      initializeWorkshopAssignments(db);
      upgradeReadingAnswers();
    }
    if (marker === appId && version === 12) return upgradeWorkshopAssignments();
    function upgradeWeeklyObservations() {
      migrateWeeklyObservations(db);
      upgradeWorkshopAssignments();
    }
    if (marker === appId && version === 11) return upgradeWeeklyObservations();
    function upgradeSchoolConsent() {
      initializeSchoolConsent(db);
      upgradeWeeklyObservations();
    }
    if (marker === appId && version === 10) return upgradeSchoolConsent();
    function upgradeParentConsent() {
      initializeParentConsent(db);
      upgradeSchoolConsent();
    }
    if (marker === appId && version === 9) return upgradeParentConsent();
    function upgradeWelcome() {
      db.exec(`
        CREATE TABLE account_welcomes (
          subject TEXT PRIMARY KEY NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
          claimed_at INTEGER NOT NULL
        ) STRICT;
        CREATE INDEX IF NOT EXISTS workspace_events_by_space ON workspace_events(workspace_id,id DESC);
      `);
      upgradeParentConsent();
    }
    if (marker === appId && version === 8) return upgradeWelcome();
    function upgradePolicyAcceptance() {
      db.exec(`
        CREATE TABLE account_policy_acceptances (
          subject TEXT PRIMARY KEY NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
          privacy_version TEXT NOT NULL, terms_version TEXT NOT NULL,
          accepted_at INTEGER NOT NULL
        ) STRICT;
      `);
      upgradeWelcome();
    }
    if (marker === appId && version === 7) return upgradePolicyAcceptance();
    function upgradePersonal() {
      initializePersonalWorkspaces(db);
      upgradePolicyAcceptance();
    }
    if (marker === appId && version === 6) return upgradePersonal();
    function upgradeRegistration() {
      initializeSelfRegistration(db);
      initializePlanUsage(db);
      upgradePersonal();
    }
    if (marker === appId && version === 5) return upgradeRegistration();
    function upgradeAccess() {
      initializeOperators(db);
      initializePathway(db);
      upgradeRegistration();
    }
    if (marker === appId && version === 4) return upgradeAccess();
    if (marker === appId && (version === 3 || version === 2)) {
      if (version === 2) migrateLearningLibrary(db);
      initializePilots(db);
      initializeProfilePrivacy(db);
      // Earlier membership invitations could outlive the term during which they were issued.
      db.exec(
        "DELETE FROM workspace_invitations WHERE workspace_id IN (SELECT workspace_id FROM workspace_access_terms)",
      );
      upgradeAccess();
      return;
    }
    if (marker === appId && version === 1) {
      initializeWorkspaces(db);
      initializeLearning(db);
      initializeProfilePrivacy(db);
      upgradeAccess();
      return;
    }
    if (
      marker ||
      version ||
      db.prepare("SELECT 1 FROM sqlite_master LIMIT 1").get()
    )
      throw new Error("La base no corresponde a esta versión de LeeContigo.");
    db.exec(`
      CREATE TABLE accounts (
        id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE,
        salt BLOB NOT NULL, password_hash BLOB NOT NULL, adult_declared_at INTEGER NOT NULL
      ) STRICT;
      CREATE TABLE sessions (
        digest BLOB PRIMARY KEY, subject TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
        expires_at INTEGER NOT NULL
      ) STRICT;
      CREATE INDEX sessions_subject ON sessions(subject);
      CREATE INDEX sessions_expiry ON sessions(expires_at);
      CREATE TABLE codes (
        email TEXT NOT NULL, purpose TEXT NOT NULL CHECK(purpose IN ('invite','recover')),
        digest BLOB NOT NULL, expires_at INTEGER NOT NULL, PRIMARY KEY(email,purpose)
      ) STRICT;
      CREATE INDEX codes_expiry ON codes(expires_at);
      CREATE TABLE rate_limits (
        bucket TEXT PRIMARY KEY, attempts INTEGER NOT NULL, until_ms INTEGER NOT NULL
      ) STRICT;
      CREATE INDEX rate_expiry ON rate_limits(until_ms);
      PRAGMA application_id = ${appId};
      PRAGMA user_version = 1;
    `);
    initializeWorkspaces(db);
    initializeLearning(db);
    initializeProfilePrivacy(db);
    upgradeAccess();
  });
  db.exec("PRAGMA journal_mode=WAL; PRAGMA secure_delete=ON");
}

/** @param {import("./mail.mjs").AccountMailDelivery | null} [deliver] */
export function openAccounts(
  path,
  now = Date.now,
  deliver = accountMailer(),
  {
    realReadersEnabled = process.env.LEECONTIGO_REAL_READERS_ENABLED === "1",
    schoolReadersEnabled = process.env.LEECONTIGO_SCHOOL_READERS_ENABLED === "1",
    sendProofOnSignup = false,
  } = {},
) {
  if (!path || !isAbsolute(path))
    throw new Error("Se requiere una ruta absoluta para la base propia.");
  const db = new DatabaseSync(path);
  try {
    initialize(db);
  } catch (error) {
    db.close();
    throw error;
  }
  let hashing = 0;
  const passwordQueue = [];

  async function derivePassword(password, salt) {
    if (hashing < concurrentDerivations) {
      hashing++;
    } else {
      if (passwordQueue.length >= waitingDerivations)
        throw new IdentityError(429, "rate_limited", 2);
      await new Promise((resolve, reject) => {
        const resume = () => {
          clearTimeout(timer);
          resolve();
        };
        const timer = setTimeout(() => {
          passwordQueue.splice(passwordQueue.indexOf(resume), 1);
          reject(new IdentityError(429, "rate_limited", 2));
        }, passwordWaitMs);
        passwordQueue.push(resume);
      });
    }
    try {
      return await derive(password, salt, 32, kdf);
    } finally {
      const next = passwordQueue.shift();
      if (next) next(); // Transfer the occupied slot to the next request.
      else hashing--;
    }
  }
  let closed = false;
  const commercial = createWorkspaces(db, now, (fn) =>
    db.isTransaction ? fn() : transaction(db, fn),
  );
  const providerQuota = createProviderQuota(db, now, (fn) => transaction(db, fn));
  const registrations = createRegistrationService(db, now);
  const parentConsent = createParentConsent(db, now, realReadersEnabled, registrations.hasVerifiedMailbox);
  const schoolConsent = createSchoolConsent(db, now, commercial, schoolReadersEnabled, registrations.hasVerifiedMailbox);
  const learning = createLearning(db, now, commercial, parentConsent, schoolConsent);
  const access = createWorkspaceAccess(db, now, commercial);
  const account = db.prepare(
    "SELECT id,salt,password_hash FROM accounts WHERE email=?",
  );
  const getCode = db.prepare(
    "SELECT 1 FROM codes WHERE email=? AND purpose=? AND digest=? AND expires_at>?",
  );
  const consume = db.prepare(
    "DELETE FROM codes WHERE email=? AND purpose=? AND digest=? AND expires_at>?",
  );
  const findActiveSession = db.prepare(
    "SELECT subject FROM sessions WHERE digest=? AND expires_at>?",
  );
  const temporaryPassword = db.prepare(
    "SELECT 1 FROM account_temporary_passwords WHERE subject=?",
  );
  const mustChangePassword = (subject) => Boolean(temporaryPassword.get(subject));
  const readerSalt = db.prepare(
    "SELECT salt FROM reader_credentials WHERE username=?",
  );
  function sessionSubject(tokenDigest) {
    const value = findActiveSession.get(tokenDigest, now());
    if (!value) throw new IdentityError(401, "invalid_credentials");
    return value.subject;
  }
  function sessionDigest(token) {
    if (typeof token !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(token))
      throw new IdentityError(400, "invalid_input");
    return digest(token);
  }
  const rate =
    db.prepare(`INSERT INTO rate_limits(bucket,attempts,until_ms) VALUES (?,1,?)
    ON CONFLICT(bucket) DO UPDATE SET attempts=attempts+1 RETURNING attempts,until_ms`);

  function prune() {
    const t = now();
    db.prepare("DELETE FROM codes WHERE expires_at<=?").run(t);
    db.prepare("DELETE FROM sessions WHERE expires_at<=?").run(t);
    db.prepare("DELETE FROM rate_limits WHERE until_ms<=?").run(t);
    db.prepare("DELETE FROM enrollment_codes WHERE expires_at<=?").run(t);
    db.prepare(
      "UPDATE adult_registrations SET proof_hash=NULL,proof_until=NULL WHERE proof_until<=?",
    ).run(t);
    db.prepare("DELETE FROM workspace_invitations WHERE expires_at<=?").run(t);
    db.prepare("DELETE FROM parent_consent_codes WHERE expires_at<=?").run(t);
    db.prepare("DELETE FROM school_consent_codes WHERE expires_at<=?").run(t);
    db.prepare(
      "UPDATE learning_profiles SET entry_hash=NULL,entry_until=NULL WHERE entry_until<=?",
    ).run(t);
    db.prepare(
      "UPDATE learning_profiles SET session_hash=NULL,session_until=NULL WHERE session_until<=?",
    ).run(t);
  }

  function reserveMail(email, actor) {
    const retry = transaction(db, () => {
      prune();
      const t = now();
      for (const [bucket, window, max] of [
        ["mail-global", minute, 25],
        ["mail-to:" + email, 60 * minute, 3],
        ["mail-sender:" + actor, 60 * minute, 60],
      ]) {
        const v = rate.get(digest(bucket).toString("hex"), t + window);
        if (v.attempts > max) return v.until_ms - t;
      }
      return 0;
    });
    if (retry > 0)
      throw new IdentityError(429, "rate_limited", Math.ceil(retry / 1000));
  }

  // Fixed windows shared by the operations that do not send mail.
  function reserveWindows(windows) {
    const retry = transaction(db, () => {
      prune();
      const t = now();
      for (const [bucket, window, max] of windows) {
        const v = rate.get(digest(bucket).toString("hex"), t + window);
        if (v.attempts > max) return v.until_ms - t;
      }
      return 0;
    });
    if (retry > 0)
      throw new IdentityError(429, "rate_limited", Math.ceil(retry / 1000));
  }

  const readerClientBucket = (client) =>
    digest("reader-client:" + client).toString("hex");
  const readerNameBucket = (username) =>
    digest("reader-login:" + username).toString("hex");

  function reserveReaderLogin(username, client) {
    const retry = transaction(db, () => {
      prune();
      const t = now();
      // Unsuccessful attempts from one device or network are counted after the check.
      const failures =
        client &&
        db
          .prepare("SELECT attempts,until_ms FROM rate_limits WHERE bucket=?")
          .get(readerClientBucket(client));
      if (failures && failures.attempts >= 30) return failures.until_ms - t;
      const global = rate.get("reader-login", t + minute);
      if (global.attempts > 240) return global.until_ms - t;
      const local = rate.get(readerNameBucket(username), t + 15 * minute);
      return local.attempts > 8 ? local.until_ms - t : 0;
    });
    if (retry > 0)
      throw new IdentityError(429, "rate_limited", Math.ceil(retry / 1000));
  }

  async function readerLogin(input) {
    const fields = ["username", "password", "client"];
    if (
      !input ||
      typeof input !== "object" ||
      Array.isArray(input) ||
      Object.keys(input).some((key) => !fields.includes(key)) ||
      typeof input.username !== "string" ||
      input.username.length > 64 ||
      passwordLength(input.password) < 0 ||
      passwordLength(input.password) > passwordMax ||
      (input.client !== undefined &&
        (typeof input.client !== "string" ||
          !/^[A-Za-z0-9_-]{43}$/.test(input.client)))
    )
      throw new IdentityError(400, "invalid_input");
    // Any other spelling cannot match a stored username and fails like a wrong password.
    const username = input.username.trim().toLowerCase();
    reserveReaderLogin(username, input.client);
    const salt = readerSalt.get(username)?.salt ?? dummySalt;
    const hash = await derivePassword(input.password, salt);
    try {
      const result = learning.readerEnter(username, (stored) =>
        timingSafeEqual(hash, stored),
      );
      db.prepare("DELETE FROM rate_limits WHERE bucket=?").run(
        readerNameBucket(username),
      );
      return result;
    } catch (error) {
      if (
        input.client &&
        error instanceof IdentityError &&
        error.status === 401
      )
        transaction(db, () => {
          prune();
          rate.get(readerClientBucket(input.client), now() + 15 * minute);
        });
      throw error;
    }
  }

  async function readerCredential(subject, input, required) {
    if (!input || typeof input !== "object" || Array.isArray(input))
      throw new IdentityError(400, "invalid_input");
    const { username: name, password, ...rest } = input;
    if (!required && name === undefined && password === undefined)
      return { input, credential: null };
    const username = name === undefined && required ? undefined : readerUsername(name);
    const length = passwordLength(password);
    if (
      username === null ||
      length < readerPasswordMin ||
      length > passwordMax ||
      /[\u0000-\u001f\u007f]/u.test(password)
    )
      throw new IdentityError(400, "invalid_input");
    reserveWindows([
      ["reader-credentials:" + subject, 60 * minute, 240],
    ]);
    const salt = randomBytes(16);
    const hash = await derivePassword(password, salt);
    return { input: rest, credential: { username, salt, hash } };
  }

  async function createMember(subject, input) {
    const fields = ["workspaceId", "email", "role", "temporaryPassword"];
    if (
      !input ||
      typeof input !== "object" ||
      Array.isArray(input) ||
      Object.keys(input).length !== fields.length ||
      fields.some((key) => !Object.hasOwn(input, key))
    )
      throw new IdentityError(400, "invalid_input");
    const email = normalizeEmail(input.email);
    const length = passwordLength(input.temporaryPassword);
    if (
      email.endsWith(reservedMailbox) ||
      length < temporaryPasswordMin ||
      length > passwordMax
    )
      throw new IdentityError(400, "invalid_input");
    // Check permission, workspace state and role before spending a derivation.
    commercial.memberAdmission(subject, input.workspaceId, email, input.role);
    reserveWindows([
      ["member-global", minute, 25],
      ["member-to:" + email, 60 * minute, 3],
      ["member-by:" + subject, 60 * minute, 60],
    ]);
    let salt = null;
    let hash = null;
    if (!account.get(email)) {
      salt = randomBytes(16);
      hash = await derivePassword(input.temporaryPassword, salt);
    }
    return transaction(db, () => {
      const admission = commercial.memberAdmission(
        subject,
        input.workspaceId,
        email,
        input.role,
      );
      // An account created meanwhile keeps its own password.
      let member = account.get(email)?.id;
      const created = !member;
      if (created) {
        if (!hash) throw new IdentityError(409, "account_unavailable");
        member = randomUUID();
        db.prepare(
          "INSERT INTO accounts(id,email,salt,password_hash,adult_declared_at) VALUES (?,?,?,?,?)",
        ).run(member, email, salt, hash, now());
        db.prepare(
          "INSERT INTO account_temporary_passwords(subject,issued_at) VALUES (?,?)",
        ).run(member, now());
      }
      commercial.addMember(admission, member, subject, created);
      return { created, subject: member };
    });
  }

  async function changeTemporaryPassword(subject, sessionToken, input) {
    const fields = ["password", "adult", "privacyVersion", "termsVersion"];
    if (
      !input ||
      typeof input !== "object" ||
      Array.isArray(input) ||
      Object.keys(input).some((key) => !fields.includes(key)) ||
      passwordLength(input.password) < 8 ||
      passwordLength(input.password) > passwordMax ||
      input.adult !== true
    )
      throw new IdentityError(400, "invalid_input");
    if (
      input.privacyVersion !== registrationPolicies.privacyVersion ||
      input.termsVersion !== registrationPolicies.termsVersion
    )
      throw new IdentityError(428, "policy_acceptance_required");
    limit("temporary-password", subject);
    const current = db
      .prepare("SELECT salt,password_hash FROM accounts WHERE id=?")
      .get(subject);
    const repeated = await derivePassword(input.password, current.salt);
    if (timingSafeEqual(repeated, current.password_hash))
      throw new IdentityError(400, "password_reused");
    const salt = randomBytes(16);
    const hash = await derivePassword(input.password, salt);
    transaction(db, () => {
      if (
        !db
          .prepare("DELETE FROM account_temporary_passwords WHERE subject=?")
          .run(subject).changes ||
        !db
          .prepare(
            "UPDATE accounts SET salt=?,password_hash=?,adult_declared_at=? WHERE id=? AND password_hash=?",
          )
          .run(salt, hash, now(), subject, current.password_hash).changes
      )
        throw new IdentityError(409, "password_change_not_required");
      db.prepare(
        `INSERT INTO account_policy_acceptances(subject,privacy_version,terms_version,accepted_at) VALUES (?,?,?,?)
        ON CONFLICT(subject) DO UPDATE SET privacy_version=excluded.privacy_version,
        terms_version=excluded.terms_version,accepted_at=excluded.accepted_at`,
      ).run(subject, input.privacyVersion, input.termsVersion, now());
      // Like a recovery, a new password closes every other session of the account.
      db.prepare("DELETE FROM sessions WHERE subject=? AND digest<>?").run(
        subject,
        digest(sessionToken),
      );
    });
    return { ok: true };
  }

  function newEnrollment(email) {
    if (account.get(email)) return null;
    const code = randomToken();
    db.prepare("INSERT INTO enrollment_codes VALUES(?,?,?)").run(
      digest(code),
      email,
      now() + 72 * 60 * minute,
    );
    return code;
  }

  async function sendCodes(email, enrollment, membership) {
    try {
      await deliver(email, enrollment, membership);
    } catch (error) {
      if (enrollment)
        db.prepare("DELETE FROM enrollment_codes WHERE digest=?").run(
          digest(enrollment),
        );
      if (membership)
        db.prepare("DELETE FROM workspace_invitations WHERE digest=?").run(
          digest(membership),
        );
      if (error instanceof IdentityError) throw error;
      throw new IdentityError(503, "delivery_unavailable");
    }
  }

  function limit(action, email, direct = false) {
    const retry = transaction(db, () => {
      prune();
      const t = now();
      if (direct) {
        const signups = rate.get("open-register", t + minute);
        if (signups.attempts > 12) return signups.until_ms - t;
      }
      const global = rate.get("all", t + minute);
      if (global.attempts > 80) return global.until_ms - t;
      const bucket = digest(action + ":" + email).toString("hex");
      const local = rate.get(bucket, t + 15 * minute);
      return local.attempts > 8 ? local.until_ms - t : 0;
    });
    if (retry > 0)
      throw new IdentityError(429, "rate_limited", Math.ceil(retry / 1000));
  }

  function issue(purpose, address, { allowPendingRecovery = false, automatic = false } = {}) {
    if (!["invite", "recover"].includes(purpose))
      throw new IdentityError(400, "invalid_input");
    const email = normalizeEmail(address);
    const code = automatic ? shortAccountCode() : randomToken();
    const writeIssue = () => {
      prune();
      if (Boolean(account.get(email)) !== (purpose === "recover"))
        throw new IdentityError(400, "account_unavailable");
      if (purpose === "recover" && !allowPendingRecovery)
        registrations.requireMailbox(account.get(email).id);
      const lifetime = purpose === "invite" ? 72 * 60 * minute : 15 * minute;
      db.prepare(
        `INSERT INTO codes(email,purpose,digest,expires_at) VALUES(?,?,?,?)
        ON CONFLICT(email,purpose) DO UPDATE SET digest=excluded.digest,expires_at=excluded.expires_at`,
      ).run(email, purpose, accountCodeDigest(purpose, email, code), now() + lifetime);
      return code;
    };
    return db.isTransaction ? writeIssue() : transaction(db, writeIssue);
  }

  async function sendRecovery(email) {
    if (closed) return;
    let code;
    try {
      // Preserve an unexpired code instead of replacing a code from support
      // or one already delivered by an earlier request.
      code = transaction(db, () => {
        const user = account.get(email);
        if (!user) return null;
        const pending = registrations.needsMailbox(user.id);
        if (!pending && !registrations.hasVerifiedMailbox(user.id)) return null;
        const existing = db
          .prepare(
            "SELECT 1 FROM codes WHERE email=? AND purpose='recover' AND expires_at>?",
          )
          .get(email, now());
        return existing ? null : issue("recover", email, {
          automatic: true,
          allowPendingRecovery: pending,
        });
      });
      if (code) await deliver.accountNotice(email, "recover", code);
    } catch {
      if (code && !closed) {
        console.warn("Falló la entrega de un correo de recuperación de LeeContigo.");
        db.prepare(
          "DELETE FROM codes WHERE email=? AND purpose='recover' AND digest=?",
        ).run(email, accountCodeDigest("recover", email, code));
      }
    }
  }

  function requestRecovery(body) {
    if (Object.keys(body).length !== 2 || !Object.hasOwn(body, "email"))
      throw new IdentityError(400, "invalid_input");
    if (!deliver?.accountNotice)
      throw new IdentityError(503, "delivery_unavailable");
    const email = normalizeEmail(body.email);
    if (email.endsWith(reservedMailbox)) return { accepted: true };
    try {
      reserveMail(email, "recover");
    } catch (error) {
      if (error instanceof IdentityError && error.status === 429)
        return { accepted: true };
      throw error;
    }
    // Return the same result before checking the account or contacting mail.
    setImmediate(() => {
      void sendRecovery(email).catch(() => {
        console.error("No se pudo completar la cola local de recuperación.");
      });
    });
    return { accepted: true };
  }

  async function sendMailboxProof(subject, input) {
    if (
      input !== undefined &&
      (!input ||
        typeof input !== "object" ||
        Array.isArray(input) ||
        Object.keys(input).length)
    )
      throw new IdentityError(400, "invalid_input");
    if (!deliver?.accountNotice)
      throw new IdentityError(503, "delivery_unavailable");
    const { email } = db
      .prepare("SELECT email FROM accounts WHERE id=?")
      .get(subject);
    reserveMail(email, subject);
    const code = transaction(db, () => registrations.issueProof(email, true));
    if (!code) return { accepted: true };
    try {
      await deliver.accountNotice(email, "verify", code);
    } catch {
      console.warn("Falló la entrega de un correo de verificación de LeeContigo.");
      registrations.revokeProof(subject, code);
      throw new IdentityError(503, "delivery_unavailable");
    }
    return { accepted: true };
  }

  function sendSignupProof(subject) {
    setImmediate(async () => {
      if (closed) return;
      try {
        await sendMailboxProof(subject);
      } catch {
        // The account is already durable. The adult can request a fresh code.
      }
    });
  }

  function claimWelcome(subject, email) {
    if (typeof deliver?.welcome !== "function") return null;
    const claimed = db.prepare(
      "INSERT INTO account_welcomes(subject,claimed_at) VALUES(?,?) ON CONFLICT(subject) DO NOTHING",
    ).run(subject, now());
    return claimed.changes ? email : null;
  }

  function sendWelcome(email) {
    if (!email) return;
    setImmediate(async () => {
      try {
        await deliver.welcome(email);
      } catch {
        console.warn("Falló la entrega de un correo de bienvenida de LeeContigo.");
      }
    });
  }

  function session(subject) {
    const sessionToken = randomToken();
    db.prepare("INSERT INTO sessions VALUES (?,?,?)").run(
      digest(sessionToken),
      subject,
      now() + 1000 * sessionSeconds,
    );
    return { subject, sessionToken, expiresIn: sessionSeconds };
  }

  async function authenticate(action, body) {
    const email = normalizeEmail(body.email);
    if (email.endsWith(reservedMailbox))
      throw new IdentityError(400, "invalid_input");
    const password = body.password;
    if (
      typeof password !== "string" ||
      [...password].length < 8 ||
      [...password].length > 128
    )
      throw new IdentityError(400, "invalid_input");
    if (action === "register" && body.adult !== true)
      throw new IdentityError(400, "invalid_input");
    if (
      action === "register" &&
      (body.privacyVersion !== registrationPolicies.privacyVersion ||
        body.termsVersion !== registrationPolicies.termsVersion)
    )
      throw new IdentityError(428, "policy_acceptance_required");
    const direct = action === "register" && body.inviteCode === undefined;
    const choice = direct ? registrationChoice(body) : null;
    limit(action, email, direct);
    const login = action === "login";
    const purpose = action === "register" ? "invite" : "recover";
    const previous = account.get(email);
    if (
      !direct &&
      (body.kind !== undefined ||
        body.workspaceName !== undefined ||
        body.institutionType !== undefined)
    )
      throw new IdentityError(400, "invalid_input");
    let codeHash;
    let mailedRecovery = false;
    if (!login && !direct) {
      const code = purpose === "invite" ? longAccountCode(body.inviteCode) : mailboxCode(body.recoveryCode);
      if (!code) throw new IdentityError(400, "invalid_code");
      mailedRecovery = purpose === "recover" && code.length === 10;
      codeHash = accountCodeDigest(purpose, email, code);
      const emailInvite =
        purpose === "invite" &&
        db
          .prepare(
            "SELECT 1 FROM enrollment_codes WHERE email=? AND digest=? AND expires_at>?",
          )
          .get(email, codeHash, now());
      if (!emailInvite && !getCode.get(email, purpose, codeHash, now()))
        throw new IdentityError(400, "invalid_code");
    }
    const salt = login ? (previous?.salt ?? dummySalt) : randomBytes(16);
    const hash = await derivePassword(password, salt);

    let welcomeTo;
    const result = transaction(db, () => {
      if (login) {
        // A recovery may have replaced the password while scrypt was running.
        const current = account.get(email);
        if (
          !timingSafeEqual(hash, current?.password_hash ?? dummyHash) ||
          !current
        )
          throw new IdentityError(401, "invalid_credentials");
        // A temporary password opens only the screen that replaces it.
        return mustChangePassword(current.id)
          ? { ...session(current.id), passwordChangeRequired: true }
          : session(current.id);
      }
      const redeemed = direct || consume.run(email, purpose, codeHash, now()).changes;
      const provedMailbox =
        !redeemed &&
        (purpose === "invite" &&
          db
            .prepare(
              "DELETE FROM enrollment_codes WHERE email=? AND digest=? AND expires_at>?",
            )
            .run(email, codeHash, now()).changes);
      if (!redeemed && !provedMailbox) throw new IdentityError(400, "invalid_code");
      if (purpose === "invite") {
        if (account.get(email))
          throw new IdentityError(
            direct ? 409 : 400,
            direct ? "account_unavailable" : "invalid_code",
          );
        if (!direct) {
          db.prepare("DELETE FROM enrollment_codes WHERE email=?").run(email);
          db.prepare(
            "DELETE FROM codes WHERE email=? AND purpose='invite'",
          ).run(email);
        }
        const subject = randomUUID();
        const acceptedAt = now();
        db.prepare(
          "INSERT INTO accounts(id,email,salt,password_hash,adult_declared_at) VALUES (?,?,?,?,?)",
        ).run(subject, email, salt, hash, acceptedAt);
        db.prepare(
          "INSERT INTO account_policy_acceptances(subject,privacy_version,terms_version,accepted_at) VALUES (?,?,?,?)",
        ).run(subject, body.privacyVersion, body.termsVersion, acceptedAt);
        if (provedMailbox) welcomeTo = claimWelcome(subject, email);
        if (choice) {
          const { workspaceId } = commercial.execute(subject, "create", choice);
          if (body.kind === "personal")
            db.prepare("UPDATE workspaces SET personal=1 WHERE id=?").run(
              workspaceId,
            );
          startPlan(db, { id: workspaceId, kind: choice.kind }, subject, now());
          db.prepare(
            "INSERT INTO adult_registrations(subject,workspace_id,institution_type) VALUES(?,?,?)",
          ).run(subject, workspaceId, body.institutionType ?? null);
        }
        return session(subject);
      }
      const current = account.get(email);
      if (!current) throw new IdentityError(400, "invalid_code");
      if (mailedRecovery && registrations.needsMailbox(current.id))
        registrations.recoverMailboxFromCode(current.id);
      db.prepare("UPDATE accounts SET salt=?,password_hash=? WHERE id=?").run(
        salt,
        hash,
        current.id,
      );
      db.prepare("DELETE FROM sessions WHERE subject=?").run(current.id);
      access.setOperator(current.id, false, "RECOVERY");
      db.prepare(
        "UPDATE adult_registrations SET proof_hash=NULL,proof_until=NULL,recovery_hash=NULL WHERE subject=?",
      ).run(current.id);
      return null;
    });
    sendWelcome(welcomeTo);
    if (direct && sendProofOnSignup && deliver?.accountNotice) {
      sendSignupProof(result.subject);
      return { ...result, verificationStarted: true };
    }
    return result;
  }

  async function execute(action, body) {
    if (["enroll", "workspace", "learning"].includes(action)) {
      if (!body || typeof body !== "object" || Array.isArray(body))
        throw new IdentityError(400, "invalid_input");
      if (action === "enroll") {
        if (body.operation === "request-recovery") return requestRecovery(body);
        if (Object.keys(body).length !== 1)
          throw new IdentityError(400, "invalid_input");
        if (body.operation === "delivery-mode")
          return { automatic: Boolean(deliver) };
        if (body.operation === "account-notice-mode")
          return { automatic: Boolean(deliver?.accountNotice) };
        if (!deliver) throw new IdentityError(503, "delivery_unavailable");
        const email = normalizeEmail(body.email);
        reserveMail(email, "enroll");
        const code = newEnrollment(email);
        await sendCodes(email, code, null);
        return { accepted: true };
      }
      if (action === "learning" && body.operation === "reader-login") {
        if (Object.keys(body).some((key) => !["operation", "input"].includes(key)))
          throw new IdentityError(400, "invalid_input");
        return readerLogin(body.input);
      }
      const studentOps = [
        "enter",
        "student-session",
        "student-work",
        "workshop-open",
        "workshop-complete",
        "complete-reading",
        "submit",
        "student-logout",
      ];
      const child =
        action === "learning" && studentOps.includes(body.operation);
      const authField = child ? "studentToken" : "sessionToken";
      validateOperation(body, authField);
      if (child)
        return learning.student(body.studentToken, body.operation, body.input);
      if (action === "workspace" && body.operation === "reserve-provider") {
        const hash = sessionDigest(body.sessionToken);
        return providerQuota.reserve(
          body.input,
          () => {
            const subject = sessionSubject(hash);
            if (mustChangePassword(subject))
              throw new IdentityError(403, "password_change_required");
            return subject;
          },
          commercial.reserveAllowance,
        );
      }
      const { subject } = await execute("session", {
        sessionToken: body.sessionToken,
      });
      const passwordChangeRequired = mustChangePassword(subject);
      const replacingPassword =
        action === "workspace" &&
        body.operation === "change-temporary-password";
      if (passwordChangeRequired && !replacingPassword)
        throw new IdentityError(403, "password_change_required");
      if (replacingPassword) {
        if (!passwordChangeRequired)
          throw new IdentityError(409, "password_change_not_required");
        return changeTemporaryPassword(subject, body.sessionToken, body.input);
      }
      if (action === "learning") {
        if (body.operation === "profile" || body.operation === "reader-credentials") {
          const { input, credential } = await readerCredential(
            subject,
            body.input ?? {},
            body.operation === "reader-credentials",
          );
          return learning.adult(subject, body.operation, input, credential);
        }
        return learning.adult(subject, body.operation, body.input);
      }
      if (["invite", "accept", "create-member"].includes(body.operation))
        registrations.requireMailbox(subject);
      if (body.operation === "create-member")
        return createMember(subject, body.input);
      if (body.operation === "send-mailbox-proof")
        return sendMailboxProof(subject, body.input);
      if (body.operation === "confirm-mailbox") {
        if (!body.input || Object.keys(body.input).length !== 1)
          throw new IdentityError(400, "invalid_input");
        limit("verify-mailbox", subject);
        const welcomeTo = transaction(db, () => {
          registrations.confirm(subject, body.input.code);
          const { email } = db.prepare("SELECT email FROM accounts WHERE id=?").get(subject);
          return claimWelcome(subject, email);
        });
        sendWelcome(welcomeTo);
        return { ok: true };
      }
      if (body.operation === "issue-recovery-key") {
        if (body.input && Object.keys(body.input).length)
          throw new IdentityError(400, "invalid_input");
        return registrations.issueRecoveryKey(subject);
      }
      if (
        [
          "destinations",
          "operator-overview",
          "account-settings",
          "close-other-sessions",
        ].includes(body.operation)
      ) {
        const input = body.input ?? {};
        if (
          typeof input !== "object" ||
          Array.isArray(input) ||
          Object.keys(input).length
        )
          throw new IdentityError(400, "invalid_input");
        if (body.operation === "destinations")
          return access.destinations(subject);
        if (body.operation === "operator-overview")
          return overview(subject, body.sessionToken);
        const activeSession = digest(body.sessionToken);
        if (body.operation === "close-other-sessions") {
          db.prepare("DELETE FROM sessions WHERE subject=? AND digest<>?").run(
            subject,
            activeSession,
          );
          return { ok: true };
        }
        const settings = db
          .prepare(
            `SELECT a.email,s.expires_at AS expiresAt,
          NOT EXISTS(SELECT 1 FROM adult_registrations r WHERE r.subject=a.id AND r.verified_at IS NULL) AS mailboxVerified,
          (SELECT r.institution_type FROM adult_registrations r WHERE r.subject=a.id) AS institutionType,
          (SELECT COUNT(*) FROM sessions other WHERE other.subject=a.id AND other.expires_at>?) AS activeSessions
          FROM accounts a JOIN sessions s ON s.subject=a.id WHERE a.id=? AND s.digest=?`,
          )
          .get(now(), subject, activeSession);
        return { ...settings, accountNotices: Boolean(deliver?.accountNotice) };
      }
      if (body.operation === "export-account") {
        return transaction(db, () => {
          const policyAcceptance = db
            .prepare(
              `SELECT privacy_version AS privacyVersion, terms_version AS termsVersion,
              accepted_at AS acceptedAt FROM account_policy_acceptances WHERE subject=?`,
            )
            .get(subject);
          return {
            version: 1,
            account: db
              .prepare(
                "SELECT email,adult_declared_at AS adultDeclaredAt FROM accounts WHERE id=?",
              )
              .get(subject),
            ...(policyAcceptance ? { policyAcceptance } : {}),
            memberships: db
              .prepare(
                `SELECT w.name,w.kind,m.role,w.personal FROM workspace_members m
              JOIN workspaces w ON w.id=m.workspace_id WHERE m.subject=? ORDER BY w.name,w.id`,
              )
              .all(subject)
              .map(({ personal, ...membership }) =>
                personal ? { ...membership, personal: true } : membership,
              ),
          };
        });
      }
      if (body.operation !== "invite")
        return commercial.execute(subject, body.operation, body.input);
      if (!body.input || typeof body.input !== "object")
        throw new IdentityError(400, "invalid_input");
      const permission = commercial.access(subject, body.input.workspaceId);
      if (permission.role !== "owner")
        throw new IdentityError(403, "forbidden");
      const email = normalizeEmail(body.input.email);
      reserveMail(email, subject);
      const invite = commercial.execute(subject, "invite", body.input);
      if (!deliver) return { ...invite, delivery: "manual" };
      const code = newEnrollment(email);
      await sendCodes(email, code, invite.code);
      return { expiresAt: invite.expiresAt, delivery: "email" };
    }
    const fields = {
      register: [
        "email",
        "password",
        "inviteCode",
        "adult",
        "privacyVersion",
        "termsVersion",
        "kind",
        "workspaceName",
        "institutionType",
      ],
      login: ["email", "password"],
      recover: ["email", "password", "recoveryCode"],
      session: ["sessionToken"],
      logout: ["sessionToken"],
    };
    if (
      !Object.hasOwn(fields, action) ||
      !body ||
      typeof body !== "object" ||
      Array.isArray(body) ||
      Object.keys(body).some((key) => !fields[action].includes(key))
    )
      throw new IdentityError(400, "invalid_input");
    if (action !== "session" && action !== "logout")
      return authenticate(action, body);
    const hash = sessionDigest(body.sessionToken);
    if (action === "logout") {
      db.prepare("DELETE FROM sessions WHERE digest=?").run(hash);
      return null;
    }
    const subject = sessionSubject(hash);
    return mustChangePassword(subject)
      ? { subject, passwordChangeRequired: true }
      : { subject };
  }

  function erase(address) {
    const email = normalizeEmail(address);
    return transaction(db, () => {
      const subject = account.get(email)?.id;
      commercial.forget(email, subject);
      if (subject)
        db.prepare("DELETE FROM learning_profiles WHERE id IN (SELECT profile_id FROM parent_consents WHERE parent=?)").run(subject);
      if (subject)
        db.prepare("DELETE FROM learning_profiles WHERE id IN (SELECT profile_id FROM school_consents WHERE parent=?)").run(subject);
      db.prepare("DELETE FROM codes WHERE email=?").run(email);
      db.prepare("DELETE FROM accounts WHERE email=?").run(email);
      for (const action of ["login", "register", "recover", "mail-to", "member-to"])
        db.prepare("DELETE FROM rate_limits WHERE bucket=?").run(
          digest(action + ":" + email).toString("hex"),
        );
      if (subject) {
        providerQuota.forget(subject);
        for (const action of [
          "mail-sender",
          "verify-mailbox",
          "member-by",
          "reader-credentials",
          "temporary-password",
        ])
          db.prepare("DELETE FROM rate_limits WHERE bucket=?").run(
            digest(action + ":" + subject).toString("hex"),
          );
      }
    });
  }
  function correctEmail(oldAddress, newAddress) {
    const previous = normalizeEmail(oldAddress);
    const next = normalizeEmail(newAddress);
    return transaction(db, () => {
      const current = account.get(previous);
      if (!current || previous === next || account.get(next))
        throw new IdentityError(409, "account_unavailable");
      for (const email of [previous, next]) {
        db.prepare("DELETE FROM codes WHERE email=?").run(email);
        db.prepare("DELETE FROM enrollment_codes WHERE email=?").run(email);
        db.prepare("DELETE FROM workspace_invitations WHERE email=?").run(
          email,
        );
      }
      db.prepare("UPDATE accounts SET email=? WHERE id=?").run(
        next,
        current.id,
      );
      db.prepare("DELETE FROM parent_consent_codes WHERE parent=? OR reviewer=?").run(current.id, current.id);
      db.prepare("DELETE FROM school_consent_codes WHERE parent=? OR reviewer=? OR workspace_id IN (SELECT workspace_id FROM school_consent_approvals WHERE director=?)").run(current.id, current.id, current.id);
      db.prepare(`UPDATE learning_profiles SET entry_hash=NULL,entry_until=NULL,session_hash=NULL,session_until=NULL
        WHERE id IN (SELECT profile_id FROM parent_consents WHERE parent=? UNION SELECT profile_id FROM school_consents WHERE parent=?)
        OR workspace_id IN (SELECT workspace_id FROM school_consent_approvals WHERE director=?)`).run(current.id, current.id, current.id);
      db.prepare("DELETE FROM sessions WHERE subject=?").run(current.id);
      access.setOperator(current.id, false, "EMAIL_CHANGE");
      db.prepare(
        "UPDATE adult_registrations SET verified_at=NULL,proof_hash=NULL,proof_until=NULL,recovery_hash=NULL WHERE subject=?",
      ).run(current.id);
    });
  }
  function revokeRestoredAccess() {
    return transaction(db, () => {
      db.exec(`UPDATE adult_registrations SET proof_hash=NULL,proof_until=NULL,recovery_hash=NULL;
        DELETE FROM platform_operators; DELETE FROM sessions; DELETE FROM codes;
        DELETE FROM enrollment_codes; DELETE FROM workspace_invitations; DELETE FROM parent_consent_codes;
        UPDATE learning_profiles SET entry_hash=NULL,entry_until=NULL,session_hash=NULL,session_until=NULL
        WHERE entry_hash IS NOT NULL OR entry_until IS NOT NULL OR session_hash IS NOT NULL OR session_until IS NOT NULL;`);
      db.prepare("UPDATE parent_consents SET revoked_at=? WHERE revoked_at IS NULL").run(now());
      db.exec("UPDATE learning_profiles SET archived=1 WHERE id IN (SELECT profile_id FROM parent_consents)");
      db.exec("DELETE FROM school_consent_codes");
      for (const { workspace_id } of db.prepare("SELECT workspace_id FROM school_consent_approvals WHERE suspended_at IS NULL").all())
        schoolConsent.suspend(workspace_id);
      db.prepare(
        "INSERT INTO workspace_events(workspace_id,created_at,action) VALUES(NULL,?,'restore_access_revoked')",
      ).run(now());
    });
  }
  const pendingOrders = () =>
    db
      .prepare(
        `SELECT o.id,o.workspace_id AS workspaceId,w.name,o.plan_id AS planId,o.amount_minor AS amountMinor,
    o.currency,o.seats,o.quote_until AS quoteUntil FROM workspace_orders o JOIN workspaces w ON w.id=o.workspace_id
    WHERE o.status='pending' AND o.quote_until>? ORDER BY o.created_at,o.id`,
      )
      .all(now());
  const ledger = () =>
    db
      .prepare(
        `SELECT id AS orderId,workspace_id AS workspaceId,plan_id AS planId,type,amount_minor AS amountMinor,currency,
    payment_ref AS reference,receipt_ref AS receiptRef,operator,paid_at AS paidAt,starts_at AS startsAt,ends_at AS endsAt
    FROM workspace_orders WHERE status='paid' ORDER BY paid_at,id`,
      )
      .all();
  function overview(subject, sessionToken) {
    const snapshot = transaction(db, () => {
      if (subject !== undefined) {
        access.requireOperator(subject);
        if (
          !db
            .prepare(
              "SELECT 1 FROM sessions WHERE subject=? AND digest=? AND expires_at>?",
            )
            .get(subject, digest(sessionToken), now())
        )
          throw new IdentityError(401, "invalid_credentials");
      }
      const asOf = now();
      const workspaces = { family: 0, school: 0 };
      for (const r of db
        .prepare("SELECT kind,COUNT(*) n FROM workspaces GROUP BY kind")
        .all())
        workspaces[r.kind] = r.n;
      const active = db
        .prepare(
          `SELECT COUNT(*) activeLicenses,COUNT(*) FILTER (WHERE c.source='pilot') activePilotLicenses,
        COALESCE(SUM(CASE WHEN w.personal=1 THEN MIN(c.seats,1) ELSE c.seats END),0) licensedSeats,
        COALESCE(SUM((SELECT COUNT(*) FROM learning_profiles p WHERE p.workspace_id=c.workspace_id AND p.archived=0)),0) assignedSeats
        FROM workspace_access_terms c JOIN workspaces w ON w.id=c.workspace_id WHERE c.starts_at<=? AND c.ends_at>? AND w.suspended=0`,
        )
        .get(asOf, asOf);
      return {
        asOf,
        workspaces,
        ...active,
        pendingOrders: db
          .prepare(
            "SELECT COUNT(*) n FROM workspace_orders WHERE status='pending' AND quote_until>?",
          )
          .get(asOf).n,
        reconciledGross: db
          .prepare(
            "SELECT currency,SUM(amount_minor) amountMinor,COUNT(*) transactions FROM workspace_orders WHERE status='paid' GROUP BY currency ORDER BY currency",
          )
          .all(),
      };
    });
    return subject === undefined
      ? snapshot
      : { ...snapshot, services: operatorStatus(deliver, snapshot.asOf) };
  }
  return {
    execute,
    saveStudentWork(batch) {
      return transaction(db, () => batch.map((body) => {
        try {
          if (!isStudentWorkSave("learning", body)) throw new IdentityError(400, "invalid_input");
          validateOperation(body, "studentToken");
          return { value: learning.student(body.studentToken, body.operation, body.input) };
        } catch (error) {
          if (!(error instanceof IdentityError)) throw error;
          return { error };
        }
      }));
    },
    issue: (purpose, address) => issue(purpose, address),
    erase,
    correctEmail,
    setOperator(address, enable, operator) {
      return transaction(db, () => {
        const subject = account.get(normalizeEmail(address))?.id;
        if (enable && subject) registrations.requireMailbox(subject);
        access.setOperator(subject, enable, operator);
      });
    },
    issueMailboxProof: registrations.issueProof,
    manageSchoolConsent(operation, input) {
      const fields = {
        approve: ["workspaceId", "directorEmail", "operatorEmail", "agreementRef"],
        issue: ["workspaceId", "groupId", "parentEmail", "operatorEmail", "evidenceRef"],
        suspend: ["workspaceId", "operatorEmail"],
      }[operation];
      if (!fields || !input || Object.keys(input).length !== fields.length || fields.some((key) => typeof input[key] !== "string"))
        throw new IdentityError(400, "invalid_input");
      return transaction(db, () => {
        const reviewer = account.get(normalizeEmail(input.operatorEmail))?.id;
        if (!reviewer || !registrations.hasVerifiedMailbox(reviewer)) throw new IdentityError(403, "forbidden");
        access.requireOperator(reviewer);
        if (operation === "suspend") return schoolConsent.suspend(input.workspaceId);
        const adult = account.get(normalizeEmail(operation === "approve" ? input.directorEmail : input.parentEmail))?.id;
        if (!adult || adult === reviewer) throw new IdentityError(403, "forbidden");
        return operation === "approve"
          ? schoolConsent.approve(input.workspaceId, adult, reviewer, input.agreementRef)
          : schoolConsent.issue(input.workspaceId, input.groupId, adult, reviewer, input.evidenceRef);
      });
    },
    issueParentConsent(input) {
      if (!realReadersEnabled) throw new IdentityError(403, "parent_consent_unavailable");
      const fields = ["workspaceId", "parentEmail", "operatorEmail", "evidenceRef"];
      if (!input || Object.keys(input).length !== fields.length || fields.some((key) => typeof input[key] !== "string"))
        throw new IdentityError(400, "invalid_input");
      return transaction(db, () => {
        const parent = account.get(normalizeEmail(input.parentEmail))?.id;
        const reviewer = account.get(normalizeEmail(input.operatorEmail))?.id;
        if (!parent || !reviewer || parent === reviewer || !registrations.hasVerifiedMailbox(reviewer))
          throw new IdentityError(403, "forbidden");
        access.requireOperator(reviewer);
        const membership = commercial.access(parent, input.workspaceId);
        if (!parentConsent.canCreate(parent, membership))
          throw new IdentityError(403, "parent_consent_unavailable");
        return parentConsent.issue(input.workspaceId, parent, reviewer, input.evidenceRef, membership.endsAt);
      });
    },
    recoverWithKey(input) {
      return transaction(db, () => {
        registrations.consumeRecoveryKey(input.email, input.key);
        return issue("recover", input.email, { allowPendingRecovery: true });
      });
    },
    reclaimUnverified: (input) =>
      transaction(db, () => registrations.reclaim(input)),
    revokeRestoredAccess,
    prune,
    setSuspension: commercial.setSuspension,
    transferOwner(id, email, operator) {
      return transaction(db, () => {
        const subject = account.get(normalizeEmail(email))?.id;
        if (subject) registrations.requireMailbox(subject);
        return commercial.transferOwner(id, email, operator);
      });
    },
    pendingOrders,
    grantPilot: commercial.grantPilot,
    revokePilot: commercial.revokePilot,
    pilots: commercial.pilots,
    ledger,
    overview,
    close: () => {
      closed = true;
      db.close();
    },
  };
}
