import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { test, type TestContext } from "node:test";
import { identityServer } from "../servidor-cuentas/server.mjs";
import { openAccounts } from "../servidor-cuentas/store.mjs";
import { registrationPolicies } from "../servidor-cuentas/registration-policies.mjs";

const password = "Clave ficticia de prueba";
const temporaryPassword = "Temporal-ficticia-1";
type Session = { subject: string; sessionToken: string; passwordChangeRequired?: true };
type Profile = { id: string; alias: string; username?: string };

async function setup(t: TestContext) {
  const dir = mkdtempSync(join(tmpdir(), "lc-cuentas-directas-"));
  const path = join(dir, "cuentas.sqlite");
  let clock = Date.UTC(2026, 10, 2, 15);
  const store = openAccounts(path, () => clock, null);
  t.after(() => {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  });
  async function account(email: string): Promise<Session> {
    return store.execute("register", {
      email,
      password,
      adult: true,
      ...registrationPolicies,
      inviteCode: store.issue("invite", email),
    });
  }
  const call = (
    session: Session,
    operation: string,
    input: Record<string, unknown> = {},
    action = "workspace",
  ) =>
    store.execute(action, {
      sessionToken: session.sessionToken,
      operation,
      input,
    });
  const login = (email: string, secret: string): Promise<Session> =>
    store.execute("login", { email, password: secret });
  const reader = (input: Record<string, unknown>) =>
    store.execute("learning", { operation: "reader-login", input });
  const work = (studentToken: string) =>
    store.execute("learning", { operation: "student-work", studentToken, input: {} });
  const owner = await account("titular@example.test");
  const space = async (name: string, kind: "school" | "family", seats: number) => {
    const { workspaceId } = await call(owner, "create", { name, kind });
    store.grantPilot({ workspaceId, seats, days: 60, reference: "P-" + name.length + kind, operator: "PRUEBAS" });
    return workspaceId as string;
  };
  const school = await space("Colegio ficticio", "school", 25);
  const family = await space("Familia ficticia", "family", 3);
  // A created adult replaces the temporary password before working in the space.
  async function member(workspaceId: string, email: string, role: string) {
    const result = await call(owner, "create-member", { workspaceId, email, role, temporaryPassword });
    const session = await login(email, temporaryPassword);
    await call(session, "change-temporary-password", { password, adult: true, ...registrationPolicies });
    return { ...session, ...result } as Session & { created: boolean };
  }
  const raw = <T>(sql: string, ...values: string[]) => {
    const db = new DatabaseSync(path, { readOnly: true });
    try {
      return db.prepare(sql).all(...values) as T[];
    } finally {
      db.close();
    }
  };
  return {
    store, call, login, reader, work, account, member, raw, owner, school, family, path,
    tick: (ms: number) => { clock += ms; },
  };
}

test("el titular crea una cuenta docente con contraseña temporal y la persona la cambia al entrar", async (t) => {
  const f = await setup(t);
  const created = await f.call(f.owner, "create-member", {
    workspaceId: f.school,
    email: "Docente@Example.test",
    role: "teacher",
    temporaryPassword,
  });
  assert.equal(created.created, true);
  assert.match(created.subject, /^[0-9a-f-]{36}$/);
  const summary = await f.call(f.owner, "summary", { workspaceId: f.school });
  assert.deepEqual(
    summary.members.find((m: { subject: string }) => m.subject === created.subject),
    { subject: created.subject, email: "docente@example.test", role: "teacher", firstSignInPending: true },
  );

  const first = await f.login("docente@example.test", temporaryPassword);
  assert.equal(first.passwordChangeRequired, true);
  assert.deepEqual(await f.store.execute("session", { sessionToken: first.sessionToken }), {
    subject: created.subject,
    passwordChangeRequired: true,
  });
  for (const [operation, action] of [["list", "workspace"], ["account-settings", "workspace"], ["dashboard", "learning"]])
    await assert.rejects(
      f.call(first, operation, operation === "dashboard" ? { workspaceId: f.school } : {}, action),
      { status: 403, message: "password_change_required" },
    );
  await assert.rejects(
    f.store.execute("workspace", { sessionToken: first.sessionToken, operation: "reserve-provider", input: { feature: "reading-tutor" } }),
    { status: 403, message: "password_change_required" },
  );

  const change = (session: Session, input: Record<string, unknown>) =>
    f.call(session, "change-temporary-password", input);
  await assert.rejects(change(first, { password, adult: true, privacyVersion: "antigua", termsVersion: registrationPolicies.termsVersion }), {
    status: 428, message: "policy_acceptance_required",
  });
  await assert.rejects(change(first, { password, ...registrationPolicies }), { message: "invalid_input" });
  await assert.rejects(change(first, { password: "corta", adult: true, ...registrationPolicies }), { message: "invalid_input" });
  await assert.rejects(change(first, { password: temporaryPassword, adult: true, ...registrationPolicies }), {
    message: "password_reused",
  });

  const second = await f.login("docente@example.test", temporaryPassword);
  assert.deepEqual(await change(first, { password, adult: true, ...registrationPolicies }), { ok: true });
  // The other session closes. The session that changed the password continues.
  await assert.rejects(f.store.execute("session", { sessionToken: second.sessionToken }), {
    status: 401, message: "invalid_credentials",
  });
  assert.deepEqual(await f.store.execute("session", { sessionToken: first.sessionToken }), { subject: created.subject });
  const list = await f.call(first, "list");
  assert.deepEqual(
    list.workspaces.map(({ id, role }: { id: string; role: string }) => ({ id, role })),
    [{ id: f.school, role: "teacher" }],
  );
  const exported = await f.call(first, "export-account");
  assert.equal(exported.policyAcceptance.privacyVersion, registrationPolicies.privacyVersion);
  assert.equal(exported.policyAcceptance.termsVersion, registrationPolicies.termsVersion);
  await assert.rejects(change(first, { password: "Otra clave más", adult: true, ...registrationPolicies }), {
    status: 409, message: "password_change_not_required",
  });

  await assert.rejects(f.login("docente@example.test", temporaryPassword), { message: "invalid_credentials" });
  const later = await f.login("docente@example.test", password);
  assert.equal(Object.hasOwn(later, "passwordChangeRequired"), false);
  const after = await f.call(f.owner, "summary", { workspaceId: f.school });
  assert.equal(
    Object.hasOwn(after.members.find((m: { subject: string }) => m.subject === created.subject), "firstSignInPending"),
    false,
  );
});

test("si el correo ya tiene cuenta, el titular solo añade la membresía y la contraseña no cambia", async (t) => {
  const f = await setup(t);
  const existing = await f.account("familiar@example.test");
  assert.deepEqual(
    await f.call(f.owner, "create-member", {
      workspaceId: f.family,
      email: "familiar@example.test",
      role: "guardian",
      temporaryPassword,
    }),
    { created: false, subject: existing.subject },
  );
  const session = await f.login("familiar@example.test", password);
  assert.equal(Object.hasOwn(session, "passwordChangeRequired"), false);
  await assert.rejects(f.login("familiar@example.test", temporaryPassword), { message: "invalid_credentials" });
  const { workspaces } = await f.call(session, "list");
  assert.deepEqual(
    workspaces.map(({ id, role }: { id: string; role: string }) => ({ id, role })),
    [{ id: f.family, role: "guardian" }],
  );
  await assert.rejects(
    f.call(f.owner, "create-member", { workspaceId: f.family, email: "familiar@example.test", role: "guardian", temporaryPassword }),
    { status: 409, message: "already_member" },
  );
  assert.deepEqual(
    f.raw<{ action: string }>("SELECT action FROM workspace_events WHERE workspace_id=? AND action LIKE 'member_%'", f.family)
      .map(({ action }) => action),
    ["member_added"],
  );
});

test("crear cuentas respeta roles, titularidad, licencia vigente y suspensión", async (t) => {
  const f = await setup(t);
  const create = (session: Session, input: Record<string, unknown>) =>
    f.call(session, "create-member", { email: "nueva@example.test", temporaryPassword, ...input });
  await assert.rejects(create(f.owner, { workspaceId: f.school, role: "guardian" }), { status: 400, message: "invalid_input" });
  await assert.rejects(create(f.owner, { workspaceId: f.family, role: "teacher" }), { status: 400, message: "invalid_input" });
  await assert.rejects(create(f.owner, { workspaceId: f.family, role: "owner" }), { status: 400, message: "invalid_input" });
  await assert.rejects(
    create(f.owner, { workspaceId: f.family, role: "guardian", temporaryPassword: "Corta-123" }),
    { status: 400, message: "invalid_input" },
  );
  await assert.rejects(
    create(f.owner, { workspaceId: f.family, role: "guardian", email: "x@retiradas.leecontigo.invalid" }),
    { status: 400, message: "invalid_input" },
  );
  await assert.rejects(
    f.call(f.owner, "create-member", { workspaceId: f.family, email: "nueva@example.test", role: "guardian" }),
    { status: 400, message: "invalid_input" },
  );

  const teacher = await f.member(f.school, "docente@example.test", "teacher");
  await assert.rejects(create(teacher, { workspaceId: f.school, role: "teacher" }), { status: 403, message: "forbidden" });
  const stranger = await f.account("ajena@example.test");
  await assert.rejects(create(stranger, { workspaceId: f.school, role: "teacher" }), { status: 403, message: "forbidden" });

  const { workspaceId: unlicensed } = await f.call(f.owner, "create", { name: "Sin licencia", kind: "family" });
  await assert.rejects(create(f.owner, { workspaceId: unlicensed, role: "guardian" }), {
    status: 403, message: "license_inactive",
  });
  f.store.setSuspension(f.family, true, "PRUEBAS");
  await assert.rejects(create(f.owner, { workspaceId: f.family, role: "guardian" }), {
    status: 403, message: "workspace_suspended",
  });
  assert.equal(f.raw("SELECT 1 FROM accounts WHERE email='nueva@example.test'").length, 0);

  // An owner whose mailbox is still pending verification cannot add people, as with invitations.
  const direct = await f.store.execute("register", {
    email: "directa@example.test", password, adult: true, ...registrationPolicies,
    kind: "school", workspaceName: "Colegio directo", institutionType: "school",
  });
  const own = (await f.call(direct, "list")).workspaces[0].id;
  await assert.rejects(create(direct, { workspaceId: own, role: "teacher" }), { status: 403, message: "mailbox_unverified" });
});

test("los lectores entran con el usuario y la contraseña que eligió su adulto", async (t) => {
  const f = await setup(t);
  const teacher = await f.member(f.school, "docente@example.test", "teacher");
  const { id: groupId } = await f.call(f.owner, "group", {
    workspaceId: f.school, name: "3.º A", course: "Tercero", responsible: teacher.subject,
  }, "learning");
  const profile = (input: Record<string, unknown>, session: Session = teacher) =>
    f.call(session, "profile", {
      workspaceId: f.school, level: "inicial", synthetic: true, groupId, ...input,
    }, "learning");
  const sofia = await profile({ alias: "Sofía", username: " Sofia.3A ", password: "sol123" });
  assert.equal(sofia.username, "sofia.3a");
  const dashboard = await f.call(teacher, "dashboard", { workspaceId: f.school }, "learning");
  const listed = dashboard.profiles.find((p: Profile) => p.id === sofia.id);
  assert.equal(listed.username, "sofia.3a");
  assert.doesNotMatch(JSON.stringify(dashboard), /sol123|password|salt/i);

  const entry = await f.reader({ username: "SOFIA.3a", password: "sol123" });
  assert.match(entry.studentToken, /^[A-Za-z0-9_-]{43}$/);
  assert.equal((await f.work(entry.studentToken)).alias, "Sofía");
  // Wrong passwords and unknown users receive the same answer.
  for (const input of [
    { username: "sofia.3a", password: "sol124" },
    { username: "nadie.3a", password: "sol123" },
    { username: "no válido", password: "sol123" },
  ])
    await assert.rejects(f.reader(input), { status: 401, message: "invalid_credentials" });
  await assert.rejects(f.reader({ username: "sofia.3a" }), { status: 400, message: "invalid_input" });

  // Usernames are unique across workspaces, ignoring case, and a refused creation leaves no profile.
  const before = f.raw("SELECT id FROM learning_profiles").length;
  await assert.rejects(profile({ alias: "Otra", username: "SOFIA.3A", password: "nube12" }, f.owner), {
    status: 409, message: "username_taken",
  });
  await assert.rejects(
    f.call(f.owner, "profile", { workspaceId: f.family, alias: "Casa", level: "inicial", synthetic: true, username: "sofia.3a", password: "nube12" }, "learning"),
    { status: 409, message: "username_taken" },
  );
  assert.equal(f.raw("SELECT id FROM learning_profiles").length, before);
  for (const input of [
    { username: "so", password: "nube12" },
    { username: "sofía.b", password: "nube12" },
    { username: "sofia.b", password: "12345" },
    { username: "sofia.b" },
    { password: "nube12" },
  ])
    await assert.rejects(profile({ alias: "Inválida", ...input }), { status: 400, message: "invalid_input" });

  // A reset closes the open session and replaces the old password.
  assert.deepEqual(
    await f.call(teacher, "reader-credentials", { workspaceId: f.school, profileId: sofia.id, password: "luna456" }, "learning"),
    { ok: true, username: "sofia.3a" },
  );
  await assert.rejects(f.work(entry.studentToken), { status: 401, message: "invalid_credentials" });
  await assert.rejects(f.reader({ username: "sofia.3a", password: "sol123" }), { message: "invalid_credentials" });
  await f.reader({ username: "sofia.3a", password: "luna456" });
  await f.call(f.owner, "reader-credentials", {
    workspaceId: f.school, profileId: sofia.id, username: "sofia.b", password: "luna789",
  }, "learning");
  await assert.rejects(f.reader({ username: "sofia.3a", password: "luna789" }), { message: "invalid_credentials" });
  await f.reader({ username: "sofia.b", password: "luna789" });

  // A reader without credentials needs a username for the first password.
  const leo = await profile({ alias: "Leo" });
  assert.equal(Object.hasOwn(leo, "username"), false);
  await assert.rejects(
    f.call(teacher, "reader-credentials", { workspaceId: f.school, profileId: leo.id, password: "leo123" }, "learning"),
    { status: 400, message: "username_required" },
  );
  await assert.rejects(
    f.call(teacher, "reader-credentials", { workspaceId: f.school, profileId: leo.id, username: "sofia.b", password: "leo123" }, "learning"),
    { status: 409, message: "username_taken" },
  );
  const stranger = await f.account("ajena@example.test");
  await assert.rejects(
    f.call(stranger, "reader-credentials", { workspaceId: f.school, profileId: leo.id, username: "leo.3a", password: "leo123" }, "learning"),
    { status: 403, message: "forbidden" },
  );
  const otherTeacher = await f.member(f.school, "otra.docente@example.test", "teacher");
  await assert.rejects(
    f.call(otherTeacher, "reader-credentials", { workspaceId: f.school, profileId: leo.id, username: "leo.3a", password: "leo123" }, "learning"),
    { status: 404, message: "not_found" },
  );

  // Archived readers cannot enter, and a paused licence answers only to the right password.
  await f.call(f.owner, "archive", { workspaceId: f.school, profileId: sofia.id }, "learning");
  await assert.rejects(f.reader({ username: "sofia.b", password: "luna789" }), { status: 401, message: "invalid_credentials" });
  await assert.rejects(
    f.call(f.owner, "reader-credentials", { workspaceId: f.school, profileId: sofia.id, password: "luna000" }, "learning"),
    { status: 409, message: "archived" },
  );
  await f.call(f.owner, "restore", { workspaceId: f.school, profileId: sofia.id }, "learning");
  await f.reader({ username: "sofia.b", password: "luna789" });
  const pilot = f.raw<{ reference: string }>("SELECT reference FROM workspace_pilots WHERE workspace_id=?", f.school)[0];
  f.store.revokePilot({ workspaceId: f.school, reference: pilot.reference, operator: "PRUEBAS" });
  await assert.rejects(f.reader({ username: "sofia.b", password: "luna789" }), { status: 403, message: "license_inactive" });
  await assert.rejects(f.reader({ username: "sofia.b", password: "otra00" }), { status: 401, message: "invalid_credentials" });
});

test("la entrada de lectores limita los intentos por usuario y por dispositivo", async (t) => {
  const f = await setup(t);
  await f.call(f.owner, "profile", {
    workspaceId: f.family, alias: "Nico", level: "inicial", synthetic: true, username: "nico", password: "nico12",
  }, "learning");
  for (let attempt = 0; attempt < 8; attempt++)
    await assert.rejects(f.reader({ username: "nico", password: "fallo" + attempt }), { status: 401 });
  await assert.rejects(f.reader({ username: "nico", password: "nico12" }), { status: 429, message: "rate_limited" });
  f.tick(15 * 60_000 + 1);
  await f.reader({ username: "nico", password: "nico12" });

  const client = "c".repeat(43);
  for (let attempt = 0; attempt < 30; attempt++)
    await assert.rejects(f.reader({ username: "otro" + attempt, password: "fallo1", client }), { status: 401 });
  await assert.rejects(f.reader({ username: "nico", password: "nico12", client }), { status: 429, message: "rate_limited" });
  // Another device can still enter.
  await f.reader({ username: "nico", password: "nico12", client: "d".repeat(43) });
  await assert.rejects(f.reader({ username: "nico", password: "nico12", client: "corto" }), { status: 400, message: "invalid_input" });
});

test("las credenciales del lector se borran con el perfil, con la cuenta titular o al retirar a quien las eligió", async (t) => {
  const f = await setup(t);
  const credentials = () => f.raw<{ username: string }>("SELECT username FROM reader_credentials ORDER BY username").map(({ username }) => username);
  const create = (session: Session, workspaceId: string, alias: string, username: string, extra: Record<string, unknown> = {}) =>
    f.call(session, "profile", {
      workspaceId, alias, level: "inicial", synthetic: true, username, password: "clave1", ...extra,
    }, "learning");
  const mar = await create(f.owner, f.family, "Mar", "mar");
  await f.call(f.owner, "archive", { workspaceId: f.family, profileId: mar.id }, "learning");
  await f.call(f.owner, "delete-profile", { workspaceId: f.family, profileId: mar.id, confirm: true }, "learning");
  assert.deepEqual(credentials(), []);
  // The username is free again.
  await create(f.owner, f.family, "Mar", "mar");

  const guardian = await f.member(f.family, "familiar@example.test", "guardian");
  await create(guardian, f.family, "Río", "rio");
  assert.deepEqual(credentials(), ["mar", "rio"]);
  await f.call(f.owner, "remove-member", { workspaceId: f.family, subject: guardian.subject });
  assert.deepEqual(credentials(), ["mar"]);

  const teacher = await f.member(f.school, "docente@example.test", "teacher");
  const { id: groupId } = await f.call(f.owner, "group", {
    workspaceId: f.school, name: "Grupo", course: "Primero", responsible: teacher.subject,
  }, "learning");
  await create(teacher, f.school, "Sol", "sol", { groupId });
  assert.deepEqual(credentials(), ["mar", "sol"]);
  f.store.erase("titular@example.test");
  assert.deepEqual(credentials(), []);
  await assert.rejects(f.reader({ username: "sol", password: "clave1" }), { status: 401, message: "invalid_credentials" });
});

test("la API privada recibe la entrada del lector sin credencial previa y responde con un único error", async (t) => {
  const f = await setup(t);
  await f.call(f.owner, "profile", {
    workspaceId: f.family, alias: "Ola", level: "inicial", synthetic: true, username: "ola", password: "ola123",
  }, "learning");
  const secret = randomBytes(32).toString("hex");
  const server = identityServer(f.store, secret);
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => {
    server.close();
    server.closeAllConnections();
  });
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const post = (body: object) =>
    fetch("http://127.0.0.1:" + address.port + "/v1/learning", {
      method: "POST",
      headers: { Authorization: "Bearer " + secret, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  const ok = await post({ operation: "reader-login", input: { username: "OLA", password: "ola123" } });
  assert.equal(ok.status, 200);
  assert.match((await ok.json()).studentToken, /^[A-Za-z0-9_-]{43}$/);
  for (const input of [{ username: "ola", password: "ola124" }, { username: "nadie", password: "ola123" }]) {
    const refused = await post({ operation: "reader-login", input });
    assert.equal(refused.status, 401);
    assert.deepEqual(await refused.json(), { error: "invalid_credentials" });
  }
  const extra = await post({ operation: "reader-login", studentToken: "x", input: { username: "ola", password: "ola123" } });
  assert.equal(extra.status, 400);
});
