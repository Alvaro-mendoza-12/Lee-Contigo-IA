import test, { type TestContext } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { backup, DatabaseSync } from "node:sqlite";
import { setTimeout as delay } from "node:timers/promises";
import { identityServer } from "../servidor-cuentas/server.mjs";
import { openAccounts } from "../servidor-cuentas/store.mjs";
import { registrationPolicies } from "../servidor-cuentas/registration-policies.mjs";

async function identityHarness(
  t: TestContext,
  now = Date.now,
  separateServer = false,
) {
  if (separateServer && (process.platform !== "linux" || tmpdir() !== "/lab"))
    throw new Error(
      "La prueba con procesos separados requiere el laboratorio de contenedores.",
    );
  const directory = await mkdtemp(join(tmpdir(), "leecontigo-carga-"));
  const filename = join(directory, "colegio-ficticio.sqlite");
  const store = openAccounts(filename, now);
  const secret = randomBytes(32).toString("hex");
  const service = separateServer ? undefined : identityServer(store, secret);
  t.after(async () => {
    if (service) await new Promise<void>((done) => service.close(() => done()));
    store.close();
    if (service) await rm(directory, { recursive: true, force: true });
  });

  if (service)
    await new Promise<void>((done) => service.listen(0, "127.0.0.1", done));
  const origin =
    "http://127.0.0.1:" +
    (service ? (service.address() as AddressInfo).port : 4782);

  async function startSeparateServer(clockOffset: number) {
    if (!separateServer) return;
    // Both isolated containers mount this scratch directory. Only this test creates the marker.
    await writeFile(
      "/lab/identity-load.json",
      JSON.stringify({ filename, secret, clockOffset }),
      { flag: "wx", mode: 0o600 },
    );
    for (let attempt = 0; attempt < 50; attempt++) {
      const response = await fetch(origin + "/healthz", {
        signal: AbortSignal.timeout(1000),
      }).catch(() => null);
      if (response?.ok) {
        await response.arrayBuffer();
        return;
      }
      await delay(100);
    }
    throw new Error(
      "El servicio de cuentas del contenedor de ensayo no arrancó.",
    );
  }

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
  return {
    store,
    filename,
    directory,
    password,
    register,
    request,
    startSeparateServer,
  };
}

async function schoolFixture(
  harness: Awaited<ReturnType<typeof identityHarness>>,
  index: number,
  seats: number,
) {
  const owner = await harness.register(`direccion-${index}@example.invalid`);
  const teacher = await harness.register(`docencia-${index}@example.invalid`);
  const label = `Colegio ${index}`;
  const workspace = (sessionToken: string, operation: string, input: object) =>
    harness.store.execute("workspace", { sessionToken, operation, input });
  const { workspaceId } = await workspace(owner.sessionToken, "create", {
    kind: "school",
    name: label,
  });
  harness.store.grantPilot({
    workspaceId,
    seats,
    days: 28,
    reference: `PILOT-QA-SCHOOL-${index}`,
    operator: "carga-qa",
  });
  const { code: invite } = await workspace(owner.sessionToken, "invite", {
    workspaceId,
    role: "teacher",
    email: teacher.email,
  });
  await workspace(teacher.sessionToken, "accept", { code: invite });
  const adult = (sessionToken: string, operation: string, input: object) =>
    harness.store.execute("learning", {
      sessionToken,
      operation,
      input: { workspaceId, ...input },
    });
  const { id: groupId } = await adult(owner.sessionToken, "group", {
    name: `Sala ${index}`,
    course: "Lectura",
    responsible: teacher.subject,
  });
  const students = [];
  for (let i = 0; i < seats; i++) {
    const alias = `Nube ${index}-${i + 1}`;
    const { id } = await adult(owner.sessionToken, "profile", {
      groupId,
      synthetic: true,
      alias,
      level: "inicial",
    });
    const { code } = await adult(teacher.sessionToken, "entry", {
      profileId: id,
    });
    students.push({ id, code, alias });
  }
  return { label, workspaceId, groupId, teacher, students };
}

test("el lector y los informes siguen disponibles mientras otra conexión escribe", async (t) => {
  const harness = await identityHarness(t);
  const school = await schoolFixture(harness, 1, 1);
  const {
    body: { studentToken },
  } = await harness.request("learning", {
    operation: "enter",
    studentToken: school.students[0].code,
  });
  const writer = new DatabaseSync(harness.filename);
  try {
    writer.exec("BEGIN IMMEDIATE");
    const probe = await harness.request("learning", {
      operation: "student-work",
      studentToken,
      input: { checkOnly: true },
    });
    t.diagnostic(
      `Consulta de vigencia con escritura abierta: HTTP ${probe.status} en ${probe.elapsed} ms.`,
    );
    assert.equal(probe.status, 200);
    assert.match(probe.body.revision, /^[a-f0-9]{64}$/);
    const report = await harness.request("learning", {
      operation: "group-path-report",
      sessionToken: school.teacher.sessionToken,
      input: { workspaceId: school.workspaceId, groupId: school.groupId },
    });
    assert.equal(report.status, 200);
    assert.equal(report.body.stages[0].readers, 1);
  } finally {
    if (writer.isTransaction) writer.exec("ROLLBACK");
    writer.close();
  }
});

test("los códigos vigentes admiten entradas durante el límite de intentos fallidos", async (t) => {
  let time = Date.now();
  const harness = await identityHarness(t, () => time);
  const school = await schoolFixture(harness, 1, 1);
  const enter = (studentToken: string) =>
    harness.request("learning", { operation: "enter", studentToken });
  const { code } = school.students[0];
  const counter = new DatabaseSync(harness.filename);
  try {
    counter
      .prepare(
        "INSERT INTO rate_limits(bucket,attempts,until_ms) VALUES('student-entry',240,?)",
      )
      .run(time + 60_000);
  } finally {
    counter.close();
  }
  const limited = await enter(randomBytes(8).toString("hex"));
  assert.equal(limited.status, 429);
  assert.equal(limited.retryAfter, 60);
  const valid = await enter(code);
  assert.equal(valid.status, 200);
  assert.match(valid.body.studentToken, /^[A-Za-z0-9_-]{43}$/);
  assert.equal((await enter(code)).status, 429);
  time += 60_001;
  assert.equal((await enter(code)).status, 401);
});

test("carga sostenida de colegios conserva lecturas, reenvíos y reportes", async (t) => {
  const seconds = Number(process.env.LEECONTIGO_LOAD_SECONDS ?? 12);
  const schoolCount = Number(process.env.LEECONTIGO_LOAD_SCHOOLS ?? 6);
  const seats = 25;
  const readerCount = schoolCount * seats;
  assert.ok(Number.isInteger(seconds) && seconds >= 8 && seconds <= 1200);
  assert.ok(
    Number.isInteger(schoolCount) && schoolCount >= 1 && schoolCount <= 48,
  );
  let setupOffset = 0;
  const harness = await identityHarness(
    t,
    () => Date.now() + setupOffset,
    process.env.LEECONTIGO_LOAD_SEPARATE_SERVER === "1",
  );
  const schools: Awaited<ReturnType<typeof schoolFixture>>[] = [];
  for (let index = 1; index <= schoolCount; index++) {
    // Schools already exist at the start of a school day. Give setup its own invitation windows.
    if (index > 1 && (index - 1) % 20 === 0) setupOffset += 60_000;
    schools.push(await schoolFixture(harness, index, seats));
  }
  await harness.startSeparateServer(setupOffset);
  const stats = new Map<string, number[]>();
  async function measure(
    operation: string,
    credentials: object,
    input: object = {},
  ) {
    const result = await harness
      .request("learning", {
        operation,
        ...credentials,
        input,
      })
      .catch((error: unknown) => {
        throw new Error(`Falló la solicitud de ${operation}.`, {
          cause: error,
        });
      });
    const key =
      operation === "student-work" && "checkOnly" in input
        ? "vigencia"
        : operation;
    if (!stats.has(key)) stats.set(key, []);
    stats.get(key)!.push(result.elapsed);
    return result;
  }
  async function learn(
    operation: string,
    credentials: object,
    input: object = {},
  ) {
    const result = await measure(operation, credentials, input);
    assert.equal(result.status, 200, operation);
    return result.body;
  }
  async function assignSchool(school: (typeof schools)[number]) {
    const credentials = { sessionToken: school.teacher.sessionToken };
    const scope = { workspaceId: school.workspaceId, groupId: school.groupId };
    for (let i = 1; i <= 4; i++) {
      const assigned = await learn("assign", credentials, {
        ...scope,
        level: "inicial",
        rights: true,
        title: `${school.label} · Lectura ${i}`,
        passage:
          "La ardilla colocó una rama sobre el arroyo. Así construyó un puente.",
        question: "¿Qué colocó sobre el arroyo?",
        choices: ["Una rama", "Una pluma", "Una hoja"],
        correct: 0,
        hint: "Busca lo que llevó la ardilla a la orilla.",
      });
      assert.equal(assigned.assigned, school.students.length);
    }
    const { assigned } = await learn("workshop-assign", credentials, {
      ...scope,
      target: "group",
      profileId: school.students[0].id,
      stage: "inicial",
      variant: "primera",
    });
    assert.equal(assigned, school.students.length);
  }
  for (const school of schools) await assignSchool(school);

  // Groups of one classroom arrive at a time, without artificially slowing the start of school.
  const entries = new Map<number, number>();
  const bell = performance.now();
  const classrooms = [];
  for (const school of schools) {
    const readers = await Promise.all(
      school.students.map(async ({ code, id, alias }) => {
        const {
          status,
          body: { studentToken },
        } = await measure("enter", { studentToken: code });
        entries.set(status, (entries.get(status) ?? 0) + 1);
        return { studentToken, id, alias };
      }),
    );
    classrooms.push({ ...school, readers });
  }
  t.diagnostic(
    JSON.stringify({
      arrivalMs: Math.round(performance.now() - bell),
      schoolCount,
      entries: Object.fromEntries(entries),
    }),
  );
  assert.equal(entries.get(200), readerCount);
  assert.equal(
    new Set(
      classrooms.flatMap(({ readers }) =>
        readers.map(({ studentToken }) => studentToken),
      ),
    ).size,
    readerCount,
  );

  const totalMs = seconds * 1000;
  const rounds = Math.max(4, Math.floor(seconds / 15));
  const interval = totalMs / rounds;
  const start = performance.now();
  const schedule = new AbortController();
  const pace = (at: number) =>
    delay(Math.max(0, at - performance.now()), undefined, {
      signal: schedule.signal,
    });
  const snapshot = async () => {
    await pace(start + totalMs / 2);
    const source = new DatabaseSync(harness.filename, { readOnly: true });
    const destination = join(harness.directory, "copia-mientras-leen.sqlite");
    try {
      await backup(source, destination);
    } finally {
      source.close();
    }
    const restored = new DatabaseSync(destination, { readOnly: true });
    try {
      assert.equal(
        restored.prepare("PRAGMA integrity_check").get()?.integrity_check,
        "ok",
      );
      assert.equal(
        restored.prepare("PRAGMA foreign_key_check").get(),
        undefined,
      );
      assert.equal(
        restored.prepare("SELECT count(*) AS n FROM learning_profiles").get()
          ?.n,
        readerCount,
      );
    } finally {
      restored.close();
    }
  };
  await Promise.all([
    snapshot(),
    ...classrooms.flatMap((school, schoolIndex) => {
      const teacher = { sessionToken: school.teacher.sessionToken };
      const scope = {
        workspaceId: school.workspaceId,
        groupId: school.groupId,
      };
      const groupReport = async () => {
        for (let round = 0; round < rounds; round++) {
          await pace(
            start +
              (round + (schoolIndex + 0.5) / classrooms.length) * interval,
          );
          const focus =
            round % 2 ? { stage: "inicial", skill: "literal" } : null;
          const report = await learn("group-path-report", teacher, {
            ...scope,
            ...(focus && { focus }),
          });
          assert.equal(report.group.id, school.groupId);
          assert.equal(report.stages[0].readers, seats);
          if (focus) {
            assert.equal(report.focus.readers.length, seats);
            assert.ok(
              report.focus.readers.every(
                ({ observation }: { observation?: object }) => !observation,
              ),
            );
          }
        }
      };
      return [
        groupReport(),
        ...school.readers.map(async ({ studentToken, alias, id }, i) => {
          const credentials = { studentToken };
          let activities = 0;
          for (let round = 0; round < rounds; round++) {
            await pace(
              start +
                (round + (i * classrooms.length + schoolIndex) / readerCount) *
                  interval,
            );
            const { revision } = await learn("student-work", credentials, {
              checkOnly: true,
            });
            assert.match(revision, /^[a-f0-9]{64}$/);
            if (
              round !== Math.floor((activities * rounds) / 4) ||
              activities === 4
            )
              continue;
            const work = await learn("student-work", credentials);
            assert.equal(work.alias, alias);
            assert.ok(
              work.tasks.every(({ title }: { title: string }) =>
                title.startsWith(`${school.label} · `),
              ),
            );
            const taskId = work.activity.id;
            if (i % 3 === 0)
              await learn("submit", credentials, {
                taskId,
                choice: 1,
                revision: 0,
              });
            const answer = { taskId, choice: 0, revision: i % 3 === 0 ? 1 : 0 };
            await learn("submit", credentials, answer);
            if (i % 5 === 0) await learn("submit", credentials, answer);
            if (activities === 3) {
              const { id: assignmentId } = work.workshopAssignments[0];
              await learn("workshop-complete", credentials, { assignmentId });
              if (i % 5 === 0)
                await learn("workshop-observe", teacher, {
                  workspaceId: school.workspaceId,
                  profileId: id,
                  assignmentId,
                  changes: [{ skill: "writing", support: "juntos", previous: null }],
                });
            }
            activities++;
          }
          assert.equal(activities, 4);
        }),
      ];
    }),
  ]).finally(() => schedule.abort());
  const elapsed = Math.round((performance.now() - start) / 1000);
  for (const school of classrooms) {
    const teacher = { sessionToken: school.teacher.sessionToken };
    for (const [i, reader] of school.readers.entries()) {
      const report = await learn("report", teacher, {
        workspaceId: school.workspaceId,
        profileId: reader.id,
      });
      assert.equal(report.tasks.length, 4);
      assert.ok(
        report.tasks.every(
          (row: {
            completedAt: number | null;
            attempts: number;
            understood: number;
          }) =>
            row.completedAt &&
            row.understood === 1 &&
            row.attempts === (i % 3 === 0 ? 2 : 1),
        ),
      );
    }
    const active = (
      await learn("group-path-report", teacher, {
        workspaceId: school.workspaceId,
        groupId: school.groupId,
      })
    ).stages[0];
    assert.equal(active.workshops[0].completed, seats);
    const writing = active.workshops[0].evidence.find(({ skill }: { skill: string }) => skill === "writing");
    assert.equal(writing.juntos, seats / 5);
    assert.equal(writing.insufficient, seats - seats / 5);
  }
  const output = [...stats].map(([operation, values]) => {
    values.sort((a, b) => a - b);
    return {
      operation,
      count: values.length,
      p95: values[Math.ceil(0.95 * values.length) - 1],
      max: values.at(-1),
    };
  });
  t.diagnostic(
    JSON.stringify({
      seconds: elapsed,
      schools: schoolCount,
      readers: readerCount,
      completedReadings: readerCount * 4,
      completedWorkshops: readerCount,
      requests: output,
    }),
  );
});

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
  const { store, filename, register, request } = await identityHarness(t);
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
  const answerPayload = (i: number) => ({
    operation: "submit",
    studentToken: tokens[i],
    input: { taskId: work[i].body.activity.id, choice: 0, revision: 0 },
  });
  const database = new DatabaseSync(filename);
  try {
    database.exec(
      "CREATE TABLE qa_blocked_save(task_id TEXT); CREATE TRIGGER qa_reject_save BEFORE INSERT ON reading_task_answers WHEN NEW.task_id IN (SELECT task_id FROM qa_blocked_save) BEGIN SELECT RAISE(ABORT, 'QA'); END;",
    );
    database
      .prepare("INSERT INTO qa_blocked_save VALUES (?)")
      .run(work[1].body.activity.id);
    assert.throws(
      () => store.saveStudentWork([answerPayload(0), answerPayload(1)]),
      /QA/,
    );
    assert.equal(
      (await student(tokens[0], "student-work")).body.activity.attempts,
      0,
    );
  } finally {
    database.exec(
      "DROP TRIGGER IF EXISTS qa_reject_save; DROP TABLE IF EXISTS qa_blocked_save;",
    );
    database.close();
  }

  const [denied] = await Promise.all([
    request("learning", { ...answerPayload(1), studentToken: tokens[0] }),
    ...work.flatMap(({ body }, i) => {
      const attempt = { taskId: body.activity.id, choice: 0, revision: 0 };
      return [
        student(tokens[i], "submit", attempt),
        student(tokens[i], "submit", attempt),
      ];
    }),
  ]);
  assert.equal(denied.status, 404);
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
