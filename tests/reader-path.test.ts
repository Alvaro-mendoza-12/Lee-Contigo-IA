import { initializePlanUsage } from "../servidor-cuentas/plan-usage.mjs";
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
import {
  pathwayCatalog,
  stageSkills,
} from "../servidor-cuentas/pathway-catalog.mjs";
import { individualPath, type PathReport } from "../lib/reader-path.ts";

function school(t: TestContext) {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  db.exec(
    "PRAGMA foreign_keys=ON; CREATE TABLE accounts(id TEXT PRIMARY KEY,email TEXT UNIQUE); CREATE TABLE rate_limits(bucket TEXT PRIMARY KEY,attempts INTEGER,until_ms INTEGER)",
  );
  initializeWorkspaces(db);
  initializePlanUsage(db);
  initializeLearning(db);
  let stamp = Date.UTC(2026, 5, 10, 15);
  const clock = () => stamp;
  for (const subject of ["owner", "teacher", "other"])
    db.prepare("INSERT INTO accounts VALUES(?,?)").run(
      subject,
      subject + "@example.invalid",
    );
  const commercial = createWorkspaces(db, clock, (fn: () => unknown) => fn());
  for (const [id, owner] of [
    ["club", "owner"],
    ["externo", "other"],
  ]) {
    db.prepare(
      "INSERT INTO workspaces(id,name,kind,created_at) VALUES(?,?,'school',?)",
    ).run(id, id, stamp);
    db.prepare("INSERT INTO workspace_members VALUES(?,?,'owner')").run(
      id,
      owner,
    );
    commercial.grantPilot({
      workspaceId: id,
      days: 60,
      seats: 25,
      reference: "PILOTO-" + id,
      operator: "TEST",
    });
  }
  db.prepare(
    "INSERT INTO workspace_members VALUES('club','teacher','teacher')",
  ).run();
  const service = createLearning(db, clock, commercial);
  const call = (
    subject: string,
    operation: string,
    input: Record<string, unknown>,
  ) =>
    service.adult(subject, operation, {
      workspaceId: "club",
      ...input,
    }) as unknown as {
      id: string;
      assigned: number;
      code: string;
      materialId: string;
    };
  const groupId = call("teacher", "group", {
    name: "Colibrí",
    course: "Lectura",
  }).id;
  const add = (alias: string) =>
    call("teacher", "profile", {
      alias,
      groupId,
      level: "fluidez",
      synthetic: true,
    }).id;
  const profileId = add("Nube");
  const profile2 = add("Pino");
  const run = (
    op: string,
    input: Record<string, unknown> = {},
    subject = "teacher",
  ) => call(subject, op, { profileId, ...input });
  const report = () => run("path-report") as unknown as PathReport;
  const assign = (key: string, subject = "teacher", target = "profile") =>
    run(
      "path-assign",
      {
        activityKey: key,
        target,
        rights: true,
        correct: 99,
        passage: "Ignorado",
      },
      subject,
    );
  const student = (
    token: string,
    op: string,
    input: Record<string, unknown> = {},
  ) =>
    service.student(token, op, input) as unknown as {
      studentToken: string;
      tasks: { id: string; title: string }[];
      activity: {
        id: string;
        choices: string[];
        guide: { word: string };
        correct?: number;
        passage: string;
      };
    };
  const token = student(run("entry").code, "enter").studentToken;
  return {
    db,
    run,
    call,
    report,
    profileId,
    profile2,
    assign,
    student,
    token,
    advance: (days: number) => {
      stamp += days * 86400000;
    },
  };
}
test("el interés decide entre dos prácticas posibles y el objetivo adulto puede cambiar esa elección", (t) => {
  const { run, report } = school(t);
  for (const [interest, expected] of [
    ["Arte", "tinta-grabado"],
    ["Historia", "caja-recuerdos"],
  ]) {
    run("path-save", {
      part: "preferences",
      ageBand: null,
      interest,
      focus: null,
    });
    assert.equal(individualPath(report()).next?.key, expected);
  }
  run("path-save", {
    part: "preferences",
    ageBand: "10-12",
    interest: "Historia",
    focus: "vocabulario",
  });
  assert.equal(individualPath(report()).next?.key, "tinta-grabado");
});

test("el catálogo original cubre las seis habilidades, las tres modalidades y los ocho temas", () => {
  assert.equal(new Set(pathwayCatalog.map((a) => a.key)).size, 18);
  assert.equal(new Set(pathwayCatalog.map((a) => a.topic)).size, 8);
  assert.ok(new Set(pathwayCatalog.map((a) => a.genre)).size >= 10);
  for (const [level, skills] of Object.entries(stageSkills))
    for (const skill of skills) {
      const set = pathwayCatalog.filter(
        (a) => a.level === level && a.skill === skill,
      );
      assert.deepEqual(
        new Set(set.map((a) => a.mode)),
        new Set(["modelo", "practica", "reto"]),
      );
      for (const a of set) {
        assert.equal(new Set(a.choices).size, 3);
        assert.ok(a.correct >= 0 && a.correct <= 2);
        assert.ok(
          a.hint.length >= 12 &&
            a.extension.length >= 24 &&
            a.meaning.length >= 12,
        );
      }
    }
});
test("el historial real cambia entre muestra inicial, desafío y refuerzo; vencen las evidencias antiguas", (t) => {
  const { run, report, assign, student, token, advance, profileId } = school(t);
  run("path-save", {
    part: "preferences",
    ageBand: "6-7",
    focus: "vocabulario",
    interest: "Tecnología",
  });
  const first = report();
  assert.equal(first.level, "fluidez");
  assert.equal(individualPath(first).signal.mode, "practica");
  for (const key of ["tinta-grabado", "surco-huerto"]) {
    assign(key);
    const item = pathwayCatalog.find((a) => a.key === key)!;
    const current = student(token, "student-work").activity;
    assert.equal(current.correct, undefined);
    assert.equal(current.passage, item.passage);
    assert.equal(current.guide.word, item.word);
    student(token, "submit", {
      taskId: current.id,
      revision: 0,
      choice: item.correct,
    });
    advance(1 / 1440);
  }
  const next = individualPath(report());
  assert.equal(next.signal.mode, "reto");
  assert.equal(next.next?.key, "sensor-puerta");
  assert.match(next.support, /gesto/);
  assert.equal(next.signal.recent.length, 2);
  const sample = report();
  const supported = individualPath({
    ...sample,
    evidence: sample.evidence.map((e) => ({
      ...e,
      understood: 0,
      attempts: 2,
    })),
  });
  assert.equal(supported.signal.mode, "modelo");
  assert.equal(supported.signal.withHint, 0);
  assert.equal(supported.signal.review, 2);
  const guided = individualPath({
    ...sample,
    evidence: sample.evidence.map((e) => ({ ...e, attempts: 2 })),
  });
  assert.equal(guided.signal.withHint, 2);
  assert.equal(guided.signal.review, 0);
  run("path-save", { part: "minutes", weekId: sample.weekId, minutes: 17 });
  assert.equal(report().minutes, 17);
  assert.throws(
    () =>
      run("path-save", { part: "minutes", weekId: sample.weekId, minutes: 0 }),
    { status: 400 },
  );
  assert.throws(
    () =>
      run("path-save", {
        part: "preferences",
        ageBand: "fecha",
        focus: "vocabulario",
        interest: "dirección",
      }),
    { status: 400 },
  );
  const info = run("export-profile", {}, "owner") as unknown as {
    observedMinutes: { minutes: number }[];
    readingPreferences: { interest: string };
  };
  assert.equal(info.observedMinutes[0].minutes, 17);
  assert.equal(info.readingPreferences.interest, "Tecnología");
  advance(29);
  assert.equal(report().minutes, null);
  assert.equal(report().history.length, 2);
  assert.equal(report().evidence.length, 0);
  assert.equal(individualPath(report()).signal.mode, "practica");
  assert.throws(
    () =>
      run("path-save", { part: "minutes", weekId: sample.weekId, minutes: 7 }),
    { status: 409 },
  );
  assert.equal(profileId.length > 0, true);
});
test("la asignación revisada respeta grupo y vigencia; una retirada impide ofrecer el texto otra vez", (t) => {
  const { run, call, report, profileId, profile2, assign, db } = school(t);
  assert.throws(
    () =>
      run("path-assign", {
        activityKey: "sensor-puerta",
        target: "profile",
        rights: false,
      }),
    { status: 400 },
  );
  assert.throws(
    () => call("other", "path-report", { workspaceId: "externo", profileId }),
    { status: 404 },
  );
  const a = assign("sensor-puerta");
  assert.equal(a.assigned, 1);
  const group = assign("sensor-puerta", "owner", "group");
  assert.equal(group.assigned, 1);
  assert.equal(group.materialId, a.materialId);
  assert.deepEqual(
    (
      call("owner", "path-report", {
        profileId: profile2,
      }) as unknown as PathReport
    ).assigned,
    ["sensor-puerta"],
  );
  assert.equal(assign("sensor-puerta", "owner", "group").assigned, 0);
  assert.throws(
    () =>
      run(
        "withdraw-material",
        { materialId: a.materialId, confirm: true },
        "teacher",
      ),
    { status: 404 },
  );
  run(
    "withdraw-material",
    { materialId: a.materialId, confirm: true },
    "owner",
  );
  assert.equal(report().history.length, 0);
  assert.deepEqual(report().withdrawn, ["sensor-puerta"]);
  assert.throws(() => assign("sensor-puerta"), { status: 404 });
  run("path-save", { part: "minutes", weekId: report().weekId, minutes: 22 });
  run("archive");
  assert.throws(() => assign("surco-huerto"), { status: 403 });
  run("delete-profile", { confirm: true }, "owner");
  assert.equal(
    db
      .prepare("SELECT count(*) n FROM reading_path_minutes WHERE profile_id=?")
      .get(profileId)?.n,
    0,
  );
});
