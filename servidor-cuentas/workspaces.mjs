import { createHash, randomBytes, randomUUID } from "node:crypto";
import offers from "./offers.json" with { type: "json" };
import { IdentityError, normalizeEmail } from "./store.mjs";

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

// The original day survives short months (Jan 31 -> Feb 28 -> Mar 31).
function nextAnniversary(start, period, anchor) {
  const date = new Date(start);
  date.setUTCDate(1);
  date.setUTCMonth(date.getUTCMonth() + (period === "annual" ? 12 : 1));
  const last = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0),
  ).getUTCDate();
  date.setUTCDate(Math.min(anchor, last));
  return date.getTime();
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
}

const orderColumns = `id,plan_id AS planId,quantity,seats,amount_minor AS amountMinor,currency,
  status,type,created_at AS createdAt,quote_until AS quoteUntil,starts_at AS startsAt,ends_at AS endsAt,
  receipt_ref AS receiptRef,paid_at AS paidAt`;

export function createWorkspaces(db, now, write) {
  const member =
    db.prepare(`SELECT w.id,w.name,w.kind,w.suspended,m.role FROM workspaces w
    JOIN workspace_members m ON m.workspace_id=w.id WHERE w.id=? AND m.subject=?`);
  const current = db.prepare(
    "SELECT * FROM workspace_cycles WHERE workspace_id=? AND starts_at<=? AND ends_at>? ORDER BY starts_at DESC LIMIT 1",
  );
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
  function license(id) {
    const space = db
      .prepare("SELECT suspended FROM workspaces WHERE id=?")
      .get(id);
    const t = now();
    const term = current.get(id, t, t);
    const last =
      term ??
      db
        .prepare(
          "SELECT plan_id,ends_at FROM workspace_cycles WHERE workspace_id=? ORDER BY ends_at DESC LIMIT 1",
        )
        .get(id);
    return {
      active: Boolean(space && !space.suspended && term),
      capacity: term?.seats ?? 0,
      used: usedSeats.get(id).n,
      planId: last?.plan_id ?? null,
      endsAt: last?.ends_at ?? null,
      suspended: Boolean(space?.suspended),
    };
  }
  function access(subject, id) {
    const row = requireMember(subject, id);
    return { role: row.role, kind: row.kind, ...license(id) };
  }
  function requireSeat(id) {
    const value = license(id);
    if (!value.active) fail(402, "license_inactive");
    const min = db
      .prepare(
        "SELECT MIN(seats) AS n FROM workspace_cycles WHERE workspace_id=? AND ends_at>?",
      )
      .get(id, now()).n;
    if (value.used >= min) fail(409, "capacity_exceeded");
  }
  function expireQuotes() {
    db.prepare(
      "UPDATE workspace_orders SET status='cancelled' WHERE status='pending' AND quote_until<=?",
    ).run(now());
  }
  function order(subject, space, input) {
    const plan = offers.find(
      (p) => p.id === input.planId && p.kind === space.kind,
    );
    const quantity = input.quantity;
    if (
      !plan ||
      !Number.isInteger(quantity) ||
      quantity < 1 ||
      quantity > (space.kind === "school" ? 100 : 1)
    )
      fail(400, "invalid_input");
    if (space.suspended) fail(403, "workspace_suspended");
    const requestId = input.requestId ?? null;
    if (
      requestId !== null &&
      (typeof requestId !== "string" || !/^[a-f0-9-]{36}$/i.test(requestId))
    )
      fail(400, "invalid_input");
    expireQuotes();
    const existing =
      requestId &&
      db
        .prepare(
          "SELECT id,plan_id,quantity FROM workspace_orders WHERE workspace_id=? AND request_id=?",
        )
        .get(space.id, requestId);
    const pending =
      existing ||
      db
        .prepare(
          "SELECT id,plan_id,quantity FROM workspace_orders WHERE workspace_id=? AND status='pending'",
        )
        .get(space.id);
    if (pending) {
      if (pending.plan_id !== plan.id || pending.quantity !== quantity)
        fail(409, "order_pending");
      return { orderId: pending.id };
    }
    const t = now(),
      seats = plan.unitSeats * quantity;
    if (usedSeats.get(space.id).n > seats) fail(409, "capacity_exceeded");
    const active = current.get(space.id, t, t);
    const expansion = Boolean(
      active &&
      plan.kind === "school" &&
      active.plan_id === plan.id &&
      seats > active.seats,
    );
    const future = db
      .prepare(
        "SELECT 1 FROM workspace_cycles WHERE workspace_id=? AND starts_at>?",
      )
      .get(space.id, t);
    if (!expansion && future) fail(409, "cycle_scheduled");
    // Once an upcoming renewal is paid, allow expansion only inside its guaranteed seat count.
    const minFuture = db
      .prepare(
        "SELECT MIN(seats) AS n FROM workspace_cycles WHERE workspace_id=? AND starts_at>?",
      )
      .get(space.id, t).n;
    if (expansion && minFuture !== null && seats > minFuture)
      fail(409, "cycle_scheduled");
    const amount = expansion
      ? Math.max(
          1,
          Math.ceil(
            ((quantity - active.seats / plan.unitSeats) *
              plan.unitPriceMinor *
              (active.ends_at - t)) /
              (active.ends_at - active.starts_at),
          ),
        )
      : plan.unitPriceMinor * quantity;
    const due = expansion ? Math.min(t + day, active.ends_at) : t + 7 * day;
    const id = randomUUID();
    db.prepare(
      `INSERT INTO workspace_orders(id,workspace_id,plan_id,quantity,seats,amount_minor,currency,type,status,created_at,quote_until,target_cycle,request_id)
      VALUES(?,?,?,?,?,?,?,?,'pending',?,?,?,?)`,
    ).run(
      id,
      space.id,
      plan.id,
      quantity,
      seats,
      amount,
      plan.currency,
      expansion ? "expansion" : "cycle",
      t,
      due,
      expansion ? active.id : null,
      requestId,
    );
    event.run(space.id, t, "order_requested", subject, id);
    return { orderId: id };
  }
  function settle(input) {
    const { orderId, currency, amountMinor } = input;
    const payment = reference(input.reference),
      receipt = input.receiptRef ? reference(input.receiptRef) : null;
    const actor = reference(input.operator);
    if (
      typeof orderId !== "string" ||
      !Number.isSafeInteger(amountMinor) ||
      amountMinor < 1 ||
      currency !== "PEN"
    )
      fail(400, "invalid_input");
    return write(() => {
      const row = db
        .prepare("SELECT * FROM workspace_orders WHERE id=?")
        .get(orderId);
      if (!row) fail(404, "not_found");
      if (row.amount_minor !== amountMinor || row.currency !== currency)
        fail(409, "payment_mismatch");
      if (row.status === "paid") {
        if (
          row.payment_ref !== payment ||
          (receipt && receipt !== row.receipt_ref)
        )
          fail(409, "payment_conflict");
        return { orderId, startsAt: row.starts_at, endsAt: row.ends_at };
      }
      const t = now();
      if (row.status !== "pending" || row.quote_until <= t)
        fail(409, "order_closed");
      if (
        db
          .prepare("SELECT 1 FROM workspace_orders WHERE payment_ref=?")
          .get(payment)
      )
        fail(409, "duplicate_payment");
      if (
        db
          .prepare("SELECT suspended FROM workspaces WHERE id=?")
          .get(row.workspace_id).suspended
      )
        fail(409, "workspace_suspended");
      if (usedSeats.get(row.workspace_id).n > row.seats)
        fail(409, "capacity_exceeded");
      let startsAt, endsAt;
      if (row.type === "expansion") {
        const cycle = current.get(row.workspace_id, t, t);
        if (cycle?.id !== row.target_cycle || cycle.seats >= row.seats)
          fail(409, "plan_conflict");
        startsAt = t;
        endsAt = cycle.ends_at;
        db.prepare("UPDATE workspace_cycles SET seats=? WHERE id=?").run(
          row.seats,
          cycle.id,
        );
      } else {
        const plan = offers.find((p) => p.id === row.plan_id);
        if (!plan) fail(409, "plan_conflict");
        const last = db
          .prepare(
            "SELECT ends_at,anchor_day FROM workspace_cycles WHERE workspace_id=? ORDER BY ends_at DESC LIMIT 1",
          )
          .get(row.workspace_id);
        const contiguous = last && last.ends_at >= t;
        startsAt = contiguous ? last.ends_at : t;
        const anchor = contiguous
          ? last.anchor_day
          : new Date(startsAt).getUTCDate();
        endsAt = nextAnniversary(startsAt, plan.period, anchor);
        db.prepare("INSERT INTO workspace_cycles VALUES(?,?,?,?,?,?,?)").run(
          orderId,
          row.workspace_id,
          row.plan_id,
          row.seats,
          startsAt,
          endsAt,
          anchor,
        );
      }
      db.prepare(
        "UPDATE workspace_orders SET status='paid',paid_at=?,payment_ref=?,receipt_ref=?,operator=?,starts_at=?,ends_at=? WHERE id=?",
      ).run(t, payment, receipt, actor, startsAt, endsAt, orderId);
      event.run(row.workspace_id, t, "payment_reconciled", actor, orderId);
      return { orderId, startsAt, endsAt };
    });
  }
  function memberAction(subject, op, input) {
    const space = requireMember(subject, input.workspaceId, true);
    if (op === "order") return order(subject, space, input);
    if (op === "cancel-order") {
      const row = db
        .prepare(
          "SELECT status FROM workspace_orders WHERE id=? AND workspace_id=?",
        )
        .get(label(input.orderId, 64), space.id);
      if (!row) fail(404, "not_found");
      if (row.status === "paid") fail(409, "order_closed");
      if (row.status === "pending") {
        db.prepare(
          "UPDATE workspace_orders SET status='cancelled' WHERE id=?",
        ).run(input.orderId);
        event.run(space.id, now(), "order_cancelled", subject, input.orderId);
      }
      return { ok: true };
    }
    if (op === "remove-member") {
      if (input.subject === subject) fail(409, "owner_required");
      const deleted = db
        .prepare(
          "DELETE FROM workspace_members WHERE workspace_id=? AND subject=? AND role<>'owner'",
        )
        .run(space.id, label(input.subject, 64));
      if (!deleted.changes) fail(404, "not_found");
      // Removing and later re-inviting a teacher/guardian must not restore prior assignments.
      db.prepare(`UPDATE learning_profiles SET entry_hash=NULL,entry_until=NULL,session_hash=NULL,session_until=NULL
        WHERE workspace_id=? AND (guardian=? OR group_id IN (SELECT id FROM learning_groups WHERE workspace_id=? AND teacher=?))`).run(space.id,input.subject,space.id,input.subject);
      db.prepare(
        "UPDATE learning_groups SET teacher=NULL WHERE workspace_id=? AND teacher=?",
      ).run(space.id, input.subject);
      db.prepare(
        "UPDATE learning_profiles SET guardian=NULL WHERE workspace_id=? AND guardian=?",
      ).run(space.id, input.subject);
      event.run(space.id, now(), "member_removed", subject, input.subject);
      return { ok: true };
    }
    const email = normalizeEmail(input.email);
    if (op === "revoke-invite") {
      db.prepare(
        "DELETE FROM workspace_invitations WHERE workspace_id=? AND email=?",
      ).run(space.id, email);
      return { ok: true };
    }
    if (op !== "invite") fail(400, "invalid_input");
    if (space.suspended) fail(403, "workspace_suspended");
    if (input.role !== (space.kind === "school" ? "teacher" : "guardian"))
      fail(400, "invalid_input");
    const existing = db
      .prepare(
        "SELECT 1 FROM accounts a JOIN workspace_members m ON m.subject=a.id WHERE a.email=? AND m.workspace_id=?",
      )
      .get(email, space.id);
    if (existing) fail(409, "already_member");
    const count = db
      .prepare(
        "SELECT COUNT(*) AS n FROM workspace_invitations WHERE workspace_id=? AND expires_at>? AND email<>?",
      )
      .get(space.id, now(), email).n;
    if (count >= 100) fail(429, "rate_limited");
    const code = randomBytes(32).toString("base64url"),
      expiresAt = now() + 3 * day;
    db.prepare(
      `INSERT INTO workspace_invitations VALUES(?,?,?,?,?) ON CONFLICT(workspace_id,email)
      DO UPDATE SET role=excluded.role,digest=excluded.digest,expires_at=excluded.expires_at`,
    ).run(space.id, email, input.role, digest(code), expiresAt);
    return { code, expiresAt };
  }
  function execute(subject, op, input) {
    const fields = {
      list: [],
      create: ["name", "kind"],
      summary: ["workspaceId"],
      order: ["workspaceId", "planId", "quantity", "requestId"],
      "cancel-order": ["workspaceId", "orderId"],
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
            `SELECT w.id,w.kind,w.name,m.role FROM workspaces w JOIN workspace_members m ON m.workspace_id=w.id WHERE m.subject=? ORDER BY w.created_at,w.id`,
          )
          .all(subject),
      };
    return write(() => {
      if (op === "create") {
        const name = label(input.name, 80),
          kind = input.kind;
        if (kind !== "school" && kind !== "family") fail(400, "invalid_input");
        const existing = db
          .prepare(
            "SELECT w.id FROM workspaces w JOIN workspace_members m ON m.workspace_id=w.id WHERE m.subject=? AND m.role='owner' AND w.kind=? AND w.name=?",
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
            `SELECT i.* FROM workspace_invitations i JOIN accounts a ON a.email=i.email JOIN workspaces w ON w.id=i.workspace_id
          WHERE a.id=? AND i.digest=? AND i.expires_at>? AND w.suspended=0`,
          )
          .get(subject, digest(input.code), now());
        if (!invite) fail(400, "invalid_code");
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
        expireQuotes();
        return {
          workspace: { id: w.id, kind: w.kind, name: w.name, role: w.role },
          license: license(w.id),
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
                    "SELECT a.id AS subject,a.email,m.role FROM workspace_members m JOIN accounts a ON m.subject=a.id WHERE m.workspace_id=? ORDER BY a.email",
                  )
                  .all(w.id)
              : [],
        };
      }
      return memberAction(subject, op, input);
    });
  }
  function updatePaymentRecord(action, input) {
    const orderId = label(input.orderId, 64);
    const actor = reference(input.operator);
    return write(() => {
      const row = db
        .prepare(
          "SELECT workspace_id,status,receipt_ref FROM workspace_orders WHERE id=?",
        )
        .get(orderId);
      if (!row) fail(404, "not_found");
      if (action === "receipt") {
        const id = reference(input.receiptRef);
        if (row.status !== "paid") fail(409, "order_unpaid");
        if (row.receipt_ref && row.receipt_ref !== id)
          fail(409, "receipt_conflict");
        if (row.receipt_ref === id) return { ok: true };
        db.prepare("UPDATE workspace_orders SET receipt_ref=? WHERE id=?").run(
          id,
          orderId,
        );
        event.run(row.workspace_id, now(), "receipt_attached", actor, orderId);
      } else {
        if (action !== "decline") fail(400, "invalid_input");
        if (row.status === "paid") fail(409, "order_closed");
        if (row.status === "cancelled") return { ok: true };
        db.prepare(
          "UPDATE workspace_orders SET status='cancelled' WHERE id=?",
        ).run(orderId);
        event.run(row.workspace_id, now(), "payment_declined", actor, orderId);
      }
      return { ok: true };
    });
  }
  function setSuspension(id, suspended, operator) {
    const actor = reference(operator);
    return write(() => {
      const result = db
        .prepare("UPDATE workspaces SET suspended=? WHERE id=?")
        .run(suspended ? 1 : 0, label(id, 64));
      if (!result.changes) fail(404, "not_found");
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
        "UPDATE workspaces SET suspended=1 WHERE id IN (SELECT workspace_id FROM workspace_members WHERE subject=? AND role='owner')",
      ).run(subject);
    }
  }
  return {
    execute,
    license,
    access,
    requireSeat,
    settle,
    updatePaymentRecord,
    setSuspension,
    transferOwner,
    forget,
  };
}
