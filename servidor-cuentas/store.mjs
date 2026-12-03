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

const derive = promisify(scrypt);
const kdf = { N: 32768, r: 8, p: 3, maxmem: 48 * 1024 * 1024 };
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
    db.exec("ROLLBACK");
    throw error;
  }
}

function initialize(db) {
  db.exec("PRAGMA busy_timeout=3000; PRAGMA foreign_keys=ON");
  transaction(db, () => {
    const marker = db.prepare("PRAGMA application_id").get().application_id;
    const version = db.prepare("PRAGMA user_version").get().user_version;
    if (marker === appId && version === 1) return;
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
  });
  db.exec("PRAGMA journal_mode=WAL; PRAGMA secure_delete=ON");
}

export function openAccounts(path, now = Date.now) {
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
  const account = db.prepare(
    "SELECT id,salt,password_hash FROM accounts WHERE email=?",
  );
  const getCode = db.prepare(
    "SELECT 1 FROM codes WHERE email=? AND purpose=? AND digest=? AND expires_at>?",
  );
  const consume = db.prepare(
    "DELETE FROM codes WHERE email=? AND purpose=? AND digest=? AND expires_at>?",
  );
  const rate =
    db.prepare(`INSERT INTO rate_limits(bucket,attempts,until_ms) VALUES (?,1,?)
    ON CONFLICT(bucket) DO UPDATE SET attempts=attempts+1 RETURNING attempts,until_ms`);

  function prune() {
    const t = now();
    db.prepare("DELETE FROM codes WHERE expires_at<=?").run(t);
    db.prepare("DELETE FROM sessions WHERE expires_at<=?").run(t);
    db.prepare("DELETE FROM rate_limits WHERE until_ms<=?").run(t);
  }

  function limit(action, email) {
    const retry = transaction(db, () => {
      prune();
      const t = now();
      const global = rate.get("all", t + minute);
      if (global.attempts > 80) return global.until_ms - t;
      const bucket = digest(action + ":" + email).toString("hex");
      const local = rate.get(bucket, t + 15 * minute);
      return local.attempts > 8 ? local.until_ms - t : 0;
    });
    if (retry > 0)
      throw new IdentityError(429, "rate_limited", Math.ceil(retry / 1000));
  }

  function issue(purpose, address) {
    if (!["invite", "recover"].includes(purpose))
      throw new IdentityError(400, "invalid_input");
    const email = normalizeEmail(address);
    const code = randomToken();
    return transaction(db, () => {
      prune();
      if (Boolean(account.get(email)) !== (purpose === "recover"))
        throw new IdentityError(400, "account_unavailable");
      const lifetime = purpose === "invite" ? 72 * 60 * minute : 15 * minute;
      db.prepare(
        `INSERT INTO codes(email,purpose,digest,expires_at) VALUES(?,?,?,?)
        ON CONFLICT(email,purpose) DO UPDATE SET digest=excluded.digest,expires_at=excluded.expires_at`,
      ).run(email, purpose, digest(code), now() + lifetime);
      return code;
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
    const password = body.password;
    if (
      typeof password !== "string" ||
      [...password].length < 12 ||
      [...password].length > 128
    )
      throw new IdentityError(400, "invalid_input");
    if (action === "register" && body.adult !== true)
      throw new IdentityError(400, "invalid_input");
    limit(action, email);
    const login = action === "login";
    const purpose = action === "register" ? "invite" : "recover";
    const previous = account.get(email);
    let codeHash;
    if (!login) {
      const code = purpose === "invite" ? body.inviteCode : body.recoveryCode;
      if (typeof code !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(code))
        throw new IdentityError(400, "invalid_code");
      codeHash = digest(code);
      if (!getCode.get(email, purpose, codeHash, now()))
        throw new IdentityError(400, "invalid_code");
    }
    if (hashing >= 2) throw new IdentityError(429, "rate_limited", 2);
    const salt = login ? (previous?.salt ?? dummySalt) : randomBytes(16);
    hashing++;
    let hash;
    try {
      hash = await derive(password, salt, 32, kdf);
    } finally {
      hashing--;
    }

    return transaction(db, () => {
      if (login) {
        // A recovery may have replaced the password while scrypt was running.
        const current = account.get(email);
        if (
          !timingSafeEqual(hash, current?.password_hash ?? dummyHash) ||
          !current
        )
          throw new IdentityError(401, "invalid_credentials");
        return session(current.id);
      }
      if (!consume.run(email, purpose, codeHash, now()).changes)
        throw new IdentityError(400, "invalid_code");
      if (purpose === "invite") {
        if (account.get(email)) throw new IdentityError(400, "invalid_code");
        const subject = randomUUID();
        db.prepare(
          "INSERT INTO accounts(id,email,salt,password_hash,adult_declared_at) VALUES (?,?,?,?,?)",
        ).run(subject, email, salt, hash, now());
        return session(subject);
      }
      const current = account.get(email);
      if (!current) throw new IdentityError(400, "invalid_code");
      db.prepare("UPDATE accounts SET salt=?,password_hash=? WHERE id=?").run(
        salt,
        hash,
        current.id,
      );
      db.prepare("DELETE FROM sessions WHERE subject=?").run(current.id);
      return null;
    });
  }

  async function execute(action, body) {
    const fields = {
      register: ["email", "password", "inviteCode", "adult"],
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
    const token = body.sessionToken;
    if (typeof token !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(token))
      throw new IdentityError(400, "invalid_input");
    if (action === "logout") {
      db.prepare("DELETE FROM sessions WHERE digest=?").run(digest(token));
      return null;
    }
    const value = db
      .prepare("SELECT subject FROM sessions WHERE digest=? AND expires_at>?")
      .get(digest(token), now());
    if (!value) throw new IdentityError(401, "invalid_credentials");
    return { subject: value.subject };
  }

  function erase(address) {
    const email = normalizeEmail(address);
    return transaction(db, () => {
      db.prepare("DELETE FROM codes WHERE email=?").run(email);
      db.prepare("DELETE FROM accounts WHERE email=?").run(email);
      for (const action of ["login", "register", "recover"])
        db.prepare("DELETE FROM rate_limits WHERE bucket=?").run(
          digest(action + ":" + email).toString("hex"),
        );
    });
  }
  return { execute, issue, erase, prune, close: () => db.close() };
}
