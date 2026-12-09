// Accounts created directly by a workspace owner (adults with a temporary
// password) and reader credentials chosen by the adult who accompanies a child.
// Readers never give an email address: the username is a pseudonym.

export const readerUsernamePattern = /^[a-z0-9._-]{3,30}$/;
export const readerPasswordMin = 6;
export const temporaryPasswordMin = 10;
export const passwordMax = 128;

export function initializeDirectAccounts(db) {
  initializeTemporaryPasswords(db);
  initializeReaderCredentials(db);
}

export function initializeTemporaryPasswords(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS account_temporary_passwords (
      subject TEXT PRIMARY KEY NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
      issued_at INTEGER NOT NULL
    ) STRICT;
  `);
}

export function initializeReaderCredentials(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS reader_credentials (
      profile_id TEXT PRIMARY KEY NOT NULL REFERENCES learning_profiles(id) ON DELETE CASCADE,
      username TEXT NOT NULL UNIQUE CHECK(
        username=lower(username) AND length(username) BETWEEN 3 AND 30
        AND username NOT GLOB '*[^a-z0-9._-]*'
      ),
      salt BLOB NOT NULL, password_hash BLOB NOT NULL,
      set_by TEXT REFERENCES accounts(id) ON DELETE SET NULL,
      updated_at INTEGER NOT NULL
    ) STRICT;
    CREATE INDEX IF NOT EXISTS reader_credentials_by_adult ON reader_credentials(set_by);
  `);
}

/** Lowercase form used for storage and look-up, or null when it cannot be a username. */
export function readerUsername(value) {
  if (typeof value !== "string") return null;
  const username = value.trim().toLowerCase();
  return readerUsernamePattern.test(username) ? username : null;
}

export function passwordLength(value) {
  return typeof value === "string" ? [...value].length : -1;
}
