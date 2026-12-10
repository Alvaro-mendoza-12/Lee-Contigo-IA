import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, type TestContext } from "node:test";
import { openAccounts } from "../servidor-cuentas/store.mjs";
import { registrationPolicies } from "../servidor-cuentas/registration-policies.mjs";
import { schoolPlanFor, workspacePlan } from "../servidor-cuentas/plan-usage.mjs";
import { pathwayCatalog } from "../servidor-cuentas/pathway-catalog.mjs";
import {
  billedSeats,
  midYearSeatPriceMinor,
  remainingSchoolMonths,
  schoolOffers,
  schoolPriceMinor,
  schoolQuote,
  schoolYearOnMonthlyMinor,
  schoolYearTerm,
  seatFromMonthPriceMinor,
  validReaders,
} from "../servidor-cuentas/school-pricing.mjs";
import offers from "../servidor-cuentas/offers.json" with { type: "json" };
import plans from "../servidor-cuentas/plan-limits.json" with { type: "json" };

const day = 86_400_000;
const { monthly, annual } = schoolOffers(offers);

test("el colegio paga plazas de lector: S/ 4,90 al mes o S/ 45 al año lectivo, con mínimo de 25 y tramos", () => {
  assert.equal(
    offers.some((offer) => offer.id === "school-month"),
    false,
  );
  assert.deepEqual(
    [monthly.unitPriceMinor, monthly.period, monthly.minimumSeats],
    [490, "monthly", 25],
  );
  assert.deepEqual(
    [annual.unitPriceMinor, annual.period, annual.minimumSeats],
    [4500, "annual", 25],
  );
  assert.deepEqual(annual.schoolYear, {
    firstMonth: 3,
    lastMonth: 12,
    months: 10,
  });
  // A smaller school is billed the 25-reader minimum.
  assert.equal(billedSeats(monthly, 1), 25);
  assert.equal(schoolPriceMinor(monthly, 10), 25 * 490);
  assert.deepEqual(schoolQuote(annual, 12), {
    readers: 12,
    seats: 25,
    minimumApplied: true,
    totalMinor: 112500,
    perReaderMinor: 4500,
  });
  // 1.º a 3.º with three classrooms of 28: 84 seats, none wasted.
  assert.equal(schoolPriceMinor(monthly, 84), 41160);
  assert.equal(schoolYearOnMonthlyMinor(offers, 84), 411600);
  assert.equal(schoolPriceMinor(annual, 84), 378000);
  assert.equal(schoolQuote(annual, 84).minimumApplied, false);
  // Graduated tiers: 1–100 at S/ 45, 101–300 at S/ 40, from 301 at S/ 35.
  assert.equal(schoolPriceMinor(annual, 100), 450000);
  assert.equal(schoolPriceMinor(annual, 101), 454000);
  assert.equal(schoolPriceMinor(annual, 150), 650000);
  assert.equal(schoolQuote(annual, 150).perReaderMinor, 4333);
  assert.equal(schoolPriceMinor(annual, 300), 1250000);
  assert.equal(schoolPriceMinor(annual, 301), 1253500);
  for (let readers = 1; readers < 700; readers++) {
    // One more reader never lowers the total…
    assert.ok(
      schoolPriceMinor(annual, readers + 1) >=
        schoolPriceMinor(annual, readers),
    );
    // …and the school year always costs less than ten monthly payments.
    assert.ok(
      schoolPriceMinor(annual, readers) <
        schoolYearOnMonthlyMinor(offers, readers),
    );
  }
  for (const [readers, valid] of [
    [1, true],
    [2500, true],
    [0, false],
    [2501, false],
    [1.5, false],
  ] as const)
    assert.equal(validReaders(annual, readers), valid, String(readers));
});

test("una plaza añadida a mitad de año cuesta S/ 4,90 por cada mes restante del año lectivo", () => {
  const lima = (month: number) => Date.UTC(2027, month - 1, 15, 17);
  assert.equal(remainingSchoolMonths(annual, lima(7)), 6);
  assert.equal(midYearSeatPriceMinor(offers, lima(7)), 6 * 490);
  assert.equal(midYearSeatPriceMinor(offers, lima(7), 3), 3 * 6 * 490);
  assert.equal(midYearSeatPriceMinor(offers, lima(10)), 3 * 490);
  assert.equal(midYearSeatPriceMinor(offers, lima(12)), 490);
  // Months follow Lima: 1 August at 03:00 UTC is still 31 July there.
  assert.equal(remainingSchoolMonths(annual, Date.UTC(2027, 7, 1, 3)), 6);
  // Before or at the start of the school year it never costs more than an
  // annual reader.
  assert.equal(remainingSchoolMonths(annual, lima(2)), 10);
  assert.equal(midYearSeatPriceMinor(offers, lima(2)), 4500);
  assert.equal(midYearSeatPriceMinor(offers, lima(3)), 4500);
  assert.equal(midYearSeatPriceMinor(offers, lima(4)), 9 * 490);
  assert.equal(seatFromMonthPriceMinor(offers, 4, 2, 99), 4410 + 4000);
  assert.equal(seatFromMonthPriceMinor(offers, 3, 2, 299), 4000 + 3500);
  assert.equal(seatFromMonthPriceMinor(offers, 12, 1, 300), 490);
});

test("año lectivo sigue la fecha de Lima y vence al empezar enero", () => {
  const last = Date.UTC(2028, 0, 1, 4, 59);
  assert.deepEqual(schoolYearTerm(annual, last), {
    startsAt: last,
    endsAt: Date.UTC(2028, 0, 1, 5),
  });
  assert.deepEqual(schoolYearTerm(annual, last + 60_000), {
    startsAt: Date.UTC(2028, 2, 1, 5),
    endsAt: Date.UTC(2029, 0, 1, 5),
  });
});

test("las cuotas del colegio crecen por plaza y los múltiplos de 25 conservan sus números", () => {
  const quota = (seats: number) => {
    const plan = schoolPlanFor(seats);
    return [plan.weeklyAssignments, plan.materials];
  };
  assert.deepEqual(quota(84), [504, 336]);
  assert.deepEqual(quota(25), [150, 100]);
  assert.deepEqual(quota(50), [300, 200]);
  assert.deepEqual(quota(100), [600, 400]);
  assert.deepEqual(quota(125), [750, 500]);
  assert.deepEqual(quota(18), [150, 100]);
  assert.deepEqual(quota(1000), [6000, 500]);
  const paid = workspacePlan(
    { source: "paid", active: true, capacity: 84, planId: "school-reader-year" },
    "school",
  );
  assert.deepEqual([paid.weeklyAssignments, paid.materials], [504, 336]);
  // Per-adult allowances never grow with the seats.
  const large = schoolPlanFor(1000);
  for (const key of [
    "weeklyStories",
    "voiceCharacters",
    "illustratedBooks",
    "historyWeeks",
  ] as const)
    assert.equal(large[key], plans.school[key], key);
  assert.equal("weeklyAssignmentsPerSeat" in large, false);
  // The trial applies the same rule to its 30 seats.
  assert.deepEqual(
    [plans.schoolTrial.weeklyAssignments, plans.schoolTrial.materials],
    quota(plans.schoolTrial.seats),
  );
});

async function setup(t: TestContext) {
  const dir = mkdtempSync(join(tmpdir(), "lc-colegio-"));
  // Monday 1 March 2027, 10:00 in Lima: the first day of the school year.
  let now = Date.UTC(2027, 2, 1, 15);
  const store = openAccounts(join(dir, "test.sqlite"), () => now, null);
  t.after(() => {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  });
  const password = "Contraseña solo de prueba";
  async function account(email: string) {
    let session = await store.execute("register", {
      email,
      password,
      adult: true,
      ...registrationPolicies,
      inviteCode: store.issue("invite", email),
    });
    return {
      call: (
        operation: string,
        input: Record<string, unknown> = {},
        action = "workspace",
      ) =>
        store.execute(action, {
          sessionToken: session.sessionToken,
          operation,
          input,
        }),
      relogin: async () => {
        session = await store.execute("login", { email, password });
      },
    };
  }
  async function school(email: string) {
    const director = await account(email);
    const { workspaceId } = await director.call("create", {
      kind: "school",
      name: "Colegio " + email,
    });
    await director.call("activate-starter", { workspaceId });
    const learning = (operation: string, input: Record<string, unknown> = {}) =>
      director.call(operation, { workspaceId, ...input }, "learning");
    return { director, workspaceId, learning };
  }
  return {
    store,
    school,
    start: now,
    tick: (ms: number) => {
      now += ms;
    },
  };
}

const temporaryPassword = "Temporal-ficticia-1";
const activities = pathwayCatalog.filter((item) => item.level === "inicial");

test("el alta del colegio abre una prueba completa de 6 semanas con hasta 30 lectores", async (t) => {
  const f = await setup(t);
  const { director, workspaceId } = await f.school("prueba@example.test");
  assert.deepEqual([plans.schoolTrial.days, plans.schoolTrial.seats], [42, 30]);
  const trial = await director.call("summary", { workspaceId });
  assert.equal(trial.license.source, "starter");
  assert.equal(trial.license.active, true);
  assert.equal(trial.license.capacity, 30);
  assert.equal(trial.license.endsAt, f.start + 42 * day);
  assert.equal(trial.usage.label, plans.schoolTrial.label);
  assert.equal(trial.usage.assignments.limit, 180);
  assert.equal(trial.usage.materials.limit, 120);
  assert.deepEqual([trial.usage.groups, trial.usage.teachers], [null, null]);
  const allowances = await director.call("plan-allowances");
  assert.equal(allowances.plan, plans.schoolTrial.label);
  assert.equal(allowances.printableSummary, true);
  assert.equal(allowances.historyWeeks, 12);
  // The last day of the sixth week is still part of the trial.
  f.tick(42 * day - 1);
  await director.relogin();
  const last = (await director.call("summary", { workspaceId })).license;
  assert.deepEqual([last.source, last.active], ["starter", true]);
});

test("al terminar la prueba el colegio sigue en Colegio gratuito: conserva los datos y limita a 1 grupo, 1 docente y 30 lectores", async (t) => {
  const f = await setup(t);
  const { director, workspaceId, learning } = await f.school(
    "direccion@example.test",
  );
  // During the trial the school organises two groups and one reader.
  const { id: groupA } = await learning("group", {
    name: "1.º A",
    course: "Lectura",
  });
  await learning("group", { name: "1.º B", course: "Lectura" });
  const sol = await learning("profile", {
    alias: "Sol",
    level: "inicial",
    synthetic: true,
    groupId: groupA,
  });
  const assign = (activityKey: string) =>
    learning("path-assign", {
      profileId: sol.id,
      activityKey,
      target: "profile",
      rights: true,
    });
  await assign(activities[0].key);

  f.tick(plans.schoolTrial.days * day);
  await director.relogin();
  const summary = await director.call("summary", { workspaceId });
  assert.equal(summary.license.source, "school-free");
  assert.equal(summary.license.active, true);
  assert.equal(summary.license.capacity, plans.schoolFree.seats);
  assert.equal(summary.license.endsAt, null);
  assert.equal(summary.license.trialEndedAt, f.start + 42 * day);
  assert.equal(summary.license.used, 1);
  assert.equal(summary.usage.label, "Colegio gratuito");
  assert.equal(summary.usage.assignments.limit, 30);
  assert.equal(summary.usage.materials.limit, 10);
  assert.deepEqual([summary.usage.groups, summary.usage.teachers], [1, 1]);
  const allowances = await director.call("plan-allowances");
  assert.equal(allowances.plan, "Colegio gratuito");
  assert.equal(allowances.printableSummary, false);
  assert.equal(allowances.historyWeeks, plans.free.historyWeeks);
  assert.equal(allowances.voice.limit, plans.free.voiceCharacters);

  // Nothing is deleted: both groups stay, but a third one is refused.
  const dashboard = await learning("dashboard");
  assert.equal(dashboard.active, true);
  assert.equal(dashboard.groups.length, 2);
  assert.equal(dashboard.groupsFull, true);
  await assert.rejects(
    learning("group", { name: "2.º A", course: "Lectura" }),
    { status: 409, message: "group_limit" },
  );

  // The reader keeps reading the work assigned during the trial, and the
  // adult keeps assigning within the free quotas.
  const { code } = await learning("entry", { profileId: sol.id });
  const { studentToken } = await f.store.execute("learning", {
    operation: "enter",
    input: {},
    studentToken: code,
  });
  const work = await f.store.execute("learning", {
    operation: "student-work",
    input: {},
    studentToken,
  });
  assert.equal(work.tasks.length, 1);
  assert.equal((await assign(activities[1].key)).assigned, 1);

  // One teacher besides the director; invitations count as taken places too.
  const created = await director.call("create-member", {
    workspaceId,
    email: "docente1@example.test",
    role: "teacher",
    temporaryPassword,
  });
  assert.equal(created.created, true);
  for (const [operation, extra] of [
    ["create-member", { temporaryPassword }],
    ["invite", {}],
  ] as const)
    await assert.rejects(
      director.call(operation, {
        workspaceId,
        email: "docente2@example.test",
        role: "teacher",
        ...extra,
      }),
      { status: 409, message: "teacher_limit" },
    );

  // Up to 30 readers; the 31st waits for more seats.
  for (let i = 2; i <= 30; i++)
    await learning("profile", {
      alias: "Lector " + i,
      level: "inicial",
      synthetic: true,
      groupId: groupA,
    });
  await assert.rejects(
    learning("profile", {
      alias: "Lector 31",
      level: "inicial",
      synthetic: true,
      groupId: groupA,
    }),
    { message: "capacity_exceeded" },
  );

  // Suspension still closes the free plan.
  f.store.setSuspension(workspaceId, true, "OPERADOR");
  assert.equal(
    (await director.call("summary", { workspaceId })).license.active,
    false,
  );
  f.store.setSuspension(workspaceId, false, "OPERADOR");
  assert.equal(
    (await director.call("summary", { workspaceId })).license.active,
    true,
  );
});

test("una licencia de piloto sigue mandando sobre la prueba y sobre Colegio gratuito", async (t) => {
  const f = await setup(t);
  const inTrial = await f.school("piloto@example.test");
  f.store.grantPilot({
    workspaceId: inTrial.workspaceId,
    seats: 84,
    days: 300,
    operator: "OPS",
    reference: "COLEGIO-84",
  });
  const pilot = await inTrial.director.call("summary", {
    workspaceId: inTrial.workspaceId,
  });
  assert.equal(pilot.license.source, "pilot");
  assert.equal(pilot.license.capacity, 84);
  assert.equal(pilot.usage.label, plans.school.label);
  assert.equal(pilot.usage.assignments.limit, 600);
  assert.equal(pilot.usage.materials.limit, 400);
  assert.deepEqual([pilot.usage.groups, pilot.usage.teachers], [null, null]);

  const free = await f.school("gratuito@example.test");
  f.tick(plans.schoolTrial.days * day);
  await free.director.relogin();
  assert.equal(
    (await free.director.call("summary", { workspaceId: free.workspaceId }))
      .license.source,
    "school-free",
  );
  const granted = f.store.grantPilot({
    workspaceId: free.workspaceId,
    seats: 40,
    days: 30,
    operator: "OPS",
    reference: "COLEGIO-40",
  });
  const upgraded = await free.director.call("summary", {
    workspaceId: free.workspaceId,
  });
  assert.equal(upgraded.license.source, "pilot");
  assert.equal(upgraded.license.capacity, 40);
  assert.equal(upgraded.usage.assignments.limit, 300);
  // No group or teacher limit under the pilot.
  for (const name of ["1.º A", "1.º B"])
    await free.learning("group", { name, course: "Lectura" });
  for (const email of ["uno@example.test", "dos@example.test"])
    await free.director.call("create-member", {
      workspaceId: free.workspaceId,
      email,
      role: "teacher",
      temporaryPassword,
    });
  // As before, a paid or pilot term that ended does not fall back to a free
  // plan: the space keeps its data for consultation until it is renewed.
  f.tick(granted.endsAt - granted.startsAt);
  await free.director.relogin();
  const ended = (
    await free.director.call("summary", { workspaceId: free.workspaceId })
  ).license;
  assert.deepEqual([ended.source, ended.active], ["pilot", false]);
});
