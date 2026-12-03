import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { DatabaseSync } from "node:sqlite";
import {
  createLearning,
  initializeLearning,
  migrateLearningLibrary,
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
    commercial.grantPilot({
      workspaceId: ws,
      seats: kind === "family" ? 3 : 25,
      days: 30,
      reference: "PILOT-" + ws,
      operator: "pruebas",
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
      materialId: string;
      materials: { id: string; title: string }[];
      material: { passage: string };
    };
  }
  function child(
    token: string,
    op: string,
    args: Record<string, unknown> = {},
  ) {
    return learning.student(token, op, args) as unknown as {
      studentToken: string;
      revision: string;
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

test("la biblioteca prepara una vez, reutiliza por destinatario y mantiene privadas las colecciones de adultos", (t) => {
  const { db, adult } = fixture(t);
  const ws = "colegio";
  const groupId = adult("uno", ws, "group", {
    name: "Lectores",
    course: "Lengua",
  }).id;
  const p1 = adult("uno", ws, "profile", {
    groupId,
    alias: "Pez",
    level: "inicial",
  }).id;
  const p2 = adult("uno", ws, "profile", {
    groupId,
    alias: "Mar",
    level: "fluidez",
  }).id;
  const { materialId } = adult("uno", ws, "save-material", material);
  assert.equal(
    adult("uno", ws, "save-material", material).materialId,
    materialId,
  );
  assert.deepEqual(adult("dos", ws, "dashboard").materials, []);
  assert.equal(
    adult("titular", ws, "material", { materialId }).material.passage,
    material.passage,
  );
  assert.throws(() => adult("ajeno", "otra", "material", { materialId }), {
    status: 404,
  });
  assert.throws(
    () => adult("dos", ws, "withdraw-material", { materialId, confirm: true }),
    { status: 404 },
  );
  assert.throws(() => adult("dos", ws, "material", { materialId }), {
    status: 404,
  });
  assert.throws(
    () =>
      adult("uno", ws, "reuse-material", {
        materialId,
        profileId: p1,
        rights: false,
      }),
    { status: 400 },
  );
  assert.equal(
    adult("uno", ws, "reuse-material", {
      materialId,
      profileId: p1,
      rights: true,
    }).assigned,
    1,
  );
  assert.equal(
    adult("uno", ws, "reuse-material", { materialId, groupId, rights: true })
      .assigned,
    1,
  );
  assert.equal(
    adult("uno", ws, "assign", { ...material, profileId: p2 }).assigned,
    0,
  );
  assert.equal(
    db.prepare("SELECT count(*) n FROM learning_materials").get()?.n,
    1,
  );
  assert.equal(db.prepare("SELECT count(*) n FROM learning_tasks").get()?.n, 2);
  const familyId = adult("uno", "casa", "save-material", material).materialId;
  assert.notEqual(familyId, materialId);
  assert.throws(
    () => adult("dos", "casa", "material", { materialId: familyId }),
    { status: 404 },
  );
});

test("retirar oculta el material incluso mediante su enlace antiguo y la última asignación pendiente, preservando únicamente resultados terminados", (t) => {
  const { db, adult, child } = fixture(t);
  const ws = "casa";
  const a = adult("titular", ws, "profile", {
    alias: "Luna",
    level: "inicial",
  }).id;
  const b = adult("titular", ws, "profile", {
    alias: "Nube",
    level: "fluidez",
  }).id;
  const { materialId } = adult("titular", ws, "assign", {
    ...material,
    profileId: a,
  });
  adult("titular", ws, "reuse-material", {
    materialId,
    profileId: b,
    rights: true,
  });
  const enter = (id: string) =>
    child(adult("titular", ws, "entry", { profileId: id }).code, "enter")
      .studentToken;
  const ta = enter(a),
    tb = enter(b);
  const before = child(ta, "student-work");
  const pending = child(tb, "student-work");
  child(ta, "submit", { taskId: before.activity.id, choice: 0, revision: 0 });
  child(tb, "submit", { taskId: pending.activity.id, choice: 1, revision: 0 });
  assert.throws(
    () => adult("titular", ws, "withdraw-material", { materialId }),
    { status: 400 },
  );
  adult("titular", ws, "withdraw-material", { materialId, confirm: true });
  assert.deepEqual(child(ta, "student-work").tasks, []);
  assert.deepEqual(child(tb, "student-work").tasks, []);
  assert.notEqual(
    child(ta, "student-work", { checkOnly: true }).revision,
    before.revision,
  );
  assert.throws(
    () => child(ta, "student-work", { taskId: before.activity.id }),
    { status: 404 },
  );
  assert.throws(
    () =>
      child(tb, "submit", {
        taskId: pending.activity.id,
        choice: 0,
        revision: 1,
      }),
    { status: 404 },
  );
  assert.throws(
    () =>
      adult("titular", ws, "reuse-material", {
        materialId,
        profileId: a,
        rights: true,
      }),
    { status: 404 },
  );
  const report = adult("titular", ws, "report", { profileId: a });
  assert.equal(report.tasks[0].understood, 1);
  assert.deepEqual(adult("titular", ws, "report", { profileId: b }).tasks, []);
  const saved = db
    .prepare(
      "SELECT title,passage,question,choices,hint FROM learning_materials WHERE id=?",
    )
    .get(materialId);
  assert.deepEqual(
    { ...saved },
    {
      title: "Lectura retirada",
      passage: "",
      question: "",
      choices: "[]",
      hint: "",
    },
  );
});

test("la baja del último lector conserva el material del adulto y el vencimiento del piloto permite retirarlo", (t) => {
  const { db, adult, advance } = fixture(t);
  const ws = "casa";
  const { id: profileId } = adult("uno", ws, "profile", {
    alias: "Pino",
    level: "inicial",
  });
  const { materialId } = adult("uno", ws, "assign", { ...material, profileId });
  adult("titular", ws, "archive", { profileId });
  adult("titular", ws, "delete-profile", { profileId, confirm: true });
  assert.equal(
    adult("uno", ws, "material", { materialId }).material.passage,
    material.passage,
  );
  assert.equal(db.prepare("SELECT count(*) n FROM learning_tasks").get()?.n, 0);
  advance(30 * 86_400_000);
  assert.throws(() => adult("uno", ws, "save-material", material), {
    status: 403,
  });
  adult("uno", ws, "withdraw-material", { materialId, confirm: true });
  assert.equal(
    db.prepare("SELECT count(*) n FROM learning_materials").get()?.n,
    0,
  );
});

test("la biblioteca migra filas v2 sin inventar autoría y mantiene su progreso tras la reapertura", (t) => {
  const { db, adult, child } = fixture(t);
  const ws = "casa";
  const p = adult("uno", ws, "profile", { alias: "Pino", level: "inicial" }).id;
  const { materialId } = adult("uno", ws, "assign", {
    ...material,
    profileId: p,
  });
  const token = child(
    adult("uno", ws, "entry", { profileId: p }).code,
    "enter",
  ).studentToken;
  const taskId = child(token, "student-work").activity.id;
  child(token, "submit", { taskId, choice: 0, revision: 0 });
  // Reproduce the deployed v2 learning schema with its actual material, task and live session.
  db.exec(`DROP INDEX learn_library_scope; DROP INDEX learn_library_content; DROP INDEX learn_task_material_profile;
    ALTER TABLE learning_materials DROP COLUMN author; ALTER TABLE learning_materials DROP COLUMN withdrawn_at;
    ALTER TABLE learning_materials DROP COLUMN fingerprint;`);
  migrateLearningLibrary(db);
  migrateLearningLibrary(db);
  assert.equal(child(token, "student-work", { taskId }).activity.understood, 1);
  assert.deepEqual(adult("uno", ws, "dashboard").materials, []);
  assert.equal(adult("titular", ws, "dashboard").materials[0].id, materialId);
  assert.equal(
    adult("titular", ws, "material", { materialId }).material.passage,
    material.passage,
  );
  assert.equal(
    adult("titular", ws, "reuse-material", {
      materialId,
      profileId: p,
      rights: true,
    }).assigned,
    0,
  );
});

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
  const { adult, child, advance } = fixture(t);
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
  advance(30 * 86_400_000 - 15 * 60_000 - 1_000);
  const live = child(
    adult("titular", "casa", "entry", { profileId }).code,
    "enter",
  ).studentToken;
  advance(1_001);
  assert.throws(() => child(live, "student-work"), { status: 403 });
  adult("titular", "casa", "archive", { profileId });
  adult("titular", "casa", "delete-profile", { profileId, confirm: true });
  assert.throws(() => adult("titular", "casa", "report", { profileId }), {
    status: 404,
  });
});
