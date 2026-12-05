import test, { type TestContext } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { identityServer } from "../servidor-cuentas/server.mjs";
import { openAccounts } from "../servidor-cuentas/store.mjs";
import { registrationPolicies } from "../servidor-cuentas/registration-policies.mjs";

async function identityHarness(t: TestContext) {
  const directory = await mkdtemp(join(tmpdir(), "leecontigo-carga-"));
  const store = openAccounts(join(directory, "colegio-ficticio.sqlite"));
  const secret = "1".repeat(64);
  const service = identityServer(store, secret);
  t.after(async () => {
    await new Promise<void>((done) => service.close(() => done()));
    store.close();
    await rm(directory, { recursive: true, force: true });
  });

  await new Promise<void>((done) => service.listen(0, "127.0.0.1", done));
  const origin = "http://127.0.0.1:" + (service.address() as AddressInfo).port;

  async function request(operation: string, input: object) {
    const started = performance.now();
    const response = await fetch(`${origin}/v1/${operation}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${secret}`,
        "Content-Type": "application/json",
        Connection: "close", // Count active requests independently of idle client sockets.
      },
      body: JSON.stringify(input),
      signal: AbortSignal.timeout(8000),
    });
    return {
      status: response.status,
      retryAfter: Number(response.headers.get("Retry-After")),
      body: await response.json(),
      elapsed: Math.round(performance.now() - started),
    };
  }
  const password = "Frase ficticia de la sala docente";
  async function register(email: string) {
    const account = await store.execute("register", {
      email,
      password,
      adult: true,
      ...registrationPolicies,
      inviteCode: store.issue("invite", email),
    });
    return {
      email,
      subject: account.subject,
      sessionToken: account.sessionToken,
    };
  }
  return { store, password, register, request };
}

test("la llegada simultánea de docentes admite una ráfaga normal y se recupera tras el exceso", async (t) => {
  const { password, register, request } = await identityHarness(t);
  const teachers = [];
  for (let i = 0; i < 8; i++)
    teachers.push(await register(`docente-${i}@example.invalid`));

  const arrivals = await Promise.all(
    teachers.map(({ email }) => request("login", { email, password })),
  );
  t.diagnostic(
    `Ráfaga de 8 accesos. ${arrivals.filter((result) => result.status === 200).length}/8 HTTP 200; máximo ${Math.max(...arrivals.map((result) => result.elapsed))} ms.`,
  );
  assert.deepEqual(
    arrivals.map((result) => result.status),
    Array(8).fill(200),
  );
  assert.deepEqual(
    arrivals.map((result) => result.body.subject),
    teachers.map(({ subject }) => subject),
  );

  const visitors = Promise.all(
    Array.from({ length: 48 }, (_, i) =>
      request("login", {
        email: `docente-foro-${i}@example.invalid`,
        password,
      }),
    ),
  );
  const current = await Promise.all(
    teachers.map(({ sessionToken }) => request("session", { sessionToken })),
  );
  assert.deepEqual(
    current.map((result) => result.body.subject),
    teachers.map(({ subject }) => subject),
  );
  const excess = await visitors;
  const rejected = excess.filter((result) => result.status === 429);
  assert.ok(rejected.length > 0);
  assert.ok(rejected.every((result) => result.retryAfter > 0));
  assert.ok(
    excess.every((result) => result.status === 401 || result.status === 429),
  );
  t.diagnostic(
    `Pico de 56 peticiones. ${rejected.length} devolvieron espera controlada y las 8 sesiones activas siguieron respondiendo.`,
  );

  const recovered = await request("login", {
    email: teachers[0].email,
    password,
  });
  assert.equal(recovered.status, 200);
  assert.equal(recovered.body.subject, teachers[0].subject);
});

test("un aula de 25 lectores abre lecturas, reintenta respuestas y conserva el informe", async (t) => {
  const { store, register, request } = await identityHarness(t);
  const { sessionToken } = await register("direccion@example.invalid");
  const { workspaceId } = await store.execute("workspace", {
    sessionToken,
    operation: "create",
    input: { kind: "school", name: "Colegio ficticio" },
  });
  store.grantPilot({
    workspaceId,
    seats: 25,
    days: 28,
    reference: "PILOT-QA-CARGA",
    operator: "carga-qa",
  });
  const adult = (operation: string, input: object) =>
    store.execute("learning", {
      sessionToken,
      operation,
      input: { workspaceId, ...input },
    });
  const student = async (
    studentToken: string,
    operation: string,
    input: object = {},
  ) => {
    const response = await request("learning", {
      studentToken,
      operation,
      input,
    });
    assert.equal(response.status, 200, operation);
    return response;
  };
  const { id: groupId } = await adult("group", {
    name: "Sala de lectura",
    course: "Lectura",
  });
  const profiles = [];
  for (let i = 0; i < 25; i++) {
    const { id } = await adult("profile", {
      groupId,
      synthetic: true,
      alias: `Nube ${i + 1}`,
      level: "inicial",
    });
    const { code } = await adult("entry", { profileId: id });
    profiles.push({ id, code });
  }
  const assignment = {
    rights: true,
    groupId,
    level: "inicial",
    title: "La rama de la ardilla",
    passage:
      "La ardilla colocó una rama sobre el arroyo. Con esa rama hizo un puente.",
    question: "¿Qué colocó sobre el arroyo?",
    choices: ["Una rama", "Una pluma", "Una piedra"],
    correct: 0,
    hint: "Busca lo que colocó la ardilla.",
  };
  assert.equal((await adult("assign", assignment)).assigned, 25);
  assert.equal((await adult("assign", assignment)).assigned, 0);

  const entries = await Promise.all(
    profiles.map(({ code }) => student(code, "enter")),
  );
  const tokens: string[] = entries.map(({ body }) => body.studentToken);
  assert.equal(new Set(tokens).size, 25);
  const durations = [];
  for (let round = 0; round < 10; round++) {
    const probes = await Promise.all(
      tokens.map((token) =>
        student(token, "student-work", { checkOnly: true }),
      ),
    );
    assert.ok(probes.every(({ body }) => typeof body.revision === "string"));
    durations.push(...probes.map(({ elapsed }) => elapsed));
  }
  const work = await Promise.all(
    tokens.map((token) => student(token, "student-work")),
  );
  await Promise.all(
    work.flatMap(({ body }, i) => {
      const attempt = { taskId: body.activity.id, choice: 0, revision: 0 };
      return [
        student(tokens[i], "submit", attempt),
        student(tokens[i], "submit", attempt),
      ];
    }),
  );
  for (const { id } of profiles) {
    const { tasks } = await adult("report", { profileId: id });
    assert.equal(tasks.length, 1);
    assert.equal(tasks[0].attempts, 1);
    assert.equal(tasks[0].understood, 1);
    assert.ok(tasks[0].completedAt);
  }
  durations.sort((a, b) => a - b);
  t.diagnostic(
    `25 lectores completaron una lectura cada uno. 250 consultas de avance correctas, p95 ${durations[Math.ceil(0.95 * durations.length) - 1]} ms. Los 25 reenvíos no duplicaron resultados.`,
  );
  store.erase("direccion@example.invalid");
  assert.equal((await request("session", { sessionToken })).status, 401);
  const ended = await Promise.all(
    tokens.map((studentToken) =>
      request("learning", {
        studentToken,
        operation: "student-work",
        input: {},
      }),
    ),
  );
  assert.ok(ended.every(({ status }) => status === 401));
});
