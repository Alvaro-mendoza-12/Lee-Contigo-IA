import { IdentityError } from "./store.mjs";

export function initializeOperators(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS platform_operators (
    subject TEXT PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
    appointed_at INTEGER NOT NULL, appointed_by TEXT NOT NULL
  ) STRICT`);
}

export function createWorkspaceAccess(db, now, commercial) {
  const isOperator = db.prepare(
    "SELECT 1 FROM platform_operators WHERE subject=?",
  );
  const spaces =
    db.prepare(`SELECT w.id,w.name,w.kind,w.personal,m.role,w.suspended
    FROM workspace_members m JOIN workspaces w ON w.id=m.workspace_id
    WHERE m.subject=? ORDER BY w.name COLLATE NOCASE,w.id`);
  function destinations(subject) {
    return {
      operator: Boolean(isOperator.get(subject)),
      workspaces: spaces.all(subject).map((space) => ({
        id: space.id,
        name: space.name,
        kind: space.kind,
        personal: Boolean(space.personal),
        role: space.role,
        status: space.suspended
          ? "suspended"
          : commercial.license(space.id).active
            ? "active"
            : "inactive",
      })),
    };
  }
  function requireOperator(subject) {
    if (!isOperator.get(subject)) throw new IdentityError(403, "forbidden");
  }
  // Private CLI only. Caller wraps change, audit entry and all session revocations in one transaction.
  function setOperator(subject, enable, operator) {
    if (
      !subject ||
      typeof enable !== "boolean" ||
      typeof operator !== "string" ||
      !/^[A-Z0-9][A-Z0-9_.-]{0,47}$/.test(operator)
    )
      throw new IdentityError(400, "invalid_input");
    const result = enable
      ? db
          .prepare(
            "INSERT INTO platform_operators VALUES(?,?,?) ON CONFLICT(subject) DO NOTHING",
          )
          .run(subject, now(), operator)
      : db
          .prepare("DELETE FROM platform_operators WHERE subject=?")
          .run(subject);
    if (result.changes) {
      if (!enable) {
        db.prepare("DELETE FROM parent_consent_codes WHERE reviewer=?").run(subject);
        db.prepare("DELETE FROM school_consent_codes WHERE reviewer=?").run(subject);
      }
      db.prepare("DELETE FROM sessions WHERE subject=?").run(subject);
      db.prepare(
        "INSERT INTO workspace_events(workspace_id,created_at,action,actor,target) VALUES(NULL,?,?,?,?)",
      ).run(
        now(),
        enable ? "operator_granted" : "operator_revoked",
        operator,
        subject,
      );
    }
  }
  return { destinations, requireOperator, setOperator };
}
