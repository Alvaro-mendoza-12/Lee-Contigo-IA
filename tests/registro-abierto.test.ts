import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { accountMailer } from "../servidor-cuentas/mail.mjs";
import { openAccounts } from "../servidor-cuentas/store.mjs";
import { registrationPolicies } from "../servidor-cuentas/registration-policies.mjs";

const password = "Una contraseña de pruebas locales";
async function fixture(
  t: import("node:test").TestContext,
  deliver: Parameters<typeof openAccounts>[2] = null,
  sendProofOnSignup = false,
) {
  const dir = await mkdtemp(path.join(tmpdir(), "lectura-alta-")),
    file = path.join(dir, "qa.sqlite");
  let clock = Date.UTC(2026, 10, 1);
  const service = openAccounts(file, () => clock, deliver, { sendProofOnSignup });
  t.after(async () => {
    service.close();
    await rm(dir, { recursive: true, force: true });
  });
  const direct = (email: string, kind = "family", extra = {}) =>
    service.execute("register", {
      email,
      password,
      adult: true,
      ...registrationPolicies,
      kind,
      workspaceName: kind === "family" ? "Mis lecturas" : "Academia ficticia",
      ...(kind === "school" ? { institutionType: "academy" } : {}),
      ...extra,
    });
  const invited = (email: string) =>
    service.execute("register", {
      email,
      password,
      adult: true,
      ...registrationPolicies,
      inviteCode: service.issue("invite", email),
    });
  const query = (sessionToken: string, operation: string, input = {}) =>
    service.execute("workspace", { sessionToken, operation, input });
  return {
    file,
    service,
    direct,
    invited,
    query,
    advance: (ms: number) => (clock += ms),
  };
}

test("el transporte transaccional exige solicitar el autoservicio y configurar el origen HTTPS", () => {
  const transport = {
    LEECONTIGO_SENDMAIL_PATH: process.execPath,
    LEECONTIGO_MAIL_FROM: "cuentas@example.invalid",
  };
  assert.equal(accountMailer(transport)?.accountNotice, undefined);
  assert.equal(
    accountMailer({ ...transport, LEECONTIGO_SELF_SERVICE_MAIL: "1" })
      ?.accountNotice,
    undefined,
  );
  assert.equal(
    typeof accountMailer({
      ...transport,
      LEECONTIGO_SELF_SERVICE_MAIL: "1",
      LEECONTIGO_APP_ORIGIN: "https://lectura.example.invalid",
    })?.accountNotice,
    "function",
  );
  assert.equal(accountMailer({ LEECONTIGO_SELF_SERVICE_MAIL: "1" }), null);
  assert.equal(
    accountMailer({
      ...transport,
      LEECONTIGO_SENDMAIL_PATH: path.dirname(process.execPath),
      LEECONTIGO_SELF_SERVICE_MAIL: "1",
      LEECONTIGO_APP_ORIGIN: "https://lectura.example.invalid",
    }),
    null,
  );
});

test("la entrega automática verifica el buzón del adulto y mantiene privada la elegibilidad de recuperación", async (t) => {
  const messages: { to: string; purpose: string; code: string }[] = [];
  const deliver = Object.assign(async () => {}, {
    async accountNotice(to: string, purpose: string, code: string) {
      messages.push({ to, purpose, code });
    },
  });
  const { service, direct, invited, query } = await fixture(t, deliver);
  const email = "confirmada@example.invalid";
  const family = await direct(email);
  const pending = "pendiente@example.invalid";
  await direct(pending);
  const legacyEmail = "invitada@example.invalid";
  await invited(legacyEmail);
  const request = (email: string) =>
    service.execute("enroll", { operation: "request-recovery", email });
  const tick = () => new Promise<void>((resolve) => setImmediate(resolve));

  for (const address of [legacyEmail, "ausente@example.invalid"]) {
    assert.deepEqual(await request(address), { accepted: true });
  }
  await tick();
  assert.equal(messages.length, 0);
  assert.deepEqual(
    await service.execute("enroll", { operation: "account-notice-mode" }),
    { automatic: true },
  );
  await assert.rejects(query("x".repeat(43), "send-mailbox-proof"), {
    status: 401,
  });
  await assert.rejects(
    query(family.sessionToken, "send-mailbox-proof", { email: pending }),
    { status: 400 },
  );
  assert.deepEqual(await query(family.sessionToken, "send-mailbox-proof"), {
    accepted: true,
  });
  assert.deepEqual(await query(family.sessionToken, "send-mailbox-proof"), {
    accepted: true,
  });
  assert.deepEqual(
    messages.map(({ to, purpose }) => [to, purpose]),
    [[email, "verify"]],
  );
  assert.match(messages[0].code, /^[0-9]{10}$/);
  await query(family.sessionToken, "confirm-mailbox", {
    code: messages[0].code,
  });
  assert.equal(
    (await query(family.sessionToken, "account-settings")).mailboxVerified,
    1,
  );

  assert.deepEqual(await request(email), { accepted: true });
  assert.equal(messages.length, 1);
  await tick();
  assert.equal(messages[1].purpose, "recover");
  assert.equal(messages[1].to, email);
  assert.match(messages[1].code, /^[0-9]{10}$/);
  for (let count = 0; count < 3; count++)
    assert.deepEqual(await request(email), { accepted: true });
  await tick();
  assert.equal(messages.length, 2);
  const recovery = {
    email,
    password: "luna2026",
    recoveryCode: `${messages[1].code.slice(0, 5)}-${messages[1].code.slice(5)}`,
  };
  await service.execute("recover", recovery);
  await assert.rejects(service.execute("recover", recovery), { status: 400 });
  await assert.rejects(query(family.sessionToken, "account-settings"), {
    status: 401,
  });
  assert.ok(
    (await service.execute("login", { email, password: "luna2026" }))
      .sessionToken,
  );
});

test("el alta con correo configurado pide confirmación al crear la cuenta y conserva el espacio", async (t) => {
  const messages: { to: string; purpose: string; code: string }[] = [];
  const deliver = Object.assign(async () => {}, {
    async accountNotice(to: string, purpose: string, code: string) {
      messages.push({ to, purpose, code });
    },
  });
  const { service, direct, query } = await fixture(t, deliver, true);
  const email = "alta-con-correo@example.invalid";
  const user = await direct(email);
  assert.equal(user.verificationStarted, true);
  await new Promise<void>((done) => setImmediate(done));
  assert.equal(messages.length, 1);
  assert.equal(messages[0].to, email);
  assert.equal(messages[0].purpose, "verify");
  assert.equal((await query(user.sessionToken, "account-settings")).mailboxVerified, 0);
  await assert.rejects(direct(email), { status: 409 });
  await query(user.sessionToken, "confirm-mailbox", { code: messages[0].code });
  assert.equal((await query(user.sessionToken, "account-settings")).mailboxVerified, 1);
  assert.equal((await query(user.sessionToken, "destinations")).workspaces.length, 1);
  assert.equal((await service.execute("login", { email, password })).subject, user.subject);
});

test("una cuenta pendiente sin datos privados valida su correo y conserva el espacio con solo el código", async (t) => {
  const messages: { to: string; purpose: string; code: string }[] = [];
  const deliver = Object.assign(async () => {}, {
    async accountNotice(to: string, purpose: string, code: string) {
      messages.push({ to, purpose, code });
    },
  });
  const { service, direct, query } = await fixture(t, deliver);
  const email = "cuenta-pendiente@example.invalid";
  const user = await direct(email);
  const original = (await query(user.sessionToken, "destinations")).workspaces[0];
  const ask = (address: string) => service.execute("enroll", { operation: "request-recovery", email: address });
  assert.deepEqual(await ask("otra@example.invalid"), await ask(email));
  await new Promise<void>((done) => setImmediate(done));
  assert.equal(messages.length, 1);
  assert.equal(messages[0].purpose, "recover");
  assert.equal(messages[0].to, email);
  const recoveryCode = messages[0].code;
  const newPassword = "Mi nueva clave de ensayo";
  const common = { email, password: newPassword, recoveryCode };
  assert.equal((await query(user.sessionToken, "account-settings")).mailboxVerified, 0);
  await service.execute("recover", common);
  await assert.rejects(query(user.sessionToken, "account-settings"), { status: 401 });
  await assert.rejects(service.execute("recover", common), { status: 400 });
  await assert.rejects(service.execute("login", { email, password }), { status: 401 });
  const login = await service.execute("login", { email, password: newPassword });
  assert.equal(login.subject, user.subject);
  assert.deepEqual((await query(login.sessionToken, "destinations")).workspaces[0], original);
  assert.equal((await query(login.sessionToken, "account-settings")).mailboxVerified, 1);
});

test("un perfil guardado después de emitir el código exige comprobar la titularidad", async (t) => {
  let received = "";
  const deliver = Object.assign(async () => {}, {
    async accountNotice(_to: string, purpose: string, code: string) {
      if (purpose === "recover") received = code;
    },
  });
  const { service, direct, query } = await fixture(t, deliver);
  const email = "espacio-pendiente@example.invalid";
  const user = await direct(email);
  const [space] = (await query(user.sessionToken, "destinations")).workspaces;
  const { key } = await query(user.sessionToken, "issue-recovery-key");
  await service.execute("enroll", { operation: "request-recovery", email });
  await new Promise<void>((resolve) => setImmediate(resolve));
  assert.match(received, /^[0-9]{10}$/);

  await service.execute("learning", {
    sessionToken: user.sessionToken,
    operation: "profile",
    input: {
      workspaceId: space.id,
      alias: "Perfil ficticio",
      level: "inicial",
      synthetic: true,
    },
  });
  const nextPassword = "Clave nueva del espacio protegido";
  const recover = (recoveryCode: string) =>
    service.execute("recover", { email, password: nextPassword, recoveryCode });
  await assert.rejects(recover(received), {
    status: 409,
    message: "recovery_assistance_required",
  });
  assert.equal((await query(user.sessionToken, "account-settings")).mailboxVerified, 0);
  assert.equal((await service.execute("login", { email, password })).subject, user.subject);
  await recover(service.recoverWithKey({ email, key }));
  const login = await service.execute("login", { email, password: nextPassword });
  assert.equal(login.subject, user.subject);
});

test("el código breve caduca, queda limitado a su cuenta y la bienvenida se reclama una vez", async (t) => {
  const proofs = new Map<string, string>();
  const welcomes: string[] = [];
  const deliver = Object.assign(async () => {}, {
    async accountNotice(to: string, purpose: string, code: string) {
      if (purpose === "verify") proofs.set(to, code);
    },
    async welcome(to: string) {
      welcomes.push(to);
    },
  });
  const { service, query, direct, advance, file } = await fixture(t, deliver);
  const email = "buzon@example.invalid";
  const owner = await direct(email);
  const otherEmail = "otro@example.invalid";
  const other = await direct(otherEmail);
  await query(owner.sessionToken, "send-mailbox-proof");
  const expired = proofs.get(email)!;
  const proof = (sessionToken: string, code: string) => query(sessionToken, "confirm-mailbox", { code });
  await assert.rejects(proof(other.sessionToken, expired), { status: 400 });
  assert.deepEqual(welcomes, []);

  advance(15 * 60_000);
  await assert.rejects(proof(owner.sessionToken, expired), { status: 400 });
  await query(owner.sessionToken, "send-mailbox-proof");
  const fresh = proofs.get(email)!;
  const spaced = fresh.slice(0, 5) + " " + fresh.slice(5);
  const race = await Promise.allSettled([proof(owner.sessionToken, spaced), proof(owner.sessionToken, fresh)]);
  assert.deepEqual(race.map((result) => result.status).sort(), ["fulfilled", "rejected"]);
  await new Promise<void>((done) => setImmediate(done));
  assert.deepEqual(welcomes, [email]);

  await query(other.sessionToken, "send-mailbox-proof");
  const otherCode = proofs.get(otherEmail)!;
  const wrong = otherCode === "0000000000" ? "9999999999" : "0000000000";
  for (let attempt = 0; attempt < 8; attempt++)
    await assert.rejects(proof(other.sessionToken, wrong), { status: 400 });
  await assert.rejects(proof(other.sessionToken, otherCode), { status: 429, retryAfter: 900 });

  const corrected = "corregido@example.invalid";
  service.correctEmail(email, corrected);
  const login = await service.execute("login", { email: corrected, password });
  const manual = service.issueMailboxProof(corrected);
  assert.ok(manual);
  assert.match(manual, /^[A-Za-z0-9_-]{43}$/);
  await proof(login.sessionToken, manual);
  await new Promise<void>((done) => setImmediate(done));
  assert.deepEqual(welcomes, [email]);
  const db = new DatabaseSync(file, { readOnly: true });
  try {
    assert.equal(db.prepare("SELECT subject FROM account_welcomes").get()?.subject, owner.subject);
    service.erase(corrected);
    assert.equal(db.prepare("SELECT 1 FROM account_welcomes LIMIT 1").get(), undefined);
  } finally {
    db.close();
  }
});

test("un alta canjeada desde el buzón reclama la bienvenida aunque su transporte falle", async (t) => {
  const enrollment = new Map<string, string>();
  const welcomeAttempts: string[] = [];
  const deliver = Object.assign(async (to: string, code: string | null) => {
    if (code) enrollment.set(to, code);
  }, {
    async welcome(to: string) {
      welcomeAttempts.push(to);
      throw new Error("Fallo de correo simulado");
    },
  });
  const { service, query, invited } = await fixture(t, deliver);
  const owner = await invited("titular@example.invalid");
  const { workspaceId } = await query(owner.sessionToken, "create", { name: "Familia invitada", kind: "family" });
  service.grantPilot({ workspaceId, seats: 3, days: 5, reference: "TEST-WELCOME", operator: "QA" });
  const email = "acompanante-invitada@example.invalid";
  await query(owner.sessionToken, "invite", { workspaceId, email, role: "guardian" });
  const inviteCode = enrollment.get(email);
  assert.ok(inviteCode);
  assert.match(inviteCode, /^[A-Za-z0-9_-]{43}$/);
  assert.deepEqual(welcomeAttempts, []);

  const signup = { email, password, adult: true, ...registrationPolicies, inviteCode };
  const user = await service.execute("register", signup);
  await assert.rejects(service.execute("register", signup), { status: 400 });
  await new Promise<void>((done) => setImmediate(done));
  assert.deepEqual(welcomeAttempts, [email]);
  assert.equal((await service.execute("login", { email, password })).subject, user.subject);
});

test("la recuperación breve exige el correo vinculado y aplica ocho intentos por ventana", async (t) => {
  let code: string | undefined;
  const deliver = Object.assign(async () => {}, {
    async accountNotice(_to: string, purpose: string, value: string) {
      if (purpose === "recover") code = value;
    },
  });
  const { service, direct, query, advance } = await fixture(t, deliver);
  const email = "recuperacion@example.invalid";
  const user = await direct(email);
  await query(user.sessionToken, "confirm-mailbox", { code: service.issueMailboxProof(email) });
  await service.execute("enroll", { operation: "request-recovery", email });
  await new Promise<void>((done) => setImmediate(done));
  assert.ok(code);
  assert.match(code, /^[0-9]{10}$/);
  const reset = (recoveryCode: string, address = email) =>
    service.execute("recover", { email: address, password, recoveryCode });
  await assert.rejects(reset(code, "otro@example.invalid"), { status: 400 });
  const wrong = code === "0000000000" ? "9999999999" : "0000000000";
  for (let attempt = 0; attempt < 8; attempt++)
    await assert.rejects(reset(wrong), { status: 400 });
  await assert.rejects(reset(code), { status: 429, retryAfter: 900 });
  advance(15 * 60_000);
  await assert.rejects(reset(code), { status: 400 });
});

test("un envío fallido revoca su código y un reintento conserva el código asistido vigente", async (t) => {
  const messages: string[] = [];
  const failDelivery = Object.assign(async () => {}, {
    async accountNotice(_to: string, _purpose: string, code: string) {
      messages.push(code);
      throw new Error("Transporte de pruebas sin entrega");
    },
  });
  const { service, direct, query } = await fixture(t, failDelivery);
  const email = "asistida@example.invalid",
    user = await direct(email);
  await assert.rejects(query(user.sessionToken, "send-mailbox-proof"), {
    status: 503,
  });
  await assert.rejects(
    query(user.sessionToken, "confirm-mailbox", { code: messages[0] }),
    { status: 400 },
  );
  await query(user.sessionToken, "confirm-mailbox", {
    code: service.issueMailboxProof(email),
  });
  const request = () =>
    service.execute("enroll", { operation: "request-recovery", email });
  assert.deepEqual(await request(), { accepted: true });
  await new Promise<void>((resolve) => setImmediate(resolve));
  assert.equal(messages.length, 2);
  await assert.rejects(
    service.execute("recover", { email, password, recoveryCode: messages[1] }),
    { status: 400 },
  );
  const assisted = service.issue("recover", email);
  assert.deepEqual(await request(), { accepted: true });
  await new Promise<void>((resolve) => setImmediate(resolve));
  assert.equal(messages.length, 2);
  await service.execute("recover", { email, password, recoveryCode: assisted });
});

test("alta abierta transaccional, espacio aislado, plan inicial y verificación sin SMTP", async (t) => {
  const { service, direct, query, advance } = await fixture(t);
  const family = await direct("familia@example.invalid"),
    school = await direct("academia@example.invalid", "school");
  for (const [actor, kind] of [
    [family, "family"],
    [school, "school"],
  ] as const) {
    const { operator, workspaces } = await query(
      actor.sessionToken,
      "destinations",
    );
    assert.equal(operator, false);
    assert.equal(workspaces.length, 1);
    assert.equal(workspaces[0].role, "owner");
    assert.equal(workspaces[0].kind, kind);
    assert.equal(workspaces[0].status, "active");
    const settings = await query(actor.sessionToken, "account-settings");
    assert.equal(settings.mailboxVerified, 0);
    assert.equal(
      settings.institutionType,
      kind === "school" ? "academy" : null,
    );
  }
  await assert.rejects(direct("academia@example.invalid", "school"), {
    status: 409,
  });
  await assert.rejects(
    direct("menor@example.invalid", "family", { adult: false }),
    { status: 400 },
  );
  await assert.rejects(
    direct("rol@example.invalid", "family", { role: "teacher" }),
    { status: 400 },
  );
  await assert.rejects(
    direct("sin-nombre@example.invalid", "family", { workspaceName: " " }),
    { status: 400 },
  );
  const id = (await query(school.sessionToken, "destinations")).workspaces[0]
    .id;
  await assert.rejects(
    query(family.sessionToken, "summary", { workspaceId: id }),
    { status: 403 },
  );
  const proof = service.issueMailboxProof("academia@example.invalid");
  await assert.rejects(
    query(family.sessionToken, "confirm-mailbox", { code: proof }),
    { status: 400 },
  );
  advance(15 * 60000);
  await assert.rejects(
    query(school.sessionToken, "confirm-mailbox", { code: proof }),
    { status: 400 },
  );
  const valid = service.issueMailboxProof("academia@example.invalid");
  await query(school.sessionToken, "confirm-mailbox", { code: valid });
  await assert.rejects(
    query(school.sessionToken, "confirm-mailbox", { code: valid }),
    { status: 400 },
  );
  assert.equal(
    (await query(school.sessionToken, "account-settings")).mailboxVerified,
    1,
  );
  assert.match(
    service.issue("recover", "academia@example.invalid"),
    /^[\w-]{43}$/,
  );
});

test("un buzón ocupado antes del alta conserva su invitación entrante y recibe una cuenta limpia tras verificación asistida", async (t) => {
  const { direct, invited, query, service, file } = await fixture(t);
  const teacherEmail = "destinatario@example.invalid";
  const admin = await invited("colegio@example.invalid");
  const { workspaceId } = await query(admin.sessionToken, "create", {
    name: "Colegio",
    kind: "school",
  });
  service.grantPilot({
    workspaceId,
    days: 7,
    seats: 25,
    reference: "QA-ALTA",
    operator: "QA",
  });
  const invitation = await query(admin.sessionToken, "invite", {
    workspaceId,
    role: "teacher",
    email: teacherEmail,
  });
  const previous = await direct(teacherEmail);
  const original = (await query(previous.sessionToken, "destinations"))
    .workspaces[0];
  await assert.rejects(
    query(previous.sessionToken, "accept", { code: invitation.code }),
    { status: 403 },
  );
  await assert.rejects(
    query(previous.sessionToken, "confirm-mailbox", { code: invitation.code }),
    { status: 400 },
  );
  await assert.rejects(
    service.execute("register", {
      email: teacherEmail,
      password,
      adult: true,
      ...registrationPolicies,
      inviteCode: invitation.code,
    }),
    { status: 400 },
  );
  assert.throws(() => service.issue("recover", teacherEmail), { status: 403 });
  assert.throws(() => service.setOperator(teacherEmail, true, "QA"), {
    status: 403,
  });
  const unused = service.issueMailboxProof(teacherEmail);
  service.reclaimUnverified({ email: teacherEmail, operator: "SOPORTE-QA" });
  await assert.rejects(query(previous.sessionToken, "account-settings"), {
    status: 401,
  });
  const actual = await direct(teacherEmail),
    again = (await query(actual.sessionToken, "destinations")).workspaces[0];
  assert.notEqual(actual.subject, previous.subject);
  assert.notEqual(again.id, original.id);
  await assert.rejects(
    query(actual.sessionToken, "confirm-mailbox", { code: unused }),
    { status: 400 },
  );
  await assert.rejects(
    query(actual.sessionToken, "summary", { workspaceId: original.id }),
    { status: 403 },
  );
  const confirmed = service.issueMailboxProof(teacherEmail);
  await query(actual.sessionToken, "confirm-mailbox", { code: confirmed });
  await query(actual.sessionToken, "accept", { code: invitation.code });
  assert.equal(
    (await query(actual.sessionToken, "summary", { workspaceId })).workspace
      .role,
    "teacher",
  );
  assert.throws(
    () =>
      service.reclaimUnverified({
        email: teacherEmail,
        operator: "SOPORTE-QA",
      }),
    { status: 409 },
  );
  const db = new DatabaseSync(file, { readOnly: true });
  try {
    assert.equal(
      db.prepare("SELECT suspended FROM workspaces WHERE id=?").get(original.id)
        ?.suspended,
      1,
    );
    assert.equal(
      db
        .prepare("SELECT COUNT(*) n FROM accounts WHERE id=?")
        .get(previous.subject)?.n,
      1,
    );
  } finally {
    db.close();
  }
});

test("el límite global de altas abiertas persiste al reiniciar sin bloquear un login legítimo", async (t) => {
  const { service, direct, file } = await fixture(t);
  await direct("existente@example.invalid");
  const db = new DatabaseSync(file);
  try {
    db.prepare(
      "UPDATE rate_limits SET attempts=12 WHERE bucket='open-register'",
    ).run();
  } finally {
    db.close();
  }
  const other = openAccounts(file, () => Date.UTC(2026, 10, 1), null);
  try {
    await assert.rejects(
      other.execute("register", {
        email: "otra@example.invalid",
        password,
        adult: true,
        ...registrationPolicies,
        kind: "family",
        workspaceName: "Otra",
      }),
      { status: 429 },
    );
    assert.ok(
      (
        await service.execute("login", {
          email: "existente@example.invalid",
          password,
        })
      ).subject,
    );
  } finally {
    other.close();
  }
});

test("la clave privada de una cuenta pendiente permite recuperación asistida sin perder su espacio", async (t) => {
  const { service, direct, query } = await fixture(t);
  const email = "respaldo@example.invalid",
    actor = await direct(email),
    changed = "Contraseña distinta de ensayo";
  const initial = (await query(actor.sessionToken, "destinations"))
    .workspaces[0].id;
  const copy1 = await query(actor.sessionToken, "issue-recovery-key"),
    copy2 = await query(actor.sessionToken, "issue-recovery-key");
  assert.throws(() => service.recoverWithKey({ email, key: copy1.key }), {
    status: 400,
  });
  const code = service.recoverWithKey({ email, key: copy2.key });
  assert.throws(() => service.recoverWithKey({ email, key: copy2.key }), {
    status: 400,
  });
  await service.execute("recover", {
    email,
    password: changed,
    recoveryCode: code,
  });
  await assert.rejects(query(actor.sessionToken, "account-settings"), {
    status: 401,
  });
  const session = await service.execute("login", { email, password: changed });
  assert.equal(
    (await query(session.sessionToken, "destinations")).workspaces[0].id,
    initial,
  );
});

test("Personal crea un espacio propio, una plaza gratuita y mantiene la contraseña de ocho caracteres tras recuperación", async (t) => {
  const { service, query, file } = await fixture(t);
  const email = "lectora@example.invalid";
  const short = "lectora";
  const minimum = "lectora🌙"; // Ocho puntos de código.
  const signup = { email, password: minimum, kind: "personal", adult: true, ...registrationPolicies };
  for (const invalid of [
    { password: short },
    { password: "🌙".repeat(129) },
    { adult: false },
    { institutionType: "school" },
    { workspaceName: "Nombre enviado por el formulario" },
  ]) {
    await assert.rejects(
      service.execute("register", { ...signup, ...invalid }),
      { status: 400 },
    );
  }
  const { sessionToken } = await service.execute("register", signup);
  const { workspaces } = await query(sessionToken, "destinations");
  const ws = workspaces[0];
  assert.equal(workspaces.length, 1);
  assert.deepEqual(ws, {
    id: ws.id,
    name: "Mi espacio personal",
    kind: "family",
    role: "owner",
    personal: true,
    status: "active",
  });
  const { workspaces: listed, offers } = await query(sessionToken, "list");
  assert.equal(listed[0].personal, true);
  assert.equal(
    offers.find((offer: { id: string }) => offer.id === "individual-month")
      ?.unitSeats,
    1,
  );
  const data = await query(sessionToken, "summary", { workspaceId: ws.id });
  assert.equal(data.workspace.personal, true);
  assert.equal(data.license.capacity, 1);
  assert.equal(data.license.source, "starter");
  assert.equal(data.usage.label, "Gratuito");
  assert.deepEqual(data.orders, []);
  const learn = (operation: string, input = {}) =>
    service.execute("learning", {
      sessionToken,
      operation,
      input: { workspaceId: ws.id, ...input },
    });
  assert.equal((await learn("dashboard")).personal, true);
  const profile = { alias: "Prueba", level: "inicial", synthetic: true };
  await learn("profile", profile);
  await assert.rejects(learn("profile", { ...profile, alias: "Otro" }), {
    status: 409,
  });
  const pilot = {
    workspaceId: ws.id,
    reference: "IND-QA",
    operator: "QA",
    seats: 1,
    days: 5,
  };
  assert.throws(() => service.grantPilot({ ...pilot, seats: 2 }), {
    status: 400,
  });
  service.grantPilot(pilot);
  const pilotSummary = await query(sessionToken, "summary", {
    workspaceId: ws.id,
  });
  assert.equal(pilotSummary.license.capacity, 1);
  assert.equal(pilotSummary.license.source, "pilot");
  assert.equal(pilotSummary.usage.label, "Individual");
  assert.deepEqual(pilotSummary.orders, []);
  const db = new DatabaseSync(file);
  try {
    db.prepare("UPDATE workspace_pilots SET seats=3 WHERE workspace_id=?").run(
      ws.id,
    );
    assert.equal(
      (await query(sessionToken, "summary", { workspaceId: ws.id })).license
        .capacity,
      1,
    );
    await assert.rejects(
      learn("profile", { ...profile, alias: "Otro intento" }),
      { status: 409 },
    );
  } finally {
    db.close();
  }
  const other = await query(sessionToken, "create", {
    kind: "family",
    name: "Mi espacio personal",
  });
  assert.notEqual(other.workspaceId, ws.id);
  assert.equal(
    (await query(sessionToken, "summary", other)).workspace.personal,
    false,
  );
  await query(sessionToken, "confirm-mailbox", {
    code: service.issueMailboxProof(email),
  });
  const recoveryCode = service.issue("recover", email);
  await assert.rejects(
    service.execute("recover", { email, password: short, recoveryCode }),
    { status: 400 },
  );
  const updated = "ocho1234";
  await service.execute("recover", { email, password: updated, recoveryCode });
  await assert.rejects(service.execute("session", { sessionToken }), {
    status: 401,
  });
  const reopened = openAccounts(file, () => Date.UTC(2026, 10, 1), null);
  try {
    const session = await reopened.execute("login", {
      email,
      password: updated,
    });
    const result = await reopened.execute("workspace", {
      sessionToken: session.sessionToken,
      operation: "summary",
      input: { workspaceId: ws.id },
    });
    assert.equal(result.workspace.personal, true);
    assert.equal(result.license.used, 1);
  } finally {
    reopened.close();
  }
});
