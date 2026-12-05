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
import type { GroupReadingReport } from "../lib/group-pathway.ts";
import { readingWeek } from "../servidor-cuentas/weekly-reading.mjs";
import { companionText, readingOpensAt } from "../servidor-cuentas/reading-follow-up.mjs";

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
      opensAt: number;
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
      revision: string;
      upcoming: { title: string; opensAt: number }[];
      tasks: { id: string; title: string }[];
      activity: {
        id: string;
        choices: string[];
        guide: { word: string };
        correct?: number;
        passage: string;
        retryPrompt: string | null;
        review: { expected: string; explanation: string | null } | null;
      };
    };
  const token = student(run("entry").code, "enter").studentToken;
  return {
    db,
    run,
    call,
    report,
    groupId,
    profileId,
    profile2,
    assign,
    student,
    token,
    clock,
    advance: (days: number) => {
      stamp += days * 86400000;
    },
  };
}
test("una lectura de seguimiento queda reservada hasta la fecha y compara dos resultados del mismo lector", (t) => {
  const { db, run, report, assign, student, token, groupId, profileId, profile2, advance, clock } = school(t);
  const groupReport = () => run("group-path-report", {
    groupId, focus: { stage: "fluidez", skill: "vocabulario" },
  }) as unknown as GroupReadingReport;
  const day = 86400000;
  assign("tinta-grabado");
  const baselineId = student(token, "student-work").activity.id;
  const schedule = { baselineId, days: 3, rights: true };
  assert.throws(() => run("path-follow-up", schedule), { status: 404 });
  student(token, "submit", {taskId: baselineId, revision: 0, choice: 2});
  student(token, "submit", {taskId: baselineId, revision: 1, choice: 0});
  assert.throws(() => run("path-follow-up", { ...schedule, profileId: profile2 }), { status: 404 });
  assert.throws(() => run("path-follow-up", { ...schedule, days: 2 }), { status: 400 });
  db.exec("UPDATE workspace_pilots SET ends_at=starts_at+86400000 WHERE workspace_id='club'");
  assert.throws(() => run("path-follow-up", schedule), /follow_up_outside_term/);
  db.exec("UPDATE workspace_pilots SET ends_at=starts_at+60*86400000 WHERE workspace_id='club'");
  db.exec("UPDATE weekly_workspace_usage SET assigned=150 WHERE workspace_id='club'");
  assert.throws(() => run("path-follow-up", schedule), /assignment_quota/);
  assert.deepEqual(report().followUps, []);
  db.exec("UPDATE weekly_workspace_usage SET assigned=1 WHERE workspace_id='club'");
  const outcome = run("path-follow-up", schedule);
  assert.equal(outcome.assigned, 1);
  const open = outcome.opensAt;
  assert.equal(open, Date.UTC(2026, 5, 13, 5));
  assert.equal(readingOpensAt(Date.UTC(2027, 0, 1, 4, 59, 59), 3), Date.UTC(2027, 0, 3, 5));
  const retry = run("path-follow-up", { ...schedule, days: 7 });
  assert.equal(retry.assigned, 0);
  assert.equal(retry.opensAt, open);
  assert.equal(assign("papel-con-tiza").assigned, 0);
  const followUp = report().followUps?.[0];
  assert.equal(followUp?.available, 0);
  assert.equal(followUp?.baselineAttempts, 2);
  const taskId = followUp!.id;
  const observe = (moment: string, support: string | null) =>
    run("path-follow-up-observe", { followUpId: taskId, moment, support });
  const observeEvidence = (moment: string, input: Record<string, unknown>) =>
    run("path-follow-up-observe", { followUpId: taskId, moment, ...input });
  assert.throws(
    () => observe("follow_up", "independiente"),
    /follow_up_unfinished/,
  );
  assert.throws(() => observe("baseline", "calificación"), /invalid_input/);
  assert.throws(
    () => run("path-follow-up-observe", {
      profileId: profile2, followUpId: taskId, moment: "baseline", support: "juntos",
    }),
    { status: 404 },
  );
  observe("baseline", "juntos");
  assert.equal(report().followUps?.[0].baselineSupport, "juntos");
  assert.equal(report().followUps?.[0].baselineLocationSupport, null);
  assert.throws(
    () => observeEvidence("follow_up", { locationSupport: "juntos" }),
    /follow_up_unfinished/,
  );
  observeEvidence("baseline", {
    locationSupport: "en_proceso",
    expectedLocationSupport: null,
  });
  assert.equal(report().followUps?.[0].baselineLocationSupport, "en_proceso");
  assert.equal(report().followUps?.[0].baselineSupport, "juntos");
  assert.deepEqual(groupReport().focus?.readers.find(({ id }) => id === profileId)?.observation, {
    title: "La huella de la hoja", completedAt: clock(), location: "en_proceso", explanation: "juntos",
  });
  assert.equal(groupReport().focus?.readers.find(({ id }) => id === profile2)?.observation, undefined);
  assert.throws(
    () => observeEvidence("baseline", {
      support: "independiente",
      expectedSupport: "en_proceso",
      locationSupport: "juntos",
      expectedLocationSupport: "en_proceso",
    }),
    /follow_up_changed/,
  );
  assert.equal(report().followUps?.[0].baselineLocationSupport, "en_proceso");
  assert.throws(
    () => observeEvidence("baseline", { locationSupport: "diagnóstico" }),
    /invalid_input/,
  );
  assert.equal(report().followUps?.[0].followUpSupport, null);
  const initialObservation = clock();
  const checkUpcoming = (childToken: string) => student(childToken, "student-work").upcoming.map(row => ({ ...row }));
  assert.deepEqual(checkUpcoming(token), [{ title: "El dibujo debajo del papel", opensAt: open }]);
  assert.throws(() => student(token, "student-work", { taskId }), {status: 404});
  assert.throws(() => student(token, "submit", { taskId, revision: 0, choice: 1 }), {status: 404});
  advance((open - clock() - 1) / day);
  const fresh = student(run("entry").code, "enter").studentToken;
  const before = student(fresh, "student-work", {checkOnly: true}).revision;
  assert.equal(checkUpcoming(fresh).length, 1);
  advance(1 / day);
  assert.notEqual(student(fresh, "student-work", {checkOnly: true}).revision, before);
  assert.deepEqual(checkUpcoming(fresh), []);
  assert.equal(student(fresh, "student-work").activity.id, taskId);
  student(fresh, "submit", {taskId,revision:0,choice:1});
  const finished = report().followUps?.[0];
  assert.equal(finished?.completedAt, open);
  assert.equal(finished?.baselineUnderstood, 1);
  assert.equal(finished?.attempts, 1);
  assert.equal(finished?.understood, 1);
  observe("baseline", "juntos");
  observeEvidence("follow_up", { locationSupport: "independiente", expectedLocationSupport: null });
  assert.deepEqual(groupReport().focus?.readers.find(({ id }) => id === profileId)?.observation, {
    title: "El dibujo debajo del papel", completedAt: open, location: "independiente", explanation: null,
  });
  observe("follow_up", "independiente");
  observeEvidence("follow_up", { locationSupport: "independiente", expectedLocationSupport: null });
  assert.equal(report().followUps?.[0].followUpSupport, "independiente");
  assert.equal(report().followUps?.[0].followUpLocationSupport, "independiente");
  const exported = run("export-profile", {}, "owner") as unknown as {
    activities: { title: string; opensAt: number | null }[];
    followUpObservations: { moment: string; support: string; observedAt: number }[];
    followUpLocationObservations: { moment: string; support: string; observedAt: number }[];
  };
  assert.equal(exported.activities.find(({ title }) => title === "El dibujo debajo del papel")?.opensAt, open);
  assert.deepEqual(exported.followUpObservations.map(({ moment, support, observedAt }) => ({
    moment, support, observedAt,
  })), [
    { moment: "baseline", support: "juntos", observedAt: initialObservation },
    { moment: "follow_up", support: "independiente", observedAt: open },
  ]);
  assert.deepEqual(exported.followUpLocationObservations.map(({ moment, support, observedAt }) => ({
    moment, support, observedAt,
  })), [
    { moment: "baseline", support: "en_proceso", observedAt: initialObservation },
    { moment: "follow_up", support: "independiente", observedAt: open },
  ]);
  observe("baseline", null);
  assert.equal(report().followUps?.[0].baselineSupport, null);
  assert.equal(report().followUps?.[0].baselineLocationSupport, "en_proceso");
  advance(29);
  assert.equal(groupReport().focus?.readers.find(({ id }) => id === profileId)?.observation, undefined);
  run("archive", {}, "owner");
  assert.ok(!groupReport().focus?.readers.some(({ id }) => id === profileId));
  assert.throws(() => observe("follow_up", "juntos"), /read_only/);
  run("delete-profile", { confirm: true }, "owner");
  assert.equal(db.prepare("SELECT COUNT(*) AS amount FROM reading_follow_ups").get()?.amount, 0);
  assert.equal(db.prepare("SELECT COUNT(*) AS amount FROM reading_follow_up_observations").get()?.amount, 0);
  assert.equal(db.prepare("SELECT COUNT(*) AS amount FROM reading_follow_up_locations").get()?.amount, 0);
});

test("la programación respeta textos ya asignados y empareja la misma habilidad y modalidad", (t) => {
  const { assign, run, student, token } = school(t);
  assign("tinta-grabado");
  const baselineId = student(token, "student-work").activity.id;
  student(token, "submit", { taskId: baselineId, revision: 0, choice: 0 });
  assign("papel-con-tiza");
  assert.throws(() => run("path-follow-up", { baselineId, days: 3, rights: true }), /already_assigned/);
  const skills = new Set<string>();
  for (const item of pathwayCatalog) {
    const key = companionText(item.key);
    if (!key) continue;
    skills.add(item.skill);
    assert.equal(companionText(key), item.key);
    const other = pathwayCatalog.find(x => x.key === key);
    assert.equal(other?.skill, item.skill);
    assert.equal(other?.level, item.level);
    assert.equal(other?.mode, item.mode);
    assert.equal(other?.genre, item.genre);
    assert.notEqual(other?.passage, item.passage);
    assert.notEqual(other?.choices[other.correct], item.choices[item.correct]);
  }
  assert.deepEqual(skills, new Set(Object.values(stageSkills).flat()));
});

test("las cuatro nuevas parejas abren en la fecha y alimentan el refuerzo de su habilidad", (t) => {
  const { call, groupId, student, advance } = school(t);
  const examples = [
    ["taller-lana", "mapa-mateo"],
    ["pan-vecinos", "dibujo-en-la-sala"],
    ["semillas-prueba", "prueba-de-las-rampas"],
    ["feria-oficios", "cartas-del-ensayo"],
  ];
  for (const [first, second] of examples) {
    const baseline = pathwayCatalog.find(({ key }) => key === first)!;
    const next = pathwayCatalog.find(({ key }) => key === second)!;
    const profileId = call("teacher", "profile", { groupId, alias: baseline.skill, level: baseline.level, synthetic: true }).id;
    const run = (operation: string, input: Record<string, unknown> = {}) => call("teacher", operation, { profileId, ...input });
    const entry = () => student(run("entry").code, "enter").studentToken;
    run("path-assign", { activityKey: first, target: "profile", rights: true });
    const token = entry();
    const initial = student(token, "student-work").activity;
    assert.equal(initial.review, null);
    student(token, "submit", { taskId: initial.id, revision: 0, choice: baseline.correct });
    const scheduled = run("path-follow-up", { baselineId: initial.id, days: 3, rights: true });
    assert.equal(scheduled.assigned, 1);
    const work = student(token, "student-work");
    assert.equal(work.upcoming[0]?.title, next.title);
    assert.ok(!work.tasks.some(({ title }) => title === next.title));
    advance(3);
    const later = entry();
    assert.deepEqual(student(later, "student-work").upcoming, []);
    const taskId = student(later, "student-work").tasks.find(({ title }) => title === next.title)!.id;
    const detail = () => student(later, "student-work", { taskId }).activity;
    assert.equal(detail().review, null);
    student(later, "submit", { taskId, revision: 0, choice: (next.correct + 1) % 3 });
    assert.equal(detail().review, null);
    assert.ok(detail().retryPrompt);
    student(later, "submit", { taskId, revision: 1, choice: next.correct });
    assert.equal(detail().review?.expected, next.choices[next.correct]);
    assert.ok(detail().review?.explanation);
    run("path-follow-up-observe", { followUpId: taskId, moment: "follow_up", locationSupport: "independiente", support: "juntos" });
    const report = run("group-path-report", { groupId, focus: { stage: next.level, skill: next.skill } }) as unknown as GroupReadingReport;
    const observed = report.focus?.readers.find(({ id }) => id === profileId)?.observation;
    assert.equal(observed?.title, next.title);
    assert.equal(observed?.explanation, "juntos");
  }
});

test("la ruta registra opciones reales sin duplicarlas ni adelantar la respuesta esperada", (t) => {
  const { db, run, report, assign, student, token, profile2 } = school(t);
  const { materialId } = assign("tinta-grabado");
  const task = () => student(token, "student-work").activity;
  const taskId = task().id;
  assert.equal(task().review, null);
  assert.equal(task().retryPrompt, null);
  assert.equal(report().history[0].answers, null);
  student(token, "submit", { taskId, revision: 0, choice: 1 });
  student(token, "submit", { taskId, revision: 0, choice: 0 });
  assert.equal(task().review, null);
  assert.match(task().retryPrompt!, /lo que sintió Ada/);
  assert.equal(report().history[0].answers?.first, "Una sorpresa que siente Ada");
  assert.equal(report().history[0].answers?.retry, null);
  student(token, "submit", { taskId, revision: 1, choice: 0 });
  student(token, "submit", { taskId, revision: 1, choice: 2 });
  assert.match(task().review!.explanation!, /Esa huella es la impresión/);
  assert.equal(task().review!.expected, "Una huella que queda en el papel");
  assert.equal(report().evidence[0].answers?.retry, task().review!.expected);
  assert.equal(report().evidence[0].answers?.first, "Una sorpresa que siente Ada");
  assert.equal(individualPath(report()).signal.repeatedChoice, null);
  const peer = student(run("entry", { profileId: profile2 }).code, "enter").studentToken;
  assert.throws(() => student(peer, "student-work", { taskId }), { status: 404 });
  assert.throws(() => run("path-report", {}, "other"), { status: 403 });
  db.exec("INSERT INTO workspace_members VALUES('club','other','teacher')");
  assert.throws(() => run("path-report", {}, "other"), { status: 404 });
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM reading_task_answers WHERE task_id=?").get(taskId)?.n, 2);
  run("withdraw-material", { materialId, confirm: true }, "owner");
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM reading_task_answers WHERE task_id=?").get(taskId)?.n, 0);
  assert.equal(db.prepare("SELECT understood FROM learning_tasks WHERE id=?").get(taskId)?.understood, 1);
});

test("el resumen de grupo cuenta lectores por habilidad y permite asignar solo a su etapa", (t) => {
  const { db, groupId, profileId, profile2, call, assign, token, student, advance } = school(t);
  const report = () => call("teacher", "group-path-report", { groupId }) as unknown as GroupReadingReport;
  const add = (alias: string, level: string) => call("teacher", "profile", {
    groupId, alias, level, synthetic: true,
  }).id;
  const otherStage = add("Lino", "inicial");
  const archived = add("Pasto", "fluidez");
  call("teacher", "archive", { profileId: archived });
  const hidden = call("owner", "group", { name: "Grupo fuera de alcance", course: "Lectura" }).id;
  assert.throws(() => call("teacher", "group-path-report", { groupId: hidden }), { status: 404 });
  assert.throws(() => call("teacher", "group-path-assign", { groupId: hidden, activityKey: "tinta-grabado", rights: true }), { status: 404 });
  assert.throws(() => call("teacher", "group-workshop-assign", { groupId: hidden, stage: "fluidez", variant: "nuevo", rights: true }), { status: 404 });
  const first = report().stages.find(({ stage }) => stage === "fluidez")!;
  assert.equal(first.readers, 2);
  assert.ok(!JSON.stringify(report()).includes("Nube"));
  for (const key of ["tinta-grabado", "papel-con-tiza"]) {
    assign(key);
    const item = pathwayCatalog.find((entry) => entry.key === key)!;
    const { id: taskId } = student(token, "student-work").activity;
    student(token, "submit", { taskId, revision: 0, choice: (item.correct + 1) % 3 });
    student(token, "submit", { taskId, revision: 1, choice: item.correct });
  }
  call("teacher", "weekly-save", {
    profileId, weekId: readingWeek(Date.UTC(2026, 5, 10, 15)).id,
    part: "observation", skill: "escritura", support: "juntos",
  });
  const fluency = () => report().stages.find(({ stage }) => stage === "fluidez")!;
  assert.equal(fluency().skills[0].skill, "vocabulario");
  assert.equal(fluency().skills[0].modelo, 1);
  assert.equal(fluency().skills[0].insufficient, 1);
  assert.equal(fluency().observations.find(({ skill }) => skill === "escritura")?.juntos, 1);
  const focus = { stage: "fluidez", skill: "vocabulario" };
  assert.throws(
    () => call("teacher", "group-path-report", { groupId: hidden, focus }),
    { status: 404 },
  );
  assert.throws(
    () => call("teacher", "group-path-report", {
      groupId, focus: { stage: "inicial", skill: "vocabulario" },
    }),
    /invalid_input/,
  );
  const detail = call("teacher", "group-path-report", { groupId, focus }) as unknown as GroupReadingReport;
  assert.deepEqual(detail.focus?.readers, [
    {
      id: profileId, alias: "Nube", outcome: "modelo",
      assigned: ["tinta-grabado", "papel-con-tiza"],
    },
    { id: profile2, alias: "Pino", outcome: "insufficient", assigned: [] },
  ]);
  const sendSelected = (readerIds: string[]) =>
    call("teacher", "group-path-assign-selected", {
      groupId, activityKey: "papel-con-tiza", rights: true, readerIds,
    });
  assert.throws(
    () => call("teacher", "group-path-assign", {
      groupId, activityKey: "papel-con-tiza", rights: true, readerIds: [profile2],
    }),
    /invalid_input/,
  );
  assert.throws(() => sendSelected([]), /invalid_input/);
  assert.throws(() => sendSelected([profile2, otherStage]), /group_selection_changed/);
  assert.throws(() => sendSelected([profile2, archived]), /group_selection_changed/);
  const outside = call("owner", "profile", {
    groupId: hidden, alias: "Fuera del grupo", level: "fluidez", synthetic: true,
  }).id;
  assert.throws(() => sendSelected([profile2, outside]), /group_selection_changed/);
  const countForPino = () =>
    db.prepare("SELECT COUNT(*) AS n FROM learning_tasks WHERE profile_id=?")
      .get(profile2)?.n;
  assert.equal(countForPino(), 0);
  assert.equal(sendSelected([profile2, profile2]).assigned, 1);
  assert.equal(sendSelected([profile2]).assigned, 0);
  assert.equal(countForPino(), 1);
  const assignGroup = (rights: boolean) => call("teacher", "group-path-assign", {
    groupId, activityKey: "tinta-grabado", rights, profileId: otherStage, correct: 99,
  });
  assert.throws(() => assignGroup(false), /rights_required/);
  assert.equal(assignGroup(true).assigned, 1);
  assert.equal(assignGroup(true).assigned, 0);
  assert.equal(fluency().skills[0].activities.find(({ key }) => key === "tinta-grabado")?.assigned, 2);
  const tasks = db.prepare("SELECT profile_id FROM learning_tasks WHERE profile_id IN (?,?)").all(otherStage, archived);
  assert.deepEqual(tasks, []);
  assert.equal(countForPino(), 2);
  const sendWorkshop = () => call("teacher", "group-workshop-assign", { groupId, stage: "fluidez", variant: "nuevo", rights: true });
  db.exec("UPDATE weekly_workspace_usage SET assigned=149 WHERE workspace_id='club'");
  assert.throws(sendWorkshop, /assignment_quota/);
  assert.deepEqual(fluency().workshops, []);
  db.exec("UPDATE weekly_workspace_usage SET assigned=3 WHERE workspace_id='club'");
  assert.equal(sendWorkshop().assigned, 2);
  assert.equal(sendWorkshop().assigned, 0);
  assert.equal(fluency().workshops[0].assigned, 2);
  advance(29);
  assert.equal(fluency().skills.find(({ skill }) => skill === "vocabulario")?.insufficient, 2);
  assert.equal(fluency().observations.find(({ skill }) => skill === "escritura")?.insufficient, 2);
});

test("el taller agrupa el apoyo por texto y el refuerzo solo llega a la selección vigente", (t) => {
  const { db, groupId, profileId, profile2, call, advance } = school(t);
  const anotherStage = call("teacher", "profile", {
    groupId, alias: "Sol", level: "inicial", synthetic: true,
  }).id;
  const anotherGroup = call("owner", "group", { name: "Otro grupo", course: "Lectura" }).id;
  const outside = call("owner", "profile", {
    groupId: anotherGroup, alias: "Privado", level: "fluidez", synthetic: true,
  }).id;
  const scope = { groupId, stage: "fluidez", variant: "primera", rights: true };
  assert.equal(call("teacher", "group-workshop-assign", scope).assigned, 2);
  const snapshot = (workshopFocus?: Record<string, unknown>) =>
    call("teacher", "group-path-report", { groupId, workshopFocus }) as unknown as GroupReadingReport;
  const assigned = db.prepare("SELECT id FROM workshop_assignments WHERE profile_id=?").get(profileId)!.id;
  const at = Date.UTC(2026, 5, 10, 15);
  const complete = db.prepare("UPDATE workshop_assignments SET completed_at=? WHERE profile_id=?");
  complete.run(at, profileId);
  complete.run(at, profile2);
  call("teacher", "workshop-observe", {
    profileId, assignmentId: assigned, changes: [{ skill: "spelling", support: "juntos", previous: null }],
  });
  const report = snapshot();
  assert.equal(report.workshopFocus, undefined);
  assert.equal(JSON.stringify(report).includes("Nube"), false);
  assert.deepEqual(report.stages.find(({ stage }) => stage === "fluidez")?.workshops[0].evidence?.find(({ skill }) => skill === "spelling"), {
    skill: "spelling", en_proceso: 0, juntos: 1, independiente: 0, insufficient: 1,
  });
  const focus = { stage: "fluidez", variant: "primera", skill: "spelling" };
  assert.throws(() => snapshot({ ...focus, skill: "inventada" }), /invalid_input/);
  assert.throws(() => call("teacher", "group-path-report", { groupId: anotherGroup, workshopFocus: focus }), /not_found/);
  assert.deepEqual(snapshot(focus).workshopFocus?.readers.map(({ alias, support }) => [alias, support]), [
    ["Nube", "juntos"], ["Pino", null],
  ]);
  const send = (readerIds: string[]) => call("teacher", "group-workshop-assign-selected", {
    ...scope, variant: "nuevo", readerIds,
  });
  assert.throws(() => send([]), /invalid_input/);
  assert.throws(() => send([profileId, anotherStage]), /group_selection_changed/);
  assert.throws(() => send([profileId, outside]), /group_selection_changed/);
  assert.equal(db.prepare("SELECT count(*) AS n FROM workshop_assignments WHERE variant='nuevo'").get()?.n, 0);
  assert.equal(send([profileId]).assigned, 1);
  assert.equal(send([profileId]).assigned, 0);
  assert.deepEqual(snapshot(focus).workshopFocus?.readers.map(({ receivedNext }) => receivedNext), [true, false]);
  advance(29);
  assert.equal(snapshot(focus).workshopFocus?.readers[0].support, null);
  assert.equal(snapshot().stages.find(({ stage }) => stage === "fluidez")?.workshops[0].evidence?.find(({ skill }) => skill === "spelling")?.insufficient, 2);
});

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

test("el catálogo original cubre las ocho habilidades, las tres modalidades y los ocho temas", () => {
  assert.equal(new Set(pathwayCatalog.map((a) => a.key)).size, pathwayCatalog.length);
  assert.equal(new Set(pathwayCatalog.map((a) => a.title)).size, pathwayCatalog.length);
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
test("la ruta muestra preguntas por habilidad y compara modalidades iguales en días distintos", (t) => {
  const { report } = school(t);
  const initial = report();
  const base = Date.parse("2026-06-09T18:00:00Z");
  const mock = (key: string, day: number, attempts: number, understood: number) => ({
    key, completedAt: base + day * 86_400_000, understood, attempts,
  });
  const pathFor = (evidence: PathReport["evidence"]) => individualPath({
    ...initial, preferences: {...initial.preferences, focus: "vocabulario"}, evidence,
  });
  const newest = mock("papel-con-tiza", 1, 1, 1);
  const earlier = mock("tinta-grabado", 0, 2, 1);
  const difficult = mock("surco-huerto", -1, 2, 0);
  const path = pathFor([newest, earlier, earlier, difficult]);
  assert.equal(path.signal.recent.length, 3);
  assert.equal(path.signal.mode, "practica");
  assert.equal(path.signal.followUp?.earlier.item.key, "tinta-grabado");
  assert.equal(path.signal.followUp?.latest.item.key, "papel-con-tiza");
  assert.match(path.teaching.check, /explique una palabra/);
  assert.equal(pathFor([newest, difficult]).signal.followUp, null);
  assert.equal(pathFor([newest, {...earlier, completedAt: newest.completedAt - 2000}]).signal.followUp, null);
  assert.equal(pathFor([earlier, difficult]).signal.mode, "modelo");
  assert.equal(pathFor([{...newest, completedAt: null}, earlier]).signal.mode, "practica");
});

test("la ruta distingue localizar un dato de deducirlo y acota la práctica a la etapa elegida", (t) => {
  const base = school(t).report();
  const path = (level: PathReport["level"], focus: string) => individualPath({
    ...base, level, preferences: {...base.preferences, focus},
  });
  const literal = path("inicial", "literal");
  assert.equal(literal.next?.key, "agua-para-perro");
  assert.match(literal.teaching.check, /muestre dónde/);
  const inference = path("interpretacion", "inferencia");
  assert.equal(inference.next?.key, "huellas-sin-sendero");
  assert.match(inference.teaching.check, /dos detalles/);
  assert.ok(!path("inicial", "inferencia").signals.some(({ skill }) => skill === "inferencia"));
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
