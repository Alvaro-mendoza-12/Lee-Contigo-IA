import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { DatabaseSync } from "node:sqlite";
import {
  createLearning,
  initializeLearning,
} from "../servidor-cuentas/learning.mjs";
import {
  createWorkspaces,
  initializeWorkspaces,
} from "../servidor-cuentas/workspaces.mjs";

function fixture(t: TestContext) {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  db.exec(
    "PRAGMA foreign_keys=ON; CREATE TABLE accounts(id TEXT PRIMARY KEY,email TEXT UNIQUE); CREATE TABLE rate_limits(bucket TEXT PRIMARY KEY, attempts INTEGER, until_ms INTEGER)",
  );
  initializeWorkspaces(db);
  initializeLearning(db);
  const users = ["titular", "uno", "dos", "ajeno"];
  for (const user of users)
    db.prepare("INSERT INTO accounts VALUES(?,?)").run(
      user,
      user + "@example.test",
    );
  let time = Date.now();
  const clock = () => time;
  const commercial = createWorkspaces(db, clock, (fn: () => unknown) => fn());
  const learning = createLearning(db, clock, commercial);
  function space(ws: string, kind: string, owner: string) {
    db.prepare(
      "INSERT INTO workspaces(id,name,kind,created_at) VALUES(?,?,?,?)",
    ).run(ws, ws, kind, time);
    db.prepare("INSERT INTO workspace_members VALUES(?,?,'owner')").run(
      ws,
      owner,
    );
    const order = commercial.execute(owner, "order", {
      workspaceId: ws,
      planId: kind === "family" ? "family-month" : "school-month",
      quantity: 1,
    }) as { orderId: string };
    commercial.settle({
      orderId: order.orderId,
      reference: "pago-" + ws,
      operator: "pruebas",
      currency: "PEN",
      amountMinor: kind === "family" ? 1990 : 12000,
    });
  }
  space("colegio", "school", "titular");
  space("casa", "family", "titular");
  space("otra", "family", "ajeno");
  for (const u of ["uno", "dos"]) {
    db.prepare(
      "INSERT INTO workspace_members VALUES('colegio',?,'teacher')",
    ).run(u);
    db.prepare("INSERT INTO workspace_members VALUES('casa',?,'guardian')").run(
      u,
    );
  }
  function adult(
    user: string,
    ws: string,
    op: string,
    args: Record<string, unknown> = {},
  ) {
    return learning.adult(user, op, {
      ...args,
      workspaceId: ws,
    }) as unknown as {
      id: string;
      code: string;
      profiles: { id: string }[];
      tasks: { attempts: number; understood: number }[];
      assigned: number;
    };
  }
  function child(
    token: string,
    op: string,
    args: Record<string, unknown> = {},
  ) {
    return learning.student(token, op, args) as unknown as {
      studentToken: string;
      tasks: { id: string; title: string }[];
      activity: {
        id: string;
        attempts: number;
        understood: number;
        hint: string | null;
        completedAt: number | null;
      };
    };
  }
  return {
    db,
    adult,
    child,
    advance: (ms: number) => {
      time += ms;
    },
  };
}
const material = {
  title: "El nido de hojas",
  passage:
    "Lila construyó un nido con hojas verdes. Sopló el viento y lo sujetó con ramas.",
  question: "¿Con qué sujetó su nido?",
  choices: ["Con ramas", "Con piedras", "Con flores"],
  correct: 0,
  hint: "Vuelve a la segunda frase.",
  level: "inicial",
  rights: true,
};

test("el docente trabaja solo con sus grupos y la familia reasigna un perfil sin revelar el de otra persona", (t) => {
  const { adult } = fixture(t);
  const { id: groupId } = adult("titular", "colegio", "group", {
    name: "Tortugas",
    course: "Lectura",
    responsible: "uno",
  });
  const { id: profileId } = adult("uno", "colegio", "profile", {
    groupId,
    alias: "Nube",
    level: "fluidez",
  });
  assert.deepEqual(adult("dos", "colegio", "dashboard").profiles, []);
  assert.throws(
    () => adult("dos", "colegio", "assign", { ...material, profileId }),
    { status: 404 },
  );
  assert.throws(() => adult("ajeno", "otra", "entry", { profileId }), {
    status: 404,
  });
  assert.equal(
    adult("uno", "colegio", "assign", { ...material, groupId }).assigned,
    1,
  );
  const { id: newGroup } = adult("dos", "colegio", "group", {
    name: "Lunas",
    course: "Lectura",
  });
  adult("titular", "colegio", "transfer", { profileId, groupId: newGroup });
  assert.throws(() => adult("uno", "colegio", "report", { profileId }), {
    status: 404,
  });
  assert.equal(
    adult("dos", "colegio", "report", { profileId }).tasks.length,
    1,
  );
  const { id: familyId } = adult("titular", "casa", "profile", {
    alias: "Sol",
    level: "inicial",
    responsible: "uno",
  });
  assert.throws(() => adult("dos", "casa", "report", { profileId: familyId }), {
    status: 404,
  });
  adult("titular", "casa", "transfer", {
    profileId: familyId,
    responsible: "dos",
  });
  assert.throws(() => adult("uno", "casa", "report", { profileId: familyId }), {
    status: 404,
  });
  assert.equal(adult("dos", "casa", "dashboard").profiles[0].id, familyId);
});

test("solo el lector asignado puede responder; los reintentos repetidos se cuentan una vez y la solución permanece en el servidor", (t) => {
  const { adult, child } = fixture(t);
  const { id: profileId } = adult("titular", "casa", "profile", {
    alias: "Luna",
    level: "fluidez",
  });
  const { id: other } = adult("titular", "casa", "profile", {
    alias: "Cometa",
    level: "inicial",
  });
  assert.throws(
    () =>
      adult("titular", "casa", "assign", {
        ...material,
        profileId,
        rights: false,
      }),
    { status: 400 },
  );
  assert.throws(
    () =>
      adult("titular", "casa", "assign", {
        ...material,
        profileId,
        passage: "a".repeat(12001),
      }),
    { status: 400 },
  );
  adult("titular", "casa", "assign", { ...material, profileId });
  const enter = (id: string) =>
    child(adult("titular", "casa", "entry", { profileId: id }).code, "enter")
      .studentToken;
  const token = enter(profileId),
    otherToken = enter(other);
  const work = child(token, "student-work");
  assert.equal("correct" in work.activity, false);
  assert.equal(work.activity.hint, null);
  const taskId = work.activity.id;
  assert.throws(
    () => child(otherToken, "submit", { taskId, choice: 0, revision: 0 }),
    { status: 404 },
  );
  child(token, "submit", { taskId, choice: 2, revision: 0 });
  child(token, "submit", { taskId, choice: 2, revision: 0 });
  assert.equal(child(token, "student-work").activity.attempts, 1);
  assert.equal(child(token, "student-work").activity.hint, material.hint);
  child(token, "submit", { taskId, choice: 0, revision: 1 });
  assert.equal(child(token, "student-work").activity.understood, 1);
  assert.equal(
    adult("titular", "casa", "report", { profileId }).tasks[0].attempts,
    2,
  );
});

test("rotación, caducidad de plaza y baja revocan accesos; archivar y restaurar respetan el cupo", (t) => {
  const { db, adult, child, advance } = fixture(t);
  const create = (alias: string) =>
    adult("titular", "casa", "profile", { alias, level: "inicial" }).id;
  const profileId = create("Nube");
  create("Luna");
  create("Sol");
  assert.throws(() => create("Cielo"), { status: 409 });
  const first = adult("titular", "casa", "entry", { profileId }).code;
  const second = adult("titular", "casa", "entry", { profileId }).code;
  assert.throws(() => child(first, "enter"), { status: 401 });
  const token = child(second, "enter").studentToken;
  assert.throws(() => child(second, "enter"), { status: 401 });
  adult("titular", "casa", "archive", { profileId });
  assert.throws(() => child(token, "student-work"), { status: 401 });
  const after = create("Cielo");
  assert.throws(() => adult("titular", "casa", "restore", { profileId }), {
    status: 409,
  });
  adult("titular", "casa", "archive", { profileId: after });
  adult("titular", "casa", "restore", { profileId });
  const expiring = adult("titular", "casa", "entry", { profileId }).code;
  advance(15 * 60_000);
  assert.throws(() => child(expiring, "enter"), { status: 401 });
  const live = child(
    adult("titular", "casa", "entry", { profileId }).code,
    "enter",
  ).studentToken;
  db.prepare(
    "UPDATE workspace_cycles SET ends_at=starts_at+1 WHERE workspace_id='casa'",
  ).run();
  assert.throws(() => child(live, "student-work"), { status: 403 });
  adult("titular", "casa", "archive", { profileId });
  adult("titular", "casa", "delete-profile", { profileId, confirm: true });
  assert.throws(() => adult("titular", "casa", "report", { profileId }), {
    status: 404,
  });
});
