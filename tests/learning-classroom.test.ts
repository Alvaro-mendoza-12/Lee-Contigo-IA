import { initializePlanUsage } from "../servidor-cuentas/plan-usage.mjs";
import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { DatabaseSync } from "node:sqlite";
import { randomUUID } from "node:crypto";
import {
  createLearning,
  initializeLearning,
  migrateLearningLibrary,
} from "../servidor-cuentas/learning.mjs";
import {
  createWorkspaces,
  initializeWorkspaces,
} from "../servidor-cuentas/workspaces.mjs";
import { readingWeek } from "../servidor-cuentas/weekly-reading.mjs";
import {
  classroomBookMaxPages,
  paginateClassroomBook,
} from "../servidor-cuentas/classroom-book.mjs";
import type { WorkshopAssignment } from "../lib/learning.ts";
import type { WeeklyReport } from "../lib/weekly-plan.ts";

function fixture(t: TestContext, initialTime = Date.now()) {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  db.exec(
    "PRAGMA foreign_keys=ON; CREATE TABLE accounts(id TEXT PRIMARY KEY,email TEXT UNIQUE); CREATE TABLE rate_limits(bucket TEXT PRIMARY KEY, attempts INTEGER, until_ms INTEGER)",
  );
  initializeWorkspaces(db);
  initializePlanUsage(db);
  initializeLearning(db);
  const users = ["titular", "uno", "dos", "ajeno"];
  for (const user of users)
    db.prepare("INSERT INTO accounts VALUES(?,?)").run(
      user,
      user + "@example.test",
    );
  let time = initialTime;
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
      ...(op === "profile" ? { synthetic: true } : {}),
      ...args,
      workspaceId: ws,
    }) as unknown as {
      id: string;
      code: string;
      profiles: { id: string; finished?: number; booksFinished?: number }[];
      tasks: { attempts: number; understood: number | null; format?: "book"; completedAt?: number | null }[];
      assigned: number;
      materialId: string;
      materials: { id: string; title: string }[];
      material: { passage: string; format?: "book" };
      weeks: { alone: number; hinted: number; review: number; books?: number }[];
      workshopAssignments: WorkshopAssignment[];
      workshopEvidence: NonNullable<WeeklyReport["workshopEvidence"]>;
      workshopObservations: { stage: string; variant: string; skill: string; support: string; observedAt: number }[];
      workshopGroup: WeeklyReport["workshopGroup"];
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
      tasks: { id: string; title: string; format?: "book" }[];
      workshopAssignments: WorkshopAssignment[];
      completedAt: number | null;
      activity: {
        id: string;
        attempts: number;
        understood: number | null;
        hint: string | null;
        completedAt: number | null;
      };
    };
  }
  return {
    db,
    commercial,
    space,
    adult,
    child,
    advance: (ms: number) => {
      time += ms;
    },
  };
}

test("el docente asigna a su grupo, y solo el lector correspondiente puede marcar la práctica", (t) => {
  const { db, adult, child, advance } = fixture(t);
  const groupId = adult("titular", "colegio", "group", {
    name: "Taller Norte", course: "Lectura", responsible: "uno",
  }).id;
  const profileId = adult("titular", "colegio", "profile", { alias: "Ceibo", level: "fluidez", groupId }).id;
  const second = adult("titular", "colegio", "profile", { alias: "Nube", level: "inicial", groupId }).id;
  const entry = (id: string) => child(adult("uno", "colegio", "entry", { profileId: id }).code, "enter").studentToken;
  const token = entry(profileId);
  const other = entry(second);
  const before = child(token, "student-work", { checkOnly: true }).revision;
  const input = { profileId, variant: "nuevo", target: "group", stage: "fluidez", groupId };
  const assign = (variant: string) => adult("uno", "colegio", "workshop-assign", { ...input, variant });
  assert.throws(() => adult("dos", "colegio", "workshop-assign", input), /not_found/);
  assert.throws(() => adult("uno", "colegio", "workshop-assign", { ...input, stage: "inicial" }), /workshop_scope_changed/);
  assert.throws(() => adult("uno", "colegio", "workshop-assign", { ...input, groupId: "anterior" }), /workshop_scope_changed/);
  assert.throws(() => assign("inventado"), /invalid_input/);
  assert.equal(assign("nuevo").assigned, 2);
  const work = child(token, "student-work");
  const [activity] = work.workshopAssignments;
  assert.equal(activity.stage, "fluidez");
  assert.equal(activity.variant, "nuevo");
  assert.notEqual(work.revision, before);
  assert.equal(child(other, "student-work").workshopAssignments[0].stage, "fluidez");
  const ref = { assignmentId: activity.id };
  assert.throws(() => child(other, "workshop-open", ref), /not_found/);
  assert.throws(() => child(other, "workshop-complete", ref), /not_found/);
  assert.equal(child(token, "workshop-open", ref).completedAt, null);
  const finish = child(token, "workshop-complete", ref).completedAt;
  assert.equal(typeof finish, "number");
  advance(6000);
  assert.equal(child(token, "workshop-complete", ref).completedAt, finish);
  assert.equal(assign("nuevo").assigned, 0);
  assert.notEqual(child(token, "student-work", { checkOnly: true }).revision, work.revision);
  const report = adult("uno", "colegio", "weekly-report", { profileId });
  assert.equal(report.workshopAssignments[0].completedAt, finish);
  assert.deepEqual(report.workshopGroup?.progress.map(row => ({ ...row })), [
    { stage: "fluidez", variant: "nuevo", assigned: 2, completed: 1 },
  ]);
  assert.throws(() => adult("dos", "colegio", "weekly-report", { profileId }), /not_found/);
  db.exec("UPDATE weekly_workspace_usage SET assigned=149 WHERE workspace_id='colegio'");
  assert.throws(() => assign("primera"), /assignment_quota/);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM workshop_assignments").get()?.n, 2);
});

test("cada docente registra y consulta las observaciones del taller solo en su grupo", (t) => {
  const at = Date.parse("2026-12-04T16:00:00Z");
  const { adult } = fixture(t, at);
  const group = adult("titular", "colegio", "group", {
    name: "Grupo de práctica",
    course: "Lectura",
    responsible: "uno",
  }).id;
  const { id: profileId } = adult("titular", "colegio", "profile", {
    groupId: group,
    alias: "Ceibo",
    level: "fluidez",
  });
  const input = {
    profileId, weekId: readingWeek(at).id, part: "observation",
    skill: "problemas", support: "en_proceso",
  };
  assert.throws(() => adult("dos", "colegio", "weekly-report", { profileId }), /not_found/);
  assert.throws(() => adult("dos", "colegio", "weekly-save", input), /not_found/);
  assert.throws(() => adult("uno", "colegio", "weekly-save", {
    ...input, support: "nota",
  }), /invalid_input/);
  adult("uno", "colegio", "weekly-save", input);
  adult("uno", "colegio", "weekly-save", { ...input, skill: "escritura", support: "juntos" });
  adult("uno", "colegio", "weekly-save", { ...input, support: "independiente" });
  const report = () => adult("uno", "colegio", "weekly-report", { profileId }) as unknown as {
    weeks: { observations: { skill: string; support: string }[] }[];
  };
  assert.deepEqual(report().weeks[0].observations, [
    { skill: "escritura", support: "juntos" },
    { skill: "problemas", support: "independiente" },
  ]);
  adult("uno", "colegio", "weekly-save", { ...input, skill: "escritura", support: null });
  assert.deepEqual(report().weeks[0].observations, [
    { skill: "problemas", support: "independiente" },
  ]);
});

test("las observaciones siguen el texto completado y respetan el alcance del docente y los cambios simultáneos", (t) => {
  const { db, adult, child, advance } = fixture(t);
  const groupId = adult("titular", "colegio", "group", {
    name: "Taller Sur", course: "Lectura", responsible: "uno",
  }).id;
  const profileId = adult("titular", "colegio", "profile", { alias: "Cedro", level: "inicial", groupId }).id;
  const other = adult("titular", "colegio", "profile", { alias: "Nogal", level: "inicial", groupId }).id;
  const weekly = () => adult("uno", "colegio", "weekly-report", { profileId });
  for (const variant of ["primera", "nuevo"]) {
    adult("uno", "colegio", "workshop-assign", { profileId, target: "profile", stage: "inicial", variant });
  }
  const first = weekly().workshopAssignments.find(({ variant }) => variant === "primera")!;
  const later = weekly().workshopAssignments.find(({ variant }) => variant === "nuevo")!;
  const token = child(adult("uno", "colegio", "entry", { profileId }).code, "enter").studentToken;
  const writing = { skill: "writing", support: "juntos", previous: null };
  const mark = (user: string, assignmentId: string, changes: unknown[], reader = profileId) =>
    adult(user, "colegio", "workshop-observe", { profileId: reader, assignmentId, changes });
  assert.throws(() => mark("uno", first.id, [writing]), /workshop_unfinished/);
  child(token, "workshop-complete", { assignmentId: first.id });
  assert.throws(() => mark("dos", first.id, [writing]), /not_found/);
  assert.throws(() => mark("uno", first.id, [writing], other), /not_found/);
  assert.throws(() => mark("uno", first.id, [writing, writing]), /invalid_input/);
  assert.throws(() => mark("uno", first.id, [{ ...writing, support: "nota" }]), /invalid_input/);
  mark("uno", first.id, [writing]);
  const before = adult("titular", "colegio", "export-profile", { profileId }).workshopObservations;
  advance(5000);
  mark("uno", first.id, [writing]);
  assert.deepEqual(adult("titular", "colegio", "export-profile", { profileId }).workshopObservations, before);
  assert.throws(() => mark("titular", first.id, [
    { skill: "spelling", support: "en_proceso", previous: null },
    { ...writing, support: "independiente" },
  ]), /workshop_observation_changed/);
  assert.equal(weekly().workshopEvidence.length, 1);
  child(token, "workshop-complete", { assignmentId: later.id });
  mark("uno", later.id, [{ ...writing, support: "independiente" }]);
  const exported = adult("titular", "colegio", "export-profile", { profileId }).workshopObservations;
  assert.deepEqual(exported.map(({ variant, support }) => [variant, support]).sort(), [
    ["nuevo", "independiente"], ["primera", "juntos"],
  ]);
  assert.equal(Object.hasOwn(child(token, "student-work"), "workshopEvidence"), false);
  assert.equal(Object.hasOwn(child(token, "workshop-open", { assignmentId: first.id }), "observations"), false);
  mark("uno", first.id, [{ ...writing, support: null, previous: "juntos" }]);
  assert.deepEqual(weekly().workshopEvidence.map(({ assignmentId }) => assignmentId), [later.id]);
  adult("titular", "colegio", "archive", { profileId });
  assert.throws(() => mark("titular", first.id, [writing]), /read_only/);
  adult("titular", "colegio", "delete-profile", { profileId, confirm: true });
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM workshop_observations").get()?.n, 0);
});
for (const transition of ["revocation", "suspension", "expiry"]) {
  test(
    "las invitaciones y accesos infantiles anteriores no reviven después de " +
      transition,
    (t) => {
      const { adult, child, commercial, advance } = fixture(t);
      const workspaceId = "casa";
      const a = adult("titular", workspaceId, "profile", {
        alias: "Nube",
        level: "inicial",
      }).id;
      const b = adult("titular", workspaceId, "profile", {
        alias: "Cielo",
        level: "inicial",
      }).id;
      const original = commercial.license(workspaceId);
      if (transition === "expiry") advance(30 * 86_400_000 - 1000);
      const invite = commercial.execute("titular", "invite", {
        workspaceId,
        email: "ajeno@example.test",
        role: "guardian",
      });
      const code = adult("titular", workspaceId, "entry", {
        profileId: a,
      }).code;
      const token = child(
        adult("titular", workspaceId, "entry", { profileId: b }).code,
        "enter",
      ).studentToken;
      const renewed = {
        workspaceId,
        reference: "NUEVO",
        days: 7,
        seats: 3,
        operator: "CONTROL",
      };
      if (transition === "suspension") {
        commercial.setSuspension(workspaceId, true, "CONTROL");
      } else if (transition === "revocation") {
        commercial.revokePilot({
          workspaceId,
          reference: "PILOT-CASA",
          operator: "CONTROL",
        });
      } else {
        assert.equal(invite.expiresAt, original.endsAt);
        advance(1000);
      }
      assert.equal(commercial.license(workspaceId).active, false);
      const assertClosed = () => {
        assert.throws(
          () => commercial.execute("ajeno", "accept", { code: invite.code }),
          /invalid_code/,
        );
        assert.throws(() => child(code, "enter"), /invalid_credentials/);
        assert.throws(
          () => child(token, "student-work"),
          /invalid_credentials/,
        );
      };
      assertClosed();
      if (transition === "suspension")
        commercial.setSuspension(workspaceId, false, "CONTROL");
      else commercial.grantPilot(renewed);
      assertClosed();
      assert.equal(commercial.license(workspaceId).used, 2);
      assert.equal(commercial.license("otra").active, transition !== "expiry");
      assert.ok(
        child(
          adult("titular", workspaceId, "entry", { profileId: a }).code,
          "enter",
        ).studentToken,
      );
      const fresh = commercial.execute("titular", "invite", {
        workspaceId,
        email: "ajeno@example.test",
        role: "guardian",
      });
      assert.equal(
        commercial.execute("ajeno", "accept", { code: fresh.code }).workspaceId,
        workspaceId,
      );
    },
  );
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

test("una docente de dos colegios mantiene separados grupos, expedientes, materiales y sesiones", (t) => {
  const { adult, child, commercial, space } = fixture(t);
  const secondSchool = "colegio-dos";
  space(secondSchool, "school", "ajeno");
  const invite = commercial.execute("ajeno", "invite", {
    workspaceId: secondSchool,
    email: "uno@example.test",
    role: "teacher",
  });
  commercial.execute("uno", "accept", { code: invite.code });
  const activity = (ws: string, alias: string) => {
    const groupId = adult("uno", ws, "group", {
      name: "Aula",
      course: "Lectura",
    }).id;
    const profileId = adult("uno", ws, "profile", {
      alias,
      level: "fluidez",
      groupId,
    }).id;
    const materialId = adult("uno", ws, "assign", {
      ...material,
      title: alias,
      groupId,
    }).materialId;
    const token = child(
      adult("uno", ws, "entry", { profileId }).code,
      "enter",
    ).studentToken;
    const taskId = child(token, "student-work").activity.id;
    return { groupId, profileId, materialId, token, taskId };
  };
  const first = activity("colegio", "Ceiba"),
    second = activity(secondSchool, "Pino");
  for (const [ws, local, other] of [
    ["colegio", first, second],
    [secondSchool, second, first],
  ] as const) {
    assert.deepEqual(
      adult("uno", ws, "dashboard").profiles.map((p) => p.id),
      [local.profileId],
    );
    for (const operation of ["report", "weekly-report", "entry"]) {
      assert.throws(
        () => adult("uno", ws, operation, { profileId: other.profileId }),
        { status: 404 },
      );
    }
    assert.throws(
      () => adult("uno", ws, "material", { materialId: other.materialId }),
      { status: 404 },
    );
    assert.throws(
      () =>
        adult("uno", ws, "reuse-material", {
          materialId: local.materialId,
          groupId: other.groupId,
          rights: true,
        }),
      { status: 404 },
    );
    assert.throws(
      () =>
        child(local.token, "submit", {
          taskId: other.taskId,
          choice: 0,
          revision: 0,
        }),
      { status: 404 },
    );
    assert.equal(child(local.token, "student-work").activity.attempts, 0);
    assert.equal(commercial.license(ws).used, 1);
  }
});

test("los derechos de un lector se limitan al titular y la revisión no convierte perfiles antiguos en expedientes reales", (t) => {
  const { db, adult, child } = fixture(t);
  for (const synthetic of [false, undefined, "true"]) {
    assert.throws(
      () =>
        adult("titular", "casa", "profile", {
          alias: "Muestra",
          level: "fluidez",
          synthetic,
        }),
      /synthetic_required/,
    );
  }
  const p = adult("titular", "casa", "profile", {
    alias: "Nube",
    level: "fluidez",
  }).id;
  adult("titular", "casa", "assign", { profileId: p, ...material });
  const code = adult("titular", "casa", "entry", { profileId: p }).code;
  const token = child(code, "enter").studentToken;
  db.prepare(
    "UPDATE learning_profiles SET synthetic_declared_at=NULL,synthetic_declared_by=NULL WHERE id=?",
  ).run(p);
  assert.throws(() => child(token, "student-work"), /invalid_credentials/);
  assert.throws(
    () => adult("titular", "casa", "entry", { profileId: p }),
    /synthetic_required/,
  );
  assert.throws(
    () =>
      adult("uno", "casa", "confirm-synthetic", {
        profileId: p,
        synthetic: true,
      }),
    /forbidden/,
  );
  adult("titular", "casa", "confirm-synthetic", {
    profileId: p,
    synthetic: true,
  });
  assert.throws(() => child(token, "student-work"), /invalid_credentials/);
  adult("titular", "casa", "rectify-alias", { profileId: p, alias: "Sol" });
  const first = child(
    adult("titular", "casa", "entry", { profileId: p }).code,
    "enter",
  ).studentToken;
  child(first, "submit", {
    taskId: child(first, "student-work").activity.id,
    revision: 0,
    choice: 0,
  });
  db.prepare("INSERT INTO reading_week_targets VALUES(?,?,?)").run(
    p,
    "2025-01-06",
    3,
  );
  db.prepare("INSERT INTO reading_week_observations VALUES(?,?,?,?)").run(
    p,
    "2025-01-06",
    "evidencia",
    "juntos",
  );
  const snapshot = adult("titular", "casa", "export-profile", {
    profileId: p,
  }) as unknown as {
    profile: { alias: string };
    activities: { understood: number; answers: { first: string; retry: string | null } }[];
    goals: { week: string }[];
    observations: { support: string }[];
  };
  assert.equal(snapshot.profile.alias, "Sol");
  assert.equal(snapshot.activities[0].understood, 1);
  assert.equal(snapshot.activities[0].answers.first, material.choices[0]);
  assert.equal(snapshot.activities[0].answers.retry, null);
  assert.equal(snapshot.goals[0].week, "2025-01-06");
  assert.equal(snapshot.observations[0].support, "juntos");
  for (const operation of [
    "export-profile",
    "rectify-alias",
    "delete-profile",
  ]) {
    assert.throws(
      () =>
        adult("ajeno", "otra", operation, {
          profileId: p,
          alias: "Otro",
          confirm: true,
        }),
      /not_found/,
    );
    assert.throws(
      () =>
        adult("uno", "casa", operation, {
          profileId: p,
          alias: "Otro",
          confirm: true,
        }),
      /forbidden|not_found/,
    );
  }
  adult("titular", "casa", "archive", { profileId: p });
  adult("titular", "casa", "delete-profile", { profileId: p, confirm: true });
  assert.throws(
    () => adult("titular", "casa", "export-profile", { profileId: p }),
    /not_found/,
  );
  assert.throws(() => child(first, "student-work"), /invalid_credentials/);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM reading_task_answers").get()?.n, 0);
  for (const table of [
    "learning_tasks",
    "reading_week_targets",
    "reading_week_observations",
  ])
    assert.equal(
      db
        .prepare("SELECT COUNT(*) AS n FROM " + table + " WHERE profile_id=?")
        .get(p)?.n,
      0,
    );
});

test("reintentar altas con el mismo identificador conserva una sola plaza y un solo grupo", (t) => {
  const { adult, db } = fixture(t);
  const groupInput = {
    name: "Patio",
    course: "Lengua",
    creationId: randomUUID(),
  };
  const groupId = adult("uno", "colegio", "group", groupInput).id;
  assert.equal(adult("uno", "colegio", "group", groupInput).id, groupId);
  assert.throws(
    () => adult("uno", "colegio", "group", { ...groupInput, name: "Otro" }),
    { status: 409 },
  );
  const input = { alias: "Pino", level: "inicial", creationId: randomUUID() };
  const profileId = adult("titular", "casa", "profile", input).id;
  for (const alias of ["Luna", "Nube"])
    adult("titular", "casa", "profile", { alias, level: "fluidez" });
  assert.equal(adult("titular", "casa", "profile", input).id, profileId);
  assert.throws(
    () => adult("titular", "casa", "profile", { ...input, alias: "Otro" }),
    { status: 409 },
  );
  assert.notEqual(adult("ajeno", "otra", "profile", input).id, profileId);
  assert.equal(
    db
      .prepare(
        "SELECT count(*) n FROM learning_profiles WHERE workspace_id='casa'",
      )
      .get()?.n,
    3,
  );
});

test("cambiar el docente conserva grupo y resultados, invalida sus códigos y respeta las otras instituciones", (t) => {
  const { adult, child, commercial } = fixture(t),
    ws = "colegio";
  const groupId = adult("uno", ws, "group", {
    name: "Patio",
    course: "Lengua",
  }).id;
  const profileId = adult("uno", ws, "profile", {
    alias: "Luna",
    level: "inicial",
    groupId,
  }).id;
  const pending = adult("uno", ws, "profile", {
    alias: "Pino",
    level: "inicial",
    groupId,
  }).id;
  const { materialId } = adult("uno", ws, "assign", { ...material, groupId });
  const token = child(
    adult("uno", ws, "entry", { profileId }).code,
    "enter",
  ).studentToken;
  const code = adult("uno", ws, "entry", { profileId: pending }).code;
  const task = child(token, "student-work").activity.id;
  child(token, "submit", { choice: 1, revision: 0, taskId: task });
  const update = {
    groupId,
    name: "Limonero",
    course: "Lectura",
    responsible: "dos",
  };
  assert.throws(() => adult("uno", ws, "update-group", update), {
    status: 403,
  });
  assert.throws(() => adult("dos", ws, "update-group", update), {
    status: 404,
  });
  assert.throws(
    () =>
      adult("titular", ws, "update-group", { ...update, responsible: "ajeno" }),
    { status: 403 },
  );
  adult("titular", ws, "update-group", update);
  assert.throws(() => child(token, "student-work"), { status: 401 });
  assert.throws(() => child(code, "enter"), { status: 401 });
  assert.throws(() => adult("uno", ws, "report", { profileId }), {
    status: 404,
  });
  assert.equal(adult("dos", ws, "report", { profileId }).tasks[0].attempts, 1);
  const newToken = child(
    adult("dos", ws, "entry", { profileId }).code,
    "enter",
  ).studentToken;
  adult("titular", ws, "update-group", update);
  assert.equal(child(newToken, "student-work").activity.id, task);
  child(newToken, "submit", { choice: 0, revision: 1, taskId: task });
  commercial.execute("titular", "remove-member", {
    workspaceId: ws,
    subject: "uno",
  });
  assert.throws(() => adult("uno", ws, "dashboard"), { status: 403 });
  const invite = commercial.execute("titular", "invite", {
    workspaceId: ws,
    role: "teacher",
    email: "uno@example.test",
  });
  commercial.execute("uno", "accept", { code: invite.code });
  assert.equal(adult("uno", ws, "dashboard").profiles.length, 0);
  assert.throws(() => adult("uno", ws, "material", { materialId }), {
    status: 404,
  });
  assert.equal(
    adult("titular", ws, "material", { materialId }).material.passage,
    material.passage,
  );
  assert.equal(
    adult("dos", ws, "report", { profileId }).tasks[0].understood,
    1,
  );
});

test("la transferencia del titular y la baja de cuenta cierran credenciales infantiles antiguas sin borrar trabajos", (t) => {
  const { db, adult, child, commercial } = fixture(t),
    ws = "colegio";
  const groupId = adult("dos", ws, "group", {
    name: "Patio",
    course: "Lengua",
  }).id;
  const profileId = adult("dos", ws, "profile", {
    alias: "Nube",
    level: "fluidez",
    groupId,
  }).id;
  adult("dos", ws, "assign", { ...material, profileId });
  const token = child(
    adult("titular", ws, "entry", { profileId }).code,
    "enter",
  ).studentToken;
  const taskId = child(token, "student-work").activity.id;
  child(token, "submit", { taskId, choice: 0, revision: 0 });
  const invitation = commercial.execute("titular", "invite", {
    workspaceId: ws,
    email: "ajeno@example.test",
    role: "teacher",
  });
  const other = adult("titular", "casa", "profile", {
    alias: "Sol",
    level: "inicial",
  }).id;
  const homeToken = child(
    adult("titular", "casa", "entry", { profileId: other }).code,
    "enter",
  ).studentToken;
  commercial.transferOwner(ws, "uno@example.test", "operador-ficticio");
  assert.throws(() => child(token, "student-work"), { status: 401 });
  assert.throws(
    () => commercial.execute("ajeno", "accept", { code: invitation.code }),
    { status: 400 },
  );
  assert.throws(() => adult("titular", ws, "report", { profileId }), {
    status: 404,
  });
  assert.equal(
    adult("uno", ws, "report", { profileId }).tasks[0].understood,
    1,
  );
  assert.equal(child(homeToken, "student-work").tasks.length, 0);
  const teacherToken = child(
    adult("dos", ws, "entry", { profileId }).code,
    "enter",
  ).studentToken;
  commercial.forget("dos@example.test", "dos");
  db.prepare("DELETE FROM accounts WHERE id=?").run("dos");
  assert.throws(() => child(teacherToken, "student-work"), { status: 401 });
  assert.equal(
    adult("uno", ws, "report", { profileId }).tasks[0].understood,
    1,
  );
});

test("al volver después de recibir otra lectura se retoma la que tenía un intento y su pista", (t) => {
  const { adult, child } = fixture(t);
  const profileId = adult("titular", "casa", "profile", {
    alias: "Río",
    level: "fluidez",
  }).id;
  adult("titular", "casa", "assign", { ...material, profileId });
  const enter = () =>
    child(adult("titular", "casa", "entry", { profileId }).code, "enter")
      .studentToken;
  const first = enter(),
    taskId = child(first, "student-work").activity.id;
  child(first, "submit", { taskId, choice: 1, revision: 0 });
  adult("titular", "casa", "assign", {
    ...material,
    title: "Lectura nueva",
    profileId,
  });
  const resumed = enter(),
    work = child(resumed, "student-work");
  assert.equal(work.activity.id, taskId);
  assert.equal(work.activity.hint, material.hint);
  child(resumed, "submit", { taskId, choice: 0, revision: 1 });
  assert.notEqual(child(resumed, "student-work").activity.id, taskId);
});

test("la sonda del lector cambia con el avance y las metas visibles, y conserva la revisión cuando solo avanza el reloj", (t) => {
  const { adult, child, advance } = fixture(
    t,
    Date.parse("2026-12-14T04:55:00Z"),
  );
  const enterReader = () => {
    const profileId = adult("titular", "casa", "profile", {
      alias: "Río",
      level: "fluidez",
    }).id;
    const code = adult("titular", "casa", "entry", { profileId }).code;
    return { profileId, token: child(code, "enter").studentToken };
  };
  const { profileId, token } = enterReader();
  const secondReader = enterReader();
  const observe = (): string => {
    const revision = child(token, "student-work").revision;
    assert.deepEqual(child(token, "student-work", { checkOnly: true }), {
      revision,
    });
    return revision;
  };

  let previous = observe();
  assert.notEqual(
    previous,
    child(secondReader.token, "student-work", { checkOnly: true }).revision,
  );
  advance(60_000);
  assert.equal(observe(), previous);

  const expectChange = () => {
    const revision = observe();
    assert.notEqual(revision, previous);
    previous = revision;
  };
  adult("titular", "casa", "rectify-alias", { profileId, alias: "Lago" });
  expectChange();
  adult("titular", "casa", "level", { profileId, level: "interpretacion" });
  expectChange();
  adult("titular", "casa", "weekly-save", {
    profileId,
    weekId: "2026-12-07",
    part: "target",
    target: 2,
  });
  expectChange();
  adult("titular", "casa", "assign", { ...material, profileId });
  expectChange();

  const taskId = child(token, "student-work").activity.id;
  const firstTry = { taskId, choice: 1, revision: 0 };
  child(token, "submit", firstTry);
  expectChange();
  child(token, "submit", firstTry);
  assert.equal(observe(), previous);
  child(token, "submit", { taskId, choice: 0, revision: 1 });
  expectChange();
  advance(60_000);
  assert.equal(observe(), previous);
  advance(3 * 60_000);
  expectChange();
});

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
  assert.throws(() => child(live, "student-work"), { status: 401 });
  adult("titular", "casa", "archive", { profileId });
  adult("titular", "casa", "delete-profile", { profileId, confirm: true });
  assert.throws(() => adult("titular", "casa", "report", { profileId }), {
    status: 404,
  });
});

test("el libro del aula tiene un máximo de quince páginas y conserva el texto", () => {
  const passage = "El árbol 🌳 da sombra.\r\n\r\n".repeat(365).trim();
  const pages = paginateClassroomBook(passage);
  assert.equal(pages.length, classroomBookMaxPages);
  const normalize = (value: string) => value.replace(/\s+/gu, " ").trim();
  assert.equal(normalize(pages.join(" ")), normalize(passage));
  assert.ok(pages.every((page) => !/^[\uDC00-\uDFFF]|[\uD800-\uDBFF]$/u.test(page)));
});

test("el colegio publica un libro privado y distingue leerlo de resolver una pregunta", (t) => {
  const { db, adult, child, advance } = fixture(t);
  const ws = "colegio";
  const group = (name: string, responsible: string) =>
    adult("titular", ws, "group", { name, course: "Lectura", responsible }).id;
  const firstGroup = group("Sauces", "uno");
  const secondGroup = group("Pinos", "dos");
  const reader = (alias: string, groupId: string) =>
    adult("titular", ws, "profile", { alias, groupId, level: "fluidez" }).id;
  const first = reader("Viento", firstGroup);
  const classmate = reader("Laguna", firstGroup);
  const other = reader("Nube", secondGroup);
  const login = (teacher: string, profileId: string) =>
    child(adult(teacher, ws, "entry", { profileId }).code, "enter").studentToken;
  const student = login("uno", first);
  const peer = login("uno", classmate);
  const outsider = login("dos", other);

  const passage = "Al salir del huerto, Inés encontró un sendero cubierto de hojas.\n\nSiguió las huellas hasta su casa.";
  const input = { format: "book", title: "Camino del huerto", passage, level: "fluidez", rights: true };
  assert.throws(
    () => adult("titular", ws, "save-material", { ...input, rights: false }),
    /rights_required/,
  );
  assert.throws(
    () => adult("titular", ws, "save-material", { ...input, passage: "Bosque. ".repeat(1400) }),
    /book_too_long/,
  );
  assert.throws(() => adult("titular", "casa", "save-material", input), /forbidden/);
  assert.throws(() => adult("dos", ws, "assign", { ...input, groupId: firstGroup }), /not_found/);

  const saved = adult("titular", ws, "save-material", input);
  assert.equal(saved.assigned, 0);
  const { material } = adult("titular", ws, "material", { materialId: saved.materialId });
  assert.deepEqual(material, {
    id: saved.materialId, title: input.title, level: input.level, passage, format: "book",
  });
  assert.throws(() => adult("dos", ws, "material", { materialId: saved.materialId }), /not_found/);
  const result = adult("titular", ws, "reuse-material", {
    materialId: saved.materialId, groupId: firstGroup, rights: true,
  });
  assert.deepEqual(result, { materialId: saved.materialId, assigned: 2 });
  assert.deepEqual(adult("titular", ws, "assign", { ...input, groupId: firstGroup }), {
    materialId: saved.materialId, assigned: 0,
  });
  const work = child(student, "student-work");
  const id = work.activity.id;
  assert.deepEqual(work.activity, {
    id, title: input.title, level: input.level, passage, format: "book",
    understood: null, completedAt: null, attempts: 0,
  });
  assert.deepEqual(child(peer, "student-work").tasks.map((task) => task.title), [input.title]);
  assert.equal(child(outsider, "student-work").tasks.length, 0);
  assert.throws(() => child(peer, "complete-reading", { taskId: id }), /not_found/);
  assert.throws(() => child(outsider, "complete-reading", { taskId: id }), /not_found/);
  assert.throws(() => child(student, "submit", { taskId: id, choice: 0, revision: 0 }), /not_found/);

  assert.deepEqual(child(student, "complete-reading", { taskId: id }), { ok: true });
  const finished = child(student, "student-work", { taskId: id });
  assert.notEqual(finished.revision, work.revision);
  assert.equal(typeof finished.activity.completedAt, "number");
  assert.equal(finished.activity.understood, null);
  advance(1000);
  assert.deepEqual(child(student, "complete-reading", { taskId: id }), { ok: true });
  assert.equal(child(student, "student-work", { taskId: id }).activity.completedAt, finished.activity.completedAt);
  assert.equal(db.prepare("SELECT count(*) AS n FROM reading_task_answers WHERE task_id=?").get(id)?.n, 0);

  const view = adult("uno", ws, "dashboard");
  const stats = view.profiles.find((profile) => profile.id === first);
  assert.equal(stats?.finished, 1);
  assert.equal(stats?.booksFinished, 1);
  const report = adult("uno", ws, "report", { profileId: first });
  assert.equal(report.tasks[0].format, "book");
  assert.equal(report.tasks[0].understood, null);
  const week = adult("uno", ws, "weekly-report", { profileId: first }).weeks[0];
  assert.deepEqual([week.alone, week.hinted, week.review, week.books], [0, 0, 0, 1]);

  adult("titular", ws, "withdraw-material", { materialId: saved.materialId, confirm: true });
  assert.throws(() => child(student, "complete-reading", { taskId: id }), /not_found/);
  assert.equal(child(peer, "student-work").tasks.length, 0);
  assert.equal(adult("uno", ws, "report", { profileId: first }).tasks[0].completedAt, finished.activity.completedAt);
});
