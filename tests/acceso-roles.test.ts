import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { openAccounts } from "../servidor-cuentas/store.mjs";
import { registrationPolicies } from "../servidor-cuentas/registration-policies.mjs";
import { roleDestinations } from "../lib/role-access.ts";

test("solo la CLI designa operadores; reautenticación, revocación y datos agregados", async (t) => {
  const dir = await mkdtemp(path.join(tmpdir(), "lee-roles-"));
  const file = path.join(dir, "cuentas.sqlite"),
    service = openAccounts(file);
  t.after(async () => {
    service.close();
    await rm(dir, { recursive: true, force: true });
  });
  const email = "ensayo@example.invalid",
    password = "solo para pruebas de roles";
  const adult = await service.execute("register", {
    email,
    password,
    adult: true,
    ...registrationPolicies,
    inviteCode: service.issue("invite", email),
  });
  const login = () => service.execute("login", { email, password });
  const query = (token: string, operation: string, input = {}) =>
    service.execute("workspace", { sessionToken: token, operation, input });
  assert.deepEqual(await query(adult.sessionToken, "destinations"), {
    operator: false,
    workspaces: [],
  });
  await assert.rejects(query(adult.sessionToken, "operator-overview"), {
    status: 403,
  });
  await assert.rejects(query(adult.sessionToken, "grant-operator", { email }), {
    status: 400,
  });
  service.setOperator(email, true, "OPERADOR-QA");
  await assert.rejects(query(adult.sessionToken, "operator-overview"), {
    status: 401,
  });
  const first = await login(),
    other = await login();
  assert.equal(
    (await query(first.sessionToken, "account-settings")).activeSessions,
    2,
  );
  assert.equal(
    (await query(first.sessionToken, "destinations")).operator,
    true,
  );
  const overview = await query(first.sessionToken, "operator-overview");
  assert.deepEqual(
    Object.keys(overview).sort(),
    [
      "activeLicenses",
      "activePilotLicenses",
      "asOf",
      "assignedSeats",
      "licensedSeats",
      "pendingOrders",
      "reconciledGross",
      "services",
      "workspaces",
    ].sort(),
  );
  assert.equal(JSON.stringify(overview).includes(email), false);
  await query(first.sessionToken, "close-other-sessions");
  assert.equal(
    (await query(first.sessionToken, "account-settings")).activeSessions,
    1,
  );
  await assert.rejects(query(other.sessionToken, "operator-overview"), {
    status: 401,
  });
  service.setOperator(email, false, "OPERADOR-QA");
  await assert.rejects(query(first.sessionToken, "operator-overview"), {
    status: 401,
  });
  await assert.rejects(
    query((await login()).sessionToken, "operator-overview"),
    { status: 403 },
  );
  service.setOperator(email, true, "OPERADOR-QA");
  service.revokeRestoredAccess();
  await assert.rejects(
    query((await login()).sessionToken, "operator-overview"),
    { status: 403 },
  );
  const check = new DatabaseSync(file, { readOnly: true });
  try {
    assert.equal(
      check
        .prepare(
          "SELECT COUNT(*) n FROM workspace_events WHERE action LIKE 'operator_%'",
        )
        .get()?.n,
      3,
    );
  } finally {
    check.close();
  }
});

test("la recuperación y el cambio de dirección exigen que se designe de nuevo al operador", async (t) => {
  const dir = await mkdtemp(path.join(tmpdir(), "lee-designacion-"));
  const service = openAccounts(path.join(dir, "prueba.sqlite"));
  t.after(async () => {
    service.close();
    await rm(dir, { recursive: true, force: true });
  });
  const email = "primera@example.invalid",
    next = "nueva@example.invalid",
    password = "Frase local de ensayo";
  await service.execute("register", {
    email,
    password,
    adult: true,
    ...registrationPolicies,
    inviteCode: service.issue("invite", email),
  });
  service.setOperator(email, true, "QA");
  await service.execute("recover", {
    email,
    password,
    recoveryCode: service.issue("recover", email),
  });
  const check = async (email: string) => {
    const { sessionToken } = await service.execute("login", {
      email,
      password,
    });
    const response = await service.execute("workspace", {
      sessionToken,
      operation: "destinations",
      input: {},
    });
    assert.equal(response.operator, false);
  };
  await check(email);
  service.setOperator(email, true, "QA");
  service.correctEmail(email, next);
  await check(next);
});

test("el selector deriva cada destino de los permisos y la licencia del servidor", () => {
  const roles = roleDestinations({
    operator: true,
    workspaces: [
      {
        id: "1",
        kind: "school",
        role: "owner",
        status: "active",
        name: "Colegio",
      },
      {
        id: "2",
        kind: "school",
        role: "teacher",
        status: "active",
        name: "Clase",
      },
      {
        id: "3",
        kind: "family",
        role: "guardian",
        status: "active",
        name: "Familia",
      },
      {
        id: "4",
        kind: "family",
        role: "owner",
        status: "inactive",
        name: "Familia vencida",
      },
      {
        id: "5",
        kind: "school",
        role: "teacher",
        status: "suspended",
        name: "Colegio en pausa",
      },
    ],
  });
  assert.deepEqual(
    roles.map((role) => role.href),
    [
      "/operacion",
      "/panel?espacio=1",
      "/aula?espacio=2",
      "/aula?espacio=3",
      "/panel?espacio=4",
      "/panel?espacio=5",
    ],
  );
});
