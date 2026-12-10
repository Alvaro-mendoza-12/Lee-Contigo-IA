import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { spawnSync } from "node:child_process";
import { openAccounts } from "../servidor-cuentas/store.mjs";
import { registrationPolicies } from "../servidor-cuentas/registration-policies.mjs";

type Data = Record<string, unknown>;
const password = "Una clave suficientemente larga.";
function fixture(
  t: { after: (f: () => void) => void },
  mail?: (
    to: string,
    enroll: string | null,
    invite: string | null,
  ) => Promise<void>,
) {
  const dir = mkdtempSync(join(tmpdir(), "lectura-comercial-"));
  const path = join(dir, "test.sqlite");
  let time = Date.UTC(2027, 0, 31, 12);
  const store = openAccounts(path, () => time, mail ?? null);
  t.after(() => {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  });
  async function account(email: string, code = store.issue("invite", email)) {
    return (await store.execute("register", {
      email,
      inviteCode: code,
      password,
      adult: true,
      ...registrationPolicies,
    })) as { subject: string; sessionToken: string };
  }
  async function request(token: string, operation: string, input: Data = {}) {
    return await store.execute("workspace", {
      sessionToken: token,
      operation,
      input,
    });
  }
  return {
    store,
    account,
    request,
    path,
    setTime: (newTime: number) => {
      time = newTime;
    },
    now: () => time,
  };
}

test("solo el operador concede un piloto con fecha y cupos; los reintentos no amplían su vigencia ni producen ingresos", async (t) => {
  const f = fixture(t);
  const account = await f.account("piloto@example.test");
  const rpc = (op: string, input: Data) =>
    f.request(account.sessionToken, op, input);
  const { workspaceId } = await rpc("create", {
    kind: "school",
    name: "Aula piloto",
  });
  const family = await rpc("create", { kind: "family", name: "Casa" });
  const grant = {
    workspaceId,
    seats: 25,
    days: 30,
    operator: "OPS",
    reference: "EDU-001",
  };
  await assert.rejects(
    rpc("order", { workspaceId, planId: "school-reader-year", quantity: 25 }),
    /invalid_input/,
  );
  await assert.rejects(
    rpc("cancel-order", { workspaceId, orderId: "anterior" }),
    /invalid_input/,
  );
  for (const op of [
    "order",
    "cancel-order",
    "checkout",
    "settle",
    "grant-pilot",
    "grantPilot",
  ]) {
    await assert.rejects(rpc(op, grant), /invalid_input/);
  }
  assert.equal((await rpc("summary", { workspaceId })).license.source, null);
  assert.throws(
    () => f.store.grantPilot({ ...grant, workspaceId: family.workspaceId }),
    /invalid_input/,
  );
  assert.throws(
    () => f.store.grantPilot({ ...grant, days: 0 }),
    /invalid_input/,
  );
  const term = f.store.grantPilot(grant);
  assert.equal(term.source, "pilot");
  assert.equal(term.endsAt - term.startsAt, 30 * 86_400_000);
  assert.deepEqual(f.store.grantPilot(grant), term);
  assert.throws(
    () => f.store.grantPilot({ ...grant, seats: 1 }),
    /pilot_reference_conflict/,
  );
  assert.throws(
    () => f.store.grantPilot({ ...grant, reference: "EDU-2" }),
    /license_overlap/,
  );
  const summary = await rpc("summary", { workspaceId });
  assert.equal(summary.license.active, true);
  assert.equal(summary.license.source, "pilot");
  assert.equal(summary.license.planId, null);
  assert.equal(summary.license.capacity, 25);
  assert.deepEqual(summary.orders, []);
  assert.equal((await rpc("summary", family)).license.active, false);
  assert.equal(f.store.overview().activePilotLicenses, 1);
  f.store.setSuspension(workspaceId, true, "OPERADOR");
  assert.equal((await rpc("summary", { workspaceId })).license.active, false);
  f.store.setSuspension(workspaceId, false, "OPERADOR");
  assert.equal((await rpc("summary", { workspaceId })).license.active, true);
  f.setTime(term.endsAt);
  assert.equal(f.store.overview().activeLicenses, 0);
  const logged = await f.store.execute("login", {
    email: "piloto@example.test",
    password,
  });
  const expired = (
    await f.request(logged.sessionToken, "summary", { workspaceId })
  ).license;
  assert.equal(expired.active, false);
  assert.equal(expired.endsAt, term.endsAt);
  assert.deepEqual(f.store.grantPilot(grant), term);
  const renewed = f.store.grantPilot({
    ...grant,
    reference: "EDU-002",
    days: 7,
  });
  assert.equal(renewed.startsAt, term.endsAt);
  assert.equal(f.store.pilots().length, 2);
  assert.deepEqual(f.store.pendingOrders(), []);
  assert.deepEqual(f.store.ledger(), []);
  assert.deepEqual(f.store.overview().reconciledGross, []);
  const db = new DatabaseSync(f.path, { readOnly: true });
  try {
    assert.equal(
      db
        .prepare(
          "SELECT count(*) n FROM workspace_events WHERE action='pilot_granted' AND actor='OPS'",
        )
        .get()?.n,
      2,
    );
  } finally {
    db.close();
  }
});

test("solo la CLI revoca: conserva el historial, no reactiva al reintentar, mantiene aislados otros espacios y el libro", async (t) => {
  const f = fixture(t);
  f.setTime(Date.now());
  const a = await f.account("revocacion@example.test");
  const { workspaceId } = await f.request(a.sessionToken, "create", { name: "Piloto", kind: "family" });
  const grant = { workspaceId, seats: 3, days: 7, reference: "AUT-01", operator: "OPER" };
  const revoke = { workspaceId, reference: grant.reference, operator: "CONTROL" };
  const original = f.store.grantPilot(grant);
  await assert.rejects(f.request(a.sessionToken, "revoke-pilot", revoke), /invalid_input/);
  assert.throws(() => f.store.revokePilot({ ...revoke, workspaceId: "otro" }), /not_found/);
  const run = () => spawnSync(process.execPath, ["servidor-cuentas/billing.mjs", "revoke-pilot"], {
    input: JSON.stringify(revoke), encoding: "utf8", env: { ...process.env, LEECONTIGO_IDENTITY_DB: f.path },
  });
  const result = run();
  assert.equal(result.status, 0, result.stderr);
  const revoked = JSON.parse(result.stdout);
  assert.equal(revoked.revokedBy, "CONTROL");
  assert.equal(revoked.endsAt, original.endsAt);
  f.setTime(revoked.revokedAt);
  assert.equal(f.store.overview().activeLicenses, 0);
  f.store.setSuspension(workspaceId, false, "OPER");
  assert.equal(f.store.grantPilot(grant).revokedAt, revoked.revokedAt);
  assert.equal(f.store.overview().activeLicenses, 0);
  f.store.grantPilot({ ...grant, reference: "AUT-02" });
  assert.equal(run().stdout, result.stdout);
  assert.equal(f.store.overview().activeLicenses, 1);
  assert.deepEqual(f.store.ledger(), []);
  const db = new DatabaseSync(f.path, { readOnly: true });
  try {
    assert.equal(db.prepare("SELECT count(*) n FROM workspace_events WHERE action='pilot_revoked'").get()?.n, 1);
    assert.equal(db.prepare("PRAGMA user_version").get()?.user_version, 20);
  } finally { db.close(); }
});

test("v3 actualiza la concesión sin cambiar fechas e invalida las invitaciones antiguas una sola vez", async (t) => {
  const f = fixture(t);
  const a = await f.account("upgrade@example.test");
  const { workspaceId } = await f.request(a.sessionToken, "create", { name: "Prueba", kind: "family" });
  const grant = f.store.grantPilot({ workspaceId, seats: 3, days: 5, reference: "UP-1", operator: "OPS" });
  const invite = { workspaceId, email: "pendiente@example.test", role: "guardian" };
  await f.request(a.sessionToken, "invite", invite);
  // Rebuild the v3 read model of a grant and its old mailbox-only invitation.
  const db = new DatabaseSync(f.path);
  db.exec(`DROP VIEW workspace_access_terms; DROP TABLE workspace_pilot_revocations;
    DROP TABLE account_welcomes;
    DROP TABLE account_policy_acceptances;
    CREATE VIEW workspace_access_terms AS SELECT workspace_id,plan_id,seats,starts_at,ends_at,'paid' AS source FROM workspace_cycles
      UNION ALL SELECT workspace_id,NULL,seats,starts_at,ends_at,'pilot' FROM workspace_pilots;
    PRAGMA user_version=3;`);
  const count = () => db.prepare("SELECT count(*) n FROM workspace_invitations").get()?.n;
  assert.equal(count(), 1);
  try {
    const updated = openAccounts(f.path, f.now, null);
    try {
      assert.equal(count(), 0);
      assert.deepEqual(updated.pilots()[0], grant);
      assert.equal(updated.overview().activePilotLicenses, 1);
      await updated.execute("workspace", { sessionToken: a.sessionToken, operation: "invite", input: invite });
    } finally { updated.close(); }
    const reopened = openAccounts(f.path, f.now, null);
    try {
      assert.equal(count(), 1);
      assert.equal(reopened.revokePilot({ workspaceId, reference: "UP-1", operator: "OPS" }).revokedAt, f.now());
      assert.equal(count(), 0);
      assert.deepEqual(db.prepare("PRAGMA foreign_key_check").all(), []);
    } finally { reopened.close(); }
  } finally { db.close(); }
});

test("la migración v2 conserva la licencia y el pago históricos e impide solapar un piloto", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "lectura-historico-"));
  const path = join(dir, "base.sqlite");
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const clock = Date.UTC(2026, 10, 1);
  const base = openAccounts(path, () => clock, null);
  const email = "historico@example.test";
  const user = await base.execute("register", {
    email,
    password,
    adult: true,
    ...registrationPolicies,
    inviteCode: base.issue("invite", email),
  });
  const rpc = {
    sessionToken: user.sessionToken,
    operation: "create",
    input: { name: "Hogar", kind: "family" },
  };
  const { workspaceId } = await base.execute("workspace", rpc);
  base.close();
  const raw = new DatabaseSync(path);
  try {
    raw.exec(
      "DROP VIEW workspace_access_terms; DROP TABLE workspace_pilots; DROP TABLE account_policy_acceptances; DROP TABLE account_welcomes; PRAGMA user_version=2;",
    );
    raw
      .prepare(
        "INSERT INTO workspace_orders(id,workspace_id,plan_id,quantity,seats,amount_minor,currency,type,status,created_at,quote_until,payment_ref,operator,paid_at,starts_at,ends_at) VALUES('old',?,'family-month',1,3,1990,'PEN','cycle','paid',?,?,'REGISTRO-ANTERIOR','OPERADOR',?,?,?)",
      )
      .run(workspaceId, clock, clock + 100, clock, clock, clock + 86400000);
    raw
      .prepare(
        "INSERT INTO workspace_cycles VALUES('old',?,'family-month',3,?,?,1)",
      )
      .run(workspaceId, clock, clock + 86400000);
  } finally {
    raw.close();
  }
  const migrated = openAccounts(path, () => clock, null);
  try {
    assert.equal(migrated.ledger()[0].reference, "REGISTRO-ANTERIOR");
    assert.equal(migrated.overview().reconciledGross[0].amountMinor, 1990);
    assert.equal(migrated.overview().activePilotLicenses, 0);
    const summary = await migrated.execute("workspace", {
      ...rpc,
      operation: "summary",
      input: { workspaceId },
    });
    assert.equal(summary.license.source, "paid");
    assert.equal(summary.license.active, true);
    assert.equal(summary.orders[0].status, "paid");
    assert.throws(
      () =>
        migrated.grantPilot({
          workspaceId,
          seats: 3,
          days: 1,
          reference: "PRUEBA",
          operator: "TEST",
        }),
      /license_overlap/,
    );
    assert.equal(migrated.pilots().length, 0);
  } finally {
    migrated.close();
  }
});

test("la CLI privada concede una referencia y expone auditoría sin activar pagos", async (t) => {
  const f = fixture(t);
  const account = await f.account("cli@example.test");
  const { workspaceId } = await f.request(account.sessionToken, "create", {
    name: "Participantes",
    kind: "school",
  });
  const args = {
    workspaceId,
    seats: 18,
    days: 14,
    reference: "GRUPO-X",
    operator: "SUPERVISOR",
  };
  const run = (name: string, data?: Data) =>
    spawnSync(process.execPath, ["servidor-cuentas/billing.mjs", name], {
      env: { ...process.env, LEECONTIGO_IDENTITY_DB: f.path },
      input: data ? JSON.stringify(data) : undefined,
      encoding: "utf8",
    });
  const issued = run("grant-pilot", args);
  assert.equal(issued.status, 0, issued.stderr);
  assert.deepEqual(
    JSON.parse(issued.stdout),
    JSON.parse(run("grant-pilot", args).stdout),
  );
  assert.equal(JSON.parse(run("pilots").stdout)[0].reference, args.reference);
  assert.deepEqual(JSON.parse(run("ledger").stdout), []);
  assert.notEqual(run("settle", args).status, 0);
});

test("solo un adulto con el correo invitado puede ingresar, los permisos se aplican por espacio", async (t) => {
  const f = fixture(t),
    owner = await f.account("owner@example.test"),
    teacher = await f.account("teacher@example.test"),
    stranger = await f.account("otro@example.test");
  const { workspaceId } = await f.request(owner.sessionToken, "create", {
    name: "Aula",
    kind: "school",
  });
  const accepted = {
    workspaceId,
    email: "Teacher@example.test",
    role: "teacher",
  };
  await assert.rejects(
    f.request(teacher.sessionToken, "summary", { workspaceId }),
    /forbidden/,
  );
  const old = await f.request(owner.sessionToken, "invite", accepted);
  const fresh = await f.request(owner.sessionToken, "invite", accepted);
  assert.equal(fresh.delivery, "manual");
  const pending = await f.request(owner.sessionToken, "summary", {
    workspaceId,
  });
  assert.deepEqual(pending.invitations.map((invite: object) => ({ ...invite })), [
    {
      email: "teacher@example.test",
      role: "teacher",
      expiresAt: fresh.expiresAt,
    },
  ]);
  assert.deepEqual(Object.keys(pending.activity[0]).sort(), [
    "action",
    "createdAt",
    "id",
  ]);
  assert.equal(pending.activity[0].action, "invite_created");
  await assert.rejects(
    f.request(teacher.sessionToken, "accept", { code: old.code }),
    /invalid_code/,
  );
  await assert.rejects(
    f.request(stranger.sessionToken, "accept", { code: fresh.code }),
    /invalid_code/,
  );
  assert.deepEqual(
    await f.request(teacher.sessionToken, "accept", { code: fresh.code }),
    { workspaceId },
  );
  await assert.rejects(
    f.request(teacher.sessionToken, "accept", { code: fresh.code }),
    /invalid_code/,
  );
  const summary = await f.request(teacher.sessionToken, "summary", {
    workspaceId,
  });
  assert.equal(summary.workspace.role, "teacher");
  assert.deepEqual(summary.orders, []);
  assert.deepEqual(summary.members, []);
  assert.deepEqual(summary.invitations, []);
  assert.deepEqual(summary.activity, []);
  const afterAccept = await f.request(owner.sessionToken, "summary", {
    workspaceId,
  });
  assert.deepEqual(afterAccept.invitations, []);
  assert.equal(afterAccept.activity[0].action, "member_joined");
  await f.request(owner.sessionToken, "invite", {
    ...accepted,
    email: "revocada@example.test",
  });
  await f.request(owner.sessionToken, "revoke-invite", {
    workspaceId,
    email: "revocada@example.test",
  });
  const afterRevoke = await f.request(owner.sessionToken, "summary", {
    workspaceId,
  });
  assert.deepEqual(afterRevoke.invitations, []);
  assert.equal(afterRevoke.activity[0].action, "invite_revoked");
  await assert.rejects(
    f.request(teacher.sessionToken, "order", {
      workspaceId,
      planId: "school-reader-month",
      quantity: 25,
    }),
    /invalid_input/,
  );
  await f.request(owner.sessionToken, "remove-member", {
    workspaceId,
    subject: teacher.subject,
  });
  await assert.rejects(
    f.request(teacher.sessionToken, "summary", { workspaceId }),
    /forbidden/,
  );
  await assert.rejects(
    f.request(stranger.sessionToken, "invite", accepted),
    /forbidden/,
  );
});

test("el envío entrega las credenciales solo al buzón, convive con el alta operativa y revoca códigos en fallos", async (t) => {
  const sent: { to: string; enroll: string | null; invite: string | null }[] =
    [];
  let offline = false;
  const f = fixture(t, async (to, enroll, invite) => {
    sent.push({ to, enroll, invite });
    if (offline) throw Error("smtp offline");
  });
  const owner = await f.account("owner@example.test");
  const { workspaceId } = await f.request(owner.sessionToken, "create", {
    name: "Familia",
    kind: "family",
  });
  const result = await f.request(owner.sessionToken, "invite", {
    workspaceId,
    email: "mama@example.test",
    role: "guardian",
  });
  assert.equal(result.delivery, "email");
  assert.equal("code" in result, false);
  assert.equal(sent.at(-1)?.to, "mama@example.test");
  const guardian = await f.account("mama@example.test", sent.at(-1)!.enroll!);
  await f.request(guardian.sessionToken, "accept", {
    code: sent.at(-1)!.invite,
  });
  const operator = f.store.issue("invite", "buyer@example.test");
  assert.deepEqual(
    await f.store.execute("enroll", { email: "buyer@example.test" }),
    { accepted: true },
  );
  await f.account("buyer@example.test", operator);
  await assert.rejects(
    f.account("buyer@example.test", sent.at(-1)!.enroll!),
    /invalid_code/,
  );
  assert.deepEqual(
    await f.store.execute("enroll", { email: "buyer@example.test" }),
    { accepted: true },
  );
  assert.equal(sent.at(-1)?.enroll, null);
  offline = true;
  await assert.rejects(
    f.store.execute("enroll", { email: "failed@example.test" }),
    /delivery_unavailable/,
  );
  await assert.rejects(
    f.account("failed@example.test", sent.at(-1)!.enroll!),
    /invalid_code/,
  );
});

test("la migración v1 conserva cuentas y sesiones y agrega los espacios sin inventar licencias", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "lectura-migracion-"));
  const path = join(dir, "migrar.sqlite");
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const today = Date.UTC(2027, 0, 1);
  const old = openAccounts(path, () => today);
  const email = "anterior@example.test";
  const a = await old.execute("register", {
    email,
    password,
    adult: true,
    ...registrationPolicies,
    inviteCode: old.issue("invite", email),
  });
  old.close();
  const raw = new DatabaseSync(path);
  raw.exec("PRAGMA foreign_keys=OFF; DROP VIEW workspace_access_terms");
  for (const table of raw
    .prepare(
      "SELECT name FROM sqlite_master WHERE type='table' AND name NOT IN ('accounts','sessions','codes','rate_limits')",
    )
    .all()) {
    assert.match(String(table.name), /^[a-z_]+$/);
    raw.exec("DROP TABLE " + table.name);
  }
  raw.exec("PRAGMA user_version=1");
  raw.close();
  const updated = openAccounts(path, () => today);
  try {
    assert.deepEqual(
      await updated.execute("session", { sessionToken: a.sessionToken }),
      { subject: a.subject },
    );
    assert.deepEqual(
      (
        await updated.execute("workspace", {
          sessionToken: a.sessionToken,
          operation: "list",
          input: {},
        })
      ).workspaces,
      [],
    );
    assert.equal(updated.pendingOrders().length, 0);
  } finally {
    updated.close();
  }
});

test("los cupos de familia se comprueban al crear y reponer; archivar permite otra asignación", async (t) => {
  const f = fixture(t),
    owner = await f.account("familia@example.test");
  const { workspaceId } = await f.request(owner.sessionToken, "create", {
    name: "Casa",
    kind: "family",
  });
  const edu = (operation: string, input: Data) =>
    f.store.execute("learning", {
      sessionToken: owner.sessionToken,
      operation,
      input: { workspaceId, ...input },
    });
  const profile = (alias: string) =>
    edu("profile", { alias, level: "inicial", synthetic: true });
  await assert.rejects(profile("Luna"), /license_inactive/);
  f.store.grantPilot({
    workspaceId,
    seats: 3,
    days: 30,
    reference: "CASA-1",
    operator: "TEST",
  });
  const luna = await profile("Luna");
  await profile("Faro");
  const attempts = await Promise.allSettled([
    profile("Bosque"),
    profile("Nube"),
  ]);
  assert.equal(attempts.filter((a) => a.status === "fulfilled").length, 1);
  assert.equal(
    (await f.request(owner.sessionToken, "summary", { workspaceId })).license
      .used,
    3,
  );
  await edu("archive", { profileId: luna.id });
  await profile("Cometa");
  await assert.rejects(
    edu("restore", { profileId: luna.id }),
    /capacity_exceeded/,
  );
  assert.equal(f.store.overview().assignedSeats, 3);
});

test("la revocación de restauración exige confirmación y retira todos los accesos de adultos y alumnos en la versión actual", async (t) => {
  const f = fixture(t, async () => {}),
    owner = await f.account("propietaria@example.test");
  const { workspaceId } = await f.request(owner.sessionToken, "create", {
    name: "Lecturas",
    kind: "family",
  });
  f.store.grantPilot({
    workspaceId,
    seats: 3,
    days: 30,
    reference: "CASA-2",
    operator: "TEST",
  });
  f.store.issue("recover", "propietaria@example.test");
  await f.request(owner.sessionToken, "invite", {
    workspaceId,
    email: "buzon@example.test",
    role: "guardian",
  });
  const adult = (operation: string, input: Data) =>
    f.store.execute("learning", {
      sessionToken: owner.sessionToken,
      operation,
      input: { workspaceId, ...input },
    });
  const student = (operation: string, studentToken: string) =>
    f.store.execute("learning", { studentToken, operation, input: {} });
  const a = await adult("profile", { alias: "Faro", level: "inicial", synthetic: true }),
    b = await adult("profile", { alias: "Luna", level: "inicial", synthetic: true });
  const waiting = await adult("entry", { profileId: a.id });
  const active = await student(
    "enter",
    (await adult("entry", { profileId: b.id })).code,
  );
  const run = (...args: string[]) =>
    spawnSync(
      process.execPath,
      ["servidor-cuentas/admin.mjs", "revoke-restored", ...args],
      {
        env: { ...process.env, LEECONTIGO_IDENTITY_DB: f.path },
        encoding: "utf8",
      },
    );
  assert.notEqual(run().status, 0);
  assert.equal(f.store.overview().assignedSeats, 2);
  assert.equal(run("--confirm").status, 0);
  await assert.rejects(
    f.store.execute("session", { sessionToken: owner.sessionToken }),
    /invalid_credentials/,
  );
  await assert.rejects(student("enter", waiting.code));
  await assert.rejects(student("student-work", active.studentToken));
  const audit = new DatabaseSync(f.path, { readOnly: true });
  try {
    for (const table of [
      "sessions",
      "codes",
      "enrollment_codes",
      "workspace_invitations",
    ])
      assert.equal(
        audit.prepare("SELECT COUNT(*) n FROM " + table).get()?.n,
        0,
      );
    assert.equal(
      audit
        .prepare(
          "SELECT COUNT(*) n FROM learning_profiles WHERE entry_hash IS NOT NULL OR entry_until IS NOT NULL OR session_hash IS NOT NULL OR session_until IS NOT NULL",
        )
        .get()?.n,
      0,
    );
  } finally {
    audit.close();
  }
  assert.equal(f.store.overview().assignedSeats, 2);
  assert.equal(f.store.ledger().length, 0);
  assert.equal(f.store.pilots().length, 1);
});

test("la cuenta detecta el modo de invitación sin enviar correos ni reservar códigos", async (t) => {
  const assisted = fixture(t);
  assert.deepEqual(
    await assisted.store.execute("enroll", { operation: "delivery-mode" }),
    { automatic: false },
  );
  const automatic = fixture(t, async () =>
    assert.fail("La consulta de estado no debe enviar correo"),
  );
  assert.deepEqual(
    await automatic.store.execute("enroll", { operation: "delivery-mode" }),
    { automatic: true },
  );
});
