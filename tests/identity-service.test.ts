import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { mkdtempSync, rmSync, rmdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";
import { test, type TestContext } from "node:test";
import { identityServer } from "../servidor-cuentas/server.mjs";
import { openAccounts } from "../servidor-cuentas/store.mjs";
import { registrationPolicies } from "../servidor-cuentas/registration-policies.mjs";
import { allowanceBucket } from "../servidor-cuentas/plan-usage.mjs";

const email = "adulto@example.test";
const password = "Una clave ficticia para el test";
const nextPassword = "Otra clave ficticia para el test";

function location(t: TestContext) {
  const directory = mkdtempSync(join(tmpdir(), "lee-cuentas-test-"));
  const path = join(directory, "identity.sqlite");
  const cleanup = () => {
    for (const suffix of ["", "-wal", "-shm", "-journal"])
      rmSync(path + suffix, { force: true });
    rmdirSync(directory);
  };
  return {
    path,
    onClose: (close: () => void) =>
      t.after(() => {
        close();
        cleanup();
      }),
  };
}

async function fixture(t: TestContext) {
  const db = location(t);
  let clock = Date.now();
  const store = openAccounts(db.path, () => clock);
  const secret = randomBytes(32).toString("hex");
  const server = identityServer(store, secret);
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const origin = "http://127.0.0.1:" + address.port;
  // Close connections before releasing the dedicated test database.
  db.onClose(() => {
    server.close();
    server.closeAllConnections();
    store.close();
  });
  function post(action: string, body: object, bearer = secret) {
    return fetch(origin + "/v1/" + action, {
      method: "POST",
      headers: {
        Authorization: "Bearer " + bearer,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });
  }
  async function create(address = email) {
    const inviteCode = store.issue("invite", address);
    const result = await post("register", {
      email: address,
      password,
      inviteCode,
      adult: true,
      ...registrationPolicies,
    });
    assert.equal(result.status, 200);
    return result.json() as Promise<{
      sessionToken: string;
      subject: string;
      expiresIn: number;
    }>;
  }
  return {
    store,
    post,
    origin,
    secret,
    create,
    path: db.path,
    now: () => clock,
    advance: (ms: number) => {
      clock += ms;
    },
  };
}

test("la cuota de IA se comparte entre conexiones y sesiones de una cuenta", async (t) => {
  const f = await fixture(t);
  const owner = await f.create();
  const anotherAccount = await f.create("otra-cuenta@example.test");
  const login = await f.post("login", { email, password });
  assert.equal(login.status, 200);
  const secondSession = await login.json();
  const replica = openAccounts(f.path, f.now, null);
  try {
    const reserve = (sessionToken: string, input: object) =>
      f.post("workspace", { operation: "reserve-provider", sessionToken, input });
    const input = { feature: "reading-tutor" };
    const burst = Promise.all(
      Array.from({ length: 12 }, () => reserve(owner.sessionToken, input)),
    );
    const accepted = await replica.execute("workspace", {
      operation: "reserve-provider",
      sessionToken: secondSession.sessionToken,
      input,
    });
    assert.deepEqual(accepted, { allowed: true });
    const results = await burst;
    assert.equal(results.filter(({ status }) => status === 200).length, 11);
    const limited = results.find(({ status }) => status === 429);
    assert.ok(limited);
    assert.equal(limited.headers.get("Retry-After"), "600");
    assert.deepEqual(await limited.json(), { error: "rate_limited" });
    assert.equal((await reserve(anotherAccount.sessionToken, input)).status, 200);
    assert.equal(
      (await reserve(owner.sessionToken, { feature: "reading-help" })).status,
      200,
    );
    f.advance(600_000);
    assert.equal((await reserve(owner.sessionToken, input)).status, 200);
    await f.post("logout", { sessionToken: secondSession.sessionToken });
    assert.equal((await reserve(secondSession.sessionToken, input)).status, 401);
    assert.equal(
      (await reserve(owner.sessionToken, { ...input, subject: anotherAccount.subject })).status,
      400,
    );
    assert.equal(
      (await reserve(owner.sessionToken, { feature: "prototype" })).status,
      400,
    );
  } finally {
    replica.close();
  }
});

test("la cuota de voz reserva llamadas y caracteres juntas y se elimina con la cuenta", async (t) => {
  const f = await fixture(t);
  const owner = await f.create();
  const buckets = () => {
    const db = new DatabaseSync(f.path, { readOnly: true });
    try {
      return db.prepare("SELECT bucket FROM rate_limits").all().map(({ bucket }) => bucket);
    } finally {
      db.close();
    }
  };
  const existingBuckets = new Set(buckets());
  const narration = (characters: number) =>
    f.post("workspace", {
      operation: "reserve-provider",
      sessionToken: owner.sessionToken,
      input: { feature: "narration", characters },
    });
  assert.equal((await narration(0)).status, 400);
  assert.equal((await narration(8001)).status, 400);
  // A school pilot gives this adult a weekly allowance larger than one window.
  const created = await f.post("workspace", {
    operation: "create",
    sessionToken: owner.sessionToken,
    input: { kind: "school", name: "Aula con voz" },
  });
  const { workspaceId } = await created.json();
  f.store.grantPilot({
    workspaceId,
    seats: 25,
    days: 30,
    operator: "OPS",
    reference: "VOZ-1",
  });
  const granted = async (characters: number) => {
    const response = await narration(characters);
    return response.status === 200 ? (await response.json()).allowed : response.status;
  };
  assert.equal(await granted(7976), true);
  assert.equal((await narration(25)).status, 429);
  const remaining = await Promise.all(
    Array.from({ length: 23 }, () => granted(1)),
  );
  assert.ok(remaining.every((allowed) => allowed === true));
  assert.equal((await narration(1)).status, 429);
  f.advance(600_000);
  assert.equal(await granted(3000), true);
  const platform = allowanceBucket("platform", "voice");
  const created_ = buckets().filter((key) => !existingBuckets.has(key));
  // Calls, characters, weekly allowance and the anonymous platform pool.
  assert.equal(created_.length, 4);
  f.store.erase(email);
  assert.ok(
    buckets().every((key) => existingBuckets.has(key) || key === platform),
  );
});

test("la persona adulta exporta su cuenta y la rectificación conserva sus espacios y cierra sus sesiones", async (t) => {
  const f = await fixture(t);
  const owner = await f.create();
  const request = (sessionToken: string, operation: string, input = {}) =>
    f.post("workspace", { sessionToken, operation, input });
  assert.equal(
    (
      await request(owner.sessionToken, "create", {
        kind: "family",
        name: "Familia ficticia",
      })
    ).status,
    200,
  );
  const own = await (
    await request(owner.sessionToken, "export-account")
  ).json();
  assert.equal(own.account.email, email);
  assert.deepEqual(Object.keys(own.account).sort(), [
    "adultDeclaredAt",
    "email",
  ]);
  assert.deepEqual(own.policyAcceptance, {
    ...registrationPolicies,
    acceptedAt: own.account.adultDeclaredAt,
  });
  assert.deepEqual(own.memberships, [
    { name: "Familia ficticia", kind: "family", role: "owner" },
  ]);
  const next = "buzon-corregido@example.test";
  const oldRecovery = f.store.issue("recover", email);
  f.store.correctEmail(email, next);
  assert.equal(
    (await request(owner.sessionToken, "export-account")).status,
    401,
  );
  assert.equal(
    (
      await f.post("recover", {
        email,
        password: nextPassword,
        recoveryCode: oldRecovery,
      })
    ).status,
    400,
  );
  const enter = await f.post("login", { email: next, password });
  assert.equal(enter.status, 200);
  const session = await enter.json();
  const updated = await (
    await request(session.sessionToken, "export-account")
  ).json();
  assert.deepEqual(updated.memberships, own.memberships);
  assert.deepEqual(updated.policyAcceptance, own.policyAcceptance);
  assert.equal(updated.account.email, next);
  f.store.erase(next);
  assert.equal(
    (await request(session.sessionToken, "export-account")).status,
    401,
  );
});

test("cada alta exige las dos versiones exactas y conserva una sola aceptación hasta la baja", async (t) => {
  const f = await fixture(t);
  const direct = { email, password, kind: "personal", adult: true };
  const invitedEmail = "invitada@example.test";
  const invited = {
    email: invitedEmail,
    password,
    adult: true,
    inviteCode: f.store.issue("invite", invitedEmail),
  };
  const read = (sql: string) => {
    const db = new DatabaseSync(f.path, { readOnly: true });
    try {
      return db.prepare(sql).all();
    } finally {
      db.close();
    }
  };
  const count = (table: "accounts" | "account_policy_acceptances") =>
    read(`SELECT COUNT(*) AS count FROM ${table}`)[0]?.count;

  for (const [registration, wrong] of [
    [direct, {}],
    [direct, { privacyVersion: registrationPolicies.privacyVersion }],
    [invited, { termsVersion: registrationPolicies.termsVersion }],
    [invited, { ...registrationPolicies, termsVersion: "condiciones-obsoletas" }],
    [direct, { privacyVersion: registrationPolicies.termsVersion, termsVersion: registrationPolicies.privacyVersion }],
  ] as const) {
    const rejected = await f.post("register", { ...registration, ...wrong });
    assert.equal(rejected.status, 428);
    assert.deepEqual(await rejected.json(), { error: "policy_acceptance_required" });
  }
  assert.equal(count("accounts"), 0);
  assert.equal(count("account_policy_acceptances"), 0);

  const fault = new DatabaseSync(f.path);
  try {
    fault.exec(`CREATE TRIGGER test_policy_failure BEFORE INSERT ON account_policy_acceptances
      BEGIN SELECT RAISE(ABORT, 'fallo_de_aceptacion_simulado'); END;`);
    await assert.rejects(
      f.store.execute("register", { ...invited, ...registrationPolicies }),
      /fallo_de_aceptacion_simulado/,
    );
    assert.equal(count("accounts"), 0);
    assert.equal(count("account_policy_acceptances"), 0);
  } finally {
    fault.exec("DROP TRIGGER IF EXISTS test_policy_failure");
    fault.close();
  }

  const first = await f.post("register", { ...direct, ...registrationPolicies });
  const second = await f.post("register", { ...invited, ...registrationPolicies });
  assert.equal(first.status, 200);
  assert.equal(second.status, 200);
  const accepted = read(`SELECT a.adult_declared_at AS declaredAt,
    p.privacy_version AS privacyVersion, p.terms_version AS termsVersion, p.accepted_at AS acceptedAt
    FROM account_policy_acceptances p JOIN accounts a ON a.id=p.subject ORDER BY a.email`);
  assert.equal(accepted.length, 2);
  for (const { privacyVersion, termsVersion, acceptedAt, declaredAt } of accepted) {
    assert.deepEqual({ privacyVersion, termsVersion }, registrationPolicies);
    assert.equal(acceptedAt, declaredAt);
    assert.ok(typeof acceptedAt === "number" && acceptedAt > 0);
  }
  f.advance(1000);
  assert.equal((await f.post("register", { ...direct, ...registrationPolicies })).status, 409);
  assert.equal((await f.post("register", { ...invited, ...registrationPolicies })).status, 400);
  assert.deepEqual(
    read("SELECT accepted_at FROM account_policy_acceptances ORDER BY accepted_at").map((row) => row.accepted_at),
    accepted.map((row) => row.acceptedAt).sort(),
  );
  f.store.erase(email);
  assert.equal(count("accounts"), 1);
  assert.equal(count("account_policy_acceptances"), 1);
  assert.deepEqual(
    read("SELECT subject FROM account_policy_acceptances")[0]?.subject,
    (await second.json()).subject,
  );
});

test("la migración desde v7 conserva las cuentas y sesiones sin asignarles una aceptación o bienvenida", async (t) => {
  const file = location(t);
  const clock = Date.UTC(2026, 11, 3);
  const previous = openAccounts(file.path, () => clock, null);
  const original = await previous.execute("register", {
    email,
    password,
    adult: true,
    ...registrationPolicies,
    inviteCode: previous.issue("invite", email),
  });
  previous.close();
  const raw = new DatabaseSync(file.path);
  raw.exec("DROP TABLE account_policy_acceptances; DROP TABLE account_welcomes; DROP TABLE parent_consent_codes; DROP TABLE parent_consents; PRAGMA user_version=7");
  raw.close();

  const migrated = openAccounts(file.path, () => clock, null);
  file.onClose(() => migrated.close());
  assert.deepEqual(
    await migrated.execute("session", { sessionToken: original.sessionToken }),
    { subject: original.subject },
  );
  const login = await migrated.execute("login", { email, password });
  assert.equal(login.subject, original.subject);
  const data = await migrated.execute("workspace", {
    sessionToken: login.sessionToken,
    operation: "export-account",
  });
  assert.equal(data.account.email, email);
  assert.equal(Object.hasOwn(data, "policyAcceptance"), false);
  const check = new DatabaseSync(file.path, { readOnly: true });
  try {
    assert.equal(check.prepare("PRAGMA user_version").get()?.user_version, 20);
    assert.equal(check.prepare("SELECT COUNT(*) AS count FROM account_policy_acceptances").get()?.count, 0);
    assert.equal(check.prepare("SELECT COUNT(*) AS count FROM account_welcomes").get()?.count, 0);
  } finally {
    check.close();
  }
});

test("la API privada exige su propio bearer, JSON acotado y campos conocidos", async (t) => {
  const f = await fixture(t);
  assert.equal((await fetch(f.origin + "/healthz")).status, 200);
  assert.equal(
    (await f.post("login", { email, password }, "otro")).status,
    401,
  );
  assert.equal(
    (await f.post("login", { email, password, childName: "dato innecesario" }))
      .status,
    400,
  );
  assert.equal(
    (await f.post("login", { password: "x".repeat(5000) })).status,
    413,
  );
  const notJson = await fetch(f.origin + "/v1/login", {
    method: "POST",
    headers: { Authorization: "Bearer " + f.secret },
    body: "texto",
  });
  assert.equal(notJson.status, 415);
  assert.equal((await f.post("login", { email, password })).status, 401);
  assert.equal(notJson.headers.get("cache-control"), "no-store");
});

test("el alta vincula y consume una única invitación incluso con reintentos concurrentes", async (t) => {
  const f = await fixture(t);
  const old = f.store.issue("invite", email);
  const inviteCode = f.store.issue("invite", email.toUpperCase());
  const data = { email, password, inviteCode, adult: true, ...registrationPolicies };
  assert.equal(
    (await f.post("register", { ...data, inviteCode: old })).status,
    400,
  );
  assert.equal(
    (await f.post("register", { ...data, email: "otra@example.test" })).status,
    400,
  );
  assert.equal(
    (await f.post("register", { ...data, adult: false })).status,
    400,
  );
  const responses = await Promise.all([
    f.post("register", data),
    f.post("register", data),
  ]);
  assert.deepEqual(responses.map((r) => r.status).sort(), [200, 400]);
  const result = await responses.find((r) => r.ok)!.json();
  assert.equal(result.expiresIn, 1800);
  assert.match(result.subject, /^[a-f0-9-]{36}$/);
  assert.match(result.sessionToken, /^[A-Za-z0-9_-]{43}$/);
  assert.deepEqual(
    await (
      await f.post("session", { sessionToken: result.sessionToken })
    ).json(),
    { subject: result.subject },
  );
  const snapshot = new DatabaseSync(f.path, { readOnly: true });
  try {
    const record = snapshot
      .prepare("SELECT salt,password_hash,adult_declared_at FROM accounts")
      .get();
    assert.equal((record?.salt as Uint8Array).length, 16);
    assert.equal((record?.password_hash as Uint8Array).length, 32);
    assert.ok(Number(record?.adult_declared_at) > 0);
    assert.equal(snapshot.prepare("SELECT 1 FROM codes").get(), undefined);
    assert.equal(
      (
        snapshot.prepare("SELECT digest FROM sessions").get()
          ?.digest as Uint8Array
      ).length,
      32,
    );
  } finally {
    snapshot.close();
  }
});

test("la recuperación sustituye la clave, invalida todas las sesiones y preserva el identificador adulto", async (t) => {
  const f = await fixture(t);
  const first = await f.create();
  const second = await (await f.post("login", { email, password })).json();
  const recoveryCode = f.store.issue("recover", email);
  assert.equal(
    (
      await f.post("recover", {
        email: "otro@example.test",
        password: nextPassword,
        recoveryCode,
      })
    ).status,
    400,
  );
  const update = { email, password: nextPassword, recoveryCode };
  const changed = await Promise.all([
    f.post("recover", update),
    f.post("recover", update),
  ]);
  assert.deepEqual(changed.map((r) => r.status).sort(), [204, 400]);
  for (const { sessionToken } of [first, second])
    assert.equal((await f.post("session", { sessionToken })).status, 401);
  assert.equal((await f.post("login", { email, password })).status, 401);
  const logged = await (
    await f.post("login", { email, password: nextPassword })
  ).json();
  assert.equal(logged.subject, first.subject);
  assert.equal(
    (await f.post("logout", { sessionToken: logged.sessionToken })).status,
    204,
  );
  assert.equal(
    (await f.post("logout", { sessionToken: logged.sessionToken })).status,
    204,
  );
  assert.equal(
    (await f.post("session", { sessionToken: logged.sessionToken })).status,
    401,
  );
});

test("caducan invitaciones, recuperaciones y sesiones y la baja elimina sus registros", async (t) => {
  const f = await fixture(t);
  const inviteCode = f.store.issue("invite", email);
  f.advance(72 * 3600_000);
  assert.equal(
    (await f.post("register", { email, password, inviteCode, adult: true, ...registrationPolicies }))
      .status,
    400,
  );
  const created = await f.create();
  const recoveryCode = f.store.issue("recover", email);
  f.advance(15 * 60_000);
  assert.equal(
    (await f.post("recover", { email, password: nextPassword, recoveryCode }))
      .status,
    400,
  );
  assert.equal(
    (await f.post("session", { sessionToken: created.sessionToken })).status,
    200,
  );
  f.advance(15 * 60_000);
  assert.equal(
    (await f.post("session", { sessionToken: created.sessionToken })).status,
    401,
  );
  const active = await (await f.post("login", { email, password })).json();
  const freshCode = f.store.issue("recover", email);
  f.store.erase(email);
  assert.equal(
    (await f.post("session", { sessionToken: active.sessionToken })).status,
    401,
  );
  assert.equal(
    (
      await f.post("recover", {
        email,
        password: nextPassword,
        recoveryCode: freshCode,
      })
    ).status,
    400,
  );
  assert.notEqual((await f.create()).subject, created.subject);
});

test("se conserva el límite de intentos por operación y correo tras reabrir la base", async (t) => {
  const db = location(t);
  let clock = 1000;
  let store = openAccounts(db.path, () => clock);
  db.onClose(() => store.close());
  const body = {
    email,
    password,
    inviteCode: randomBytes(32).toString("base64url"),
    adult: true,
    ...registrationPolicies,
  };
  for (let i = 0; i < 8; i++)
    await assert.rejects(store.execute("register", body), { status: 400 });
  store.close();
  store = openAccounts(db.path, () => clock);
  await assert.rejects(store.execute("register", body), {
    status: 429,
    retryAfter: 900,
  });
  await assert.rejects(
    store.execute("register", { ...body, email: "otra@example.test" }),
    { status: 400 },
  );
  clock += 900_000;
  await assert.rejects(store.execute("register", body), { status: 400 });
});

test("un archivo SQLite perteneciente a otro servicio queda intacto", (t) => {
  const db = location(t);
  const other = new DatabaseSync(db.path);
  db.onClose(() => other.close());
  other.exec(
    "CREATE TABLE otra_app (dato TEXT); INSERT INTO otra_app VALUES ('preservado')",
  );
  assert.throws(() => openAccounts(db.path), /no corresponde/);
  assert.equal(
    other.prepare("SELECT dato FROM otra_app").get()?.dato,
    "preservado",
  );
  assert.equal(
    other.prepare("SELECT name FROM sqlite_master WHERE name='accounts'").get(),
    undefined,
  );
});

test("la CLI recibe el correo por stdin y exige confirmación para cancelar la invitación", async (t) => {
  const f = await fixture(t);
  const cli = fileURLToPath(
    new URL("../servidor-cuentas/admin.mjs", import.meta.url),
  );
  function admin(...args: string[]) {
    return spawnSync(process.execPath, [cli, ...args], {
      input: email + "\n",
      encoding: "utf8",
      timeout: 7000,
      env: { ...process.env, LEECONTIGO_IDENTITY_DB: f.path },
    });
  }
  const invitation = admin("invite");
  assert.equal(invitation.status, 0);
  assert.match(invitation.stdout.trim(), /^[A-Za-z0-9_-]{43}$/);
  assert.equal(admin("erase").status, 1);
  assert.equal(admin("erase", "--confirm").status, 0);
  assert.equal(
    (
      await f.post("register", {
        email,
        password,
        inviteCode: invitation.stdout.trim(),
        adult: true,
        ...registrationPolicies,
      })
    ).status,
    400,
  );
});
