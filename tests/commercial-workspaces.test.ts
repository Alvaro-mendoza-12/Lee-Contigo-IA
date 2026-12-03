import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { spawnSync } from "node:child_process";
import { openAccounts } from "../servidor-cuentas/store.mjs";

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

test("un pago conciliado exacto activa el ciclo, los reintentos no duplican cobros ni licencias", async (t) => {
  const f = fixture(t),
    a = await f.account("a@example.test");
  const rpc = (operation: string, input: Data) =>
    f.request(a.sessionToken, operation, input);
  const { workspaceId } = await rpc("create", {
    kind: "family",
    name: "Familia",
  });
  assert.deepEqual(await rpc("create", { kind: "family", name: "Familia" }), {
    workspaceId,
  });
  const draft = { workspaceId, planId: "family-month", quantity: 1 };
  const first = await rpc("order", draft);
  assert.deepEqual(await rpc("order", draft), first);
  assert.equal((await rpc("summary", { workspaceId })).license.active, false);
  const payment = {
    ...first,
    reference: "bank-fixture-1",
    amountMinor: 1990,
    currency: "PEN",
    operator: "pruebas",
    receiptRef: "boleta-test",
  };
  assert.throws(
    () => f.store.settle({ ...payment, amountMinor: 1991 }),
    /payment_mismatch/,
  );
  const term = f.store.settle(payment);
  assert.equal(term.endsAt, Date.UTC(2027, 1, 28, 12));
  assert.deepEqual(f.store.settle(payment), term);
  assert.throws(
    () => f.store.settle({ ...payment, reference: "otra" }),
    /payment_conflict/,
  );
  assert.equal((await rpc("summary", { workspaceId })).license.capacity, 3);
  const renewal = await rpc("order", draft);
  assert.throws(
    () => f.store.settle({ ...payment, ...renewal }),
    /duplicate_payment/,
  );
  const renewalTerm = f.store.settle({
    ...payment,
    ...renewal,
    reference: "bank-fixture-2",
    receiptRef: null,
  });
  const receipt = {
    ...renewal,
    receiptRef: "recibo-externo-2",
    operator: "pruebas",
  };
  assert.deepEqual(f.store.updatePaymentRecord("receipt", receipt), {
    ok: true,
  });
  assert.deepEqual(f.store.updatePaymentRecord("receipt", receipt), {
    ok: true,
  });
  assert.throws(
    () =>
      f.store.updatePaymentRecord("receipt", {
        ...receipt,
        receiptRef: "otro",
      }),
    /receipt_conflict/,
  );
  assert.throws(
    () => f.store.updatePaymentRecord("decline", receipt),
    /order_closed/,
  );
  assert.equal(renewalTerm.startsAt, term.endsAt);
  assert.equal(renewalTerm.endsAt, Date.UTC(2027, 2, 31, 12));
  assert.equal(f.store.ledger().length, 2);
  assert.equal(f.store.overview().reconciledGross[0].amountMinor, 3980);
  assert.equal(f.store.overview().activeLicenses, 1);
  assert.deepEqual(
    await rpc("list", {}).then((x) =>
      x.workspaces.map((w: { id: string }) => w.id),
    ),
    [workspaceId],
  );
  f.setTime(renewalTerm.endsAt);
  assert.equal(f.store.overview().activeLicenses, 0);
  const signIn = await f.store.execute("login", {
    email: "a@example.test",
    password,
  });
  const expired = await f.request(signIn.sessionToken, "summary", {
    workspaceId,
  });
  assert.equal(expired.license.active, false);
  assert.equal(expired.license.endsAt, renewalTerm.endsAt);
});

test("ampliación escolar prorrateada sin adelantar vencimiento, suspensión y reactivación", async (t) => {
  const f = fixture(t),
    a = await f.account("doc@example.test");
  async function createOrder(token: string, quantity: number) {
    return f.request(token, "order", {
      workspaceId,
      planId: "school-month",
      quantity,
    });
  }
  const { workspaceId } = await f.request(a.sessionToken, "create", {
    name: "Escuela",
    kind: "school",
  });
  const first = await createOrder(a.sessionToken, 1);
  const term = f.store.settle({
    ...first,
    currency: "PEN",
    amountMinor: 12000,
    reference: "primero",
    operator: "ops",
  });
  f.setTime((term.startsAt + term.endsAt) / 2);
  const { sessionToken } = await f.store.execute("login", {
    email: "doc@example.test",
    password,
  });
  const addition = await createOrder(sessionToken, 2);
  const quote = (await f.request(sessionToken, "summary", { workspaceId }))
    .orders[0];
  assert.equal(quote.type, "expansion");
  assert.equal(quote.amountMinor, 6000);
  const expanded = f.store.settle({
    ...addition,
    currency: "PEN",
    amountMinor: 6000,
    reference: "segundo",
    operator: "ops",
  });
  assert.equal(expanded.endsAt, term.endsAt);
  assert.equal(
    (await f.request(sessionToken, "summary", { workspaceId })).license
      .capacity,
    50,
  );
  f.store.setSuspension(workspaceId, true, "OPS");
  assert.equal(f.store.overview().licensedSeats, 0);
  await assert.rejects(createOrder(sessionToken, 2), /workspace_suspended/);
  f.store.setSuspension(workspaceId, false, "OPS");
  assert.equal(f.store.overview().licensedSeats, 50);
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
  await assert.rejects(
    f.request(teacher.sessionToken, "order", {
      workspaceId,
      planId: "school-month",
      quantity: 1,
    }),
    /forbidden/,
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
  const cancelled = await f.request(owner.sessionToken, "order", {
    workspaceId,
    planId: "school-month",
    quantity: 1,
  });
  await f.request(owner.sessionToken, "cancel-order", {
    workspaceId,
    ...cancelled,
  });
  assert.throws(
    () =>
      f.store.settle({
        ...cancelled,
        currency: "PEN",
        amountMinor: 12000,
        reference: "x",
        operator: "ops",
      }),
    /order_closed/,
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
    inviteCode: old.issue("invite", email),
  });
  old.close();
  const raw = new DatabaseSync(path);
  raw.exec("PRAGMA foreign_keys=OFF");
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
    edu("profile", { alias, level: "inicial" });
  await assert.rejects(profile("Luna"), /license_inactive/);
  const draft = await f.request(owner.sessionToken, "order", {
    workspaceId,
    planId: "family-month",
    quantity: 1,
  });
  f.store.settle({
    ...draft,
    reference: "ejemplo-realidad-sintetica",
    operator: "pruebas",
    amountMinor: 1990,
    currency: "PEN",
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

test("un pedido vencido, suspendido o cancelado no activa la licencia", async (t) => {
  const f = fixture(t),
    owner = await f.account("titular@example.test");
  const { workspaceId } = await f.request(owner.sessionToken, "create", {
    name: "Comunidad",
    kind: "school",
  });
  const draft = await f.request(owner.sessionToken, "order", {
    workspaceId,
    planId: "school-month",
    quantity: 1,
  });
  const transfer = {
    ...draft,
    reference: "registro-de-prueba",
    operator: "pruebas",
    amountMinor: 12000,
    currency: "PEN",
  };
  f.store.setSuspension(workspaceId, true, "ops");
  assert.throws(() => f.store.settle(transfer), /workspace_suspended/);
  f.store.setSuspension(workspaceId, false, "ops");
  f.setTime(f.now() + 8 * 86400000);
  assert.throws(() => f.store.settle(transfer), /order_closed/);
  assert.equal(f.store.pendingOrders().length, 0);
  assert.equal(f.store.ledger().length, 0);
});

test("la revocación de restauración exige confirmación y retira todos los accesos de adultos y alumnos en v2", async (t) => {
  const f = fixture(t, async () => {}),
    owner = await f.account("propietaria@example.test");
  const { workspaceId } = await f.request(owner.sessionToken, "create", {
    name: "Lecturas",
    kind: "family",
  });
  const draft = await f.request(owner.sessionToken, "order", {
    workspaceId,
    planId: "family-month",
    quantity: 1,
  });
  f.store.settle({
    ...draft,
    reference: "banco-fixture",
    operator: "pruebas",
    amountMinor: 1990,
    currency: "PEN",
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
  const a = await adult("profile", { alias: "Faro", level: "inicial" }),
    b = await adult("profile", { alias: "Luna", level: "inicial" });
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
  assert.equal(f.store.ledger().length, 1);
});
