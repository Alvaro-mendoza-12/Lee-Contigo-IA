import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, type TestContext } from "node:test";
import { openAccounts } from "../servidor-cuentas/store.mjs";
import { registrationPolicies } from "../servidor-cuentas/registration-policies.mjs";
import plans from "../servidor-cuentas/plan-limits.json" with { type: "json" };
import offers from "../servidor-cuentas/offers.json" with { type: "json" };
import {
  schoolOffers,
  schoolPriceMinor,
} from "../servidor-cuentas/school-pricing.mjs";

// Cost hypotheses from docs/mercado-beta.md («Costos del recorrido») and
// docs/negocio-empresarial.md: Eleven Flash v2.5 at USD 0.04 per 1,000
// characters, S/ 3.70 per USD and 18 % IGV included in the final price.
const penPerThousandCharacters = 0.04 * 3.7;
const weeksPerMonth = 52 / 12;
const netOfTax = (minor: number) => minor / 100 / 1.18;
const monthlyVoiceCost = (weeklyCharacters: number) =>
  ((weeklyCharacters * weeksPerMonth) / 1000) * penPerThousandCharacters;
const price = (id: string) => offers.find((offer) => offer.id === id)!.unitPriceMinor;
// The smallest school contract: 25 readers on the monthly offer (S/ 122,50).
const schoolMinimumMonth = schoolPriceMinor(
  schoolOffers(offers).monthly,
  plans.school.seats,
);

test("la voz de cada plan de pago cuesta como máximo un 25 % de su ingreso neto", () => {
  // Adults per contract that may use their whole allowance: allowances are per
  // adult and never grow with school seats, as with story drafts.
  assert.equal(schoolMinimumMonth, 25 * 490);
  const paid = [
    { plan: plans.individual, adults: 1, minor: price("individual-month") },
    { plan: plans.family, adults: 1, minor: price("family-month") },
    { plan: plans.school, adults: 3, minor: schoolMinimumMonth },
  ];
  for (const { plan, adults, minor } of paid)
    assert.ok(
      monthlyVoiceCost(plan.voiceCharacters) * adults <= netOfTax(minor) * 0.25,
      plan.label,
    );
  // Free voice is an acquisition cost with a fixed monthly ceiling, also on
  // the free school plan that follows the trial.
  for (const plan of [plans.free, plans.schoolFree])
    assert.ok(monthlyVoiceCost(plan.voiceCharacters) <= 1, plan.label);
  // The six-week trial costs at most S/ 6 of voice per adult, and with three
  // adults stays within 25 % of one net month of the minimum school contract.
  const trialVoice =
    monthlyVoiceCost(plans.schoolTrial.voiceCharacters) *
    (plans.schoolTrial.days / 7 / weeksPerMonth);
  assert.ok(trialVoice <= 6);
  assert.ok(trialVoice * 3 <= netOfTax(schoolMinimumMonth) * 0.25);
});

test("un plan más caro nunca ofrece menos y no se ilustran más libros de los que se crean", () => {
  const numeric = [
    "weeklyStories",
    "voiceCharacters",
    "illustratedBooks",
    "historyWeeks",
  ] as const;
  const ladder = [
    [plans.free, plans.schoolFree],
    [plans.schoolFree, plans.schoolTrial],
    [plans.free, plans.schoolTrial],
    [plans.free, plans.individual],
    [plans.individual, plans.family],
    [plans.family, plans.school],
  ];
  for (const [lower, higher] of ladder) {
    for (const key of numeric)
      assert.ok(higher[key] >= lower[key], `${higher.label} ${key}`);
    assert.ok(!lower.printableSummary || higher.printableSummary);
  }
  for (const plan of Object.values(plans))
    assert.ok(plan.illustratedBooks <= plan.weeklyStories, plan.label);
  assert.equal(plans.free.printableSummary, false);
  assert.equal(plans.individual.printableSummary, true);
});

async function setup(t: TestContext) {
  const dir = mkdtempSync(join(tmpdir(), "lc-allowances-"));
  let now = Date.UTC(2026, 8, 1, 15); // Tuesday 10:00 in Lima
  const store = openAccounts(join(dir, "test.sqlite"), () => now, null);
  t.after(() => {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  });
  const password = "Contraseña solo de prueba";
  async function account(email: string) {
    let login = await store.execute("register", {
      email,
      password,
      adult: true,
      ...registrationPolicies,
      inviteCode: store.issue("invite", email),
    });
    return {
      rpc: (
        operation: string,
        input: Record<string, unknown> = {},
        action = "workspace",
      ) =>
        store.execute(action, {
          sessionToken: login.sessionToken,
          operation,
          input,
        }),
      voice: (characters: number) =>
        store.execute("workspace", {
          sessionToken: login.sessionToken,
          operation: "reserve-provider",
          input: { feature: "narration", characters },
        }),
      relogin: async () => {
        login = await store.execute("login", { email, password });
      },
    };
  }
  return {
    store,
    account,
    tick: (value: number) => {
      now = value;
    },
  };
}

test("la voz natural gratuita es una muestra semanal que nunca se cobra a medias", async (t) => {
  const { account, tick } = await setup(t);
  const adult = await account("voz@example.invalid");
  assert.equal((await adult.voice(1000)).allowed, true);
  // 1000 + 600 exceeds 1500: refused whole, the reader falls back to the device voice.
  const refused = await adult.voice(600);
  assert.equal(refused.allowed, false);
  assert.equal(refused.reason, "plan_allowance");
  assert.equal(refused.limit, plans.free.voiceCharacters);
  assert.equal(refused.used, 1000);
  assert.equal((await adult.voice(500)).allowed, true);
  assert.equal((await adult.voice(1)).allowed, false);
  // Monday 00:00 in Lima opens a new week.
  tick(Date.UTC(2026, 8, 7, 5));
  await adult.relogin();
  assert.equal((await adult.voice(1500)).allowed, true);
  const summary = await adult.rpc("plan-allowances");
  assert.deepEqual(summary.voice, { used: 1500, limit: 1500 });
});

test("un rechazo por la cuota semanal no gasta la ventana de diez minutos", async (t) => {
  const { account } = await setup(t);
  const adult = await account("ventana@example.invalid");
  // 24 refused requests would exhaust the 10-minute call window if they counted.
  for (let i = 0; i < 30; i++)
    assert.equal((await adult.voice(1501)).allowed, false);
  assert.equal((await adult.voice(1500)).allowed, true);
});

test("el piloto escolar amplía voz, ilustraciones, historial y resumen imprimible del adulto", async (t) => {
  const { account, store } = await setup(t);
  const teacher = await account("docente@example.invalid");
  const free = await teacher.rpc("plan-allowances");
  assert.equal(free.plan, plans.free.label);
  assert.equal(free.printableSummary, false);
  assert.equal(free.historyWeeks, plans.free.historyWeeks);
  assert.deepEqual(free.illustrations, { used: 0, limit: 1 });
  assert.equal((await teacher.rpc("reserve-illustration")).allowed, true);
  assert.equal((await teacher.rpc("reserve-illustration")).allowed, false);

  const { workspaceId } = await teacher.rpc("create", {
    kind: "school",
    name: "Aula con piloto",
  });
  store.grantPilot({
    workspaceId,
    seats: 50,
    days: 30,
    operator: "OPS",
    reference: "PLAN-1",
  });
  const school = await teacher.rpc("plan-allowances");
  assert.equal(school.plan, plans.school.label);
  assert.equal(school.printableSummary, true);
  assert.equal(school.historyWeeks, plans.school.historyWeeks);
  // Per adult, it does not grow with the 50 seats of the pilot.
  assert.equal(school.voice.limit, plans.school.voiceCharacters);
  assert.deepEqual(school.illustrations, {
    used: 1,
    limit: plans.school.illustratedBooks,
  });
  assert.equal((await teacher.rpc("reserve-illustration")).allowed, true);
  // Reading the summary never consumes an allowance.
  assert.equal((await teacher.rpc("plan-allowances")).illustrations.used, 2);
});

test("el tope de plataforma protege el coste aunque cada adulto tenga cupo", async (t) => {
  const { account } = await setup(t);
  const previous = process.env.LEECONTIGO_MAX_ILLUSTRATED_BOOKS_PER_WEEK;
  process.env.LEECONTIGO_MAX_ILLUSTRATED_BOOKS_PER_WEEK = "1";
  t.after(() => {
    if (previous === undefined)
      delete process.env.LEECONTIGO_MAX_ILLUSTRATED_BOOKS_PER_WEEK;
    else process.env.LEECONTIGO_MAX_ILLUSTRATED_BOOKS_PER_WEEK = previous;
  });
  const first = await account("primera@example.invalid");
  const second = await account("segunda@example.invalid");
  assert.equal((await first.rpc("reserve-illustration")).allowed, true);
  const pooled = await second.rpc("reserve-illustration");
  assert.equal(pooled.allowed, false);
  assert.equal(pooled.platformLimit, true);
  assert.equal((await second.rpc("plan-allowances")).illustrations.used, 0);
});

test("una variable de tope vacía usa el valor por defecto en lugar de apagar la función", async (t) => {
  const { account } = await setup(t);
  const previous = process.env.LEECONTIGO_MAX_VOICE_CHARACTERS_PER_WEEK;
  process.env.LEECONTIGO_MAX_VOICE_CHARACTERS_PER_WEEK = " ";
  t.after(() => {
    if (previous === undefined)
      delete process.env.LEECONTIGO_MAX_VOICE_CHARACTERS_PER_WEEK;
    else process.env.LEECONTIGO_MAX_VOICE_CHARACTERS_PER_WEEK = previous;
  });
  const adult = await account("vacia@example.invalid");
  // With a zero pool this request would be refused as a platform limit.
  assert.deepEqual(await adult.voice(100), { allowed: true });
});

test("la prueba institucional se nombra como tal y ya incluye el resumen imprimible", async (t) => {
  const { account } = await setup(t);
  const director = await account("direccion@example.invalid");
  const { workspaceId } = await director.rpc("create", {
    kind: "school",
    name: "Colegio en prueba",
  });
  await director.rpc("activate-starter", { workspaceId });
  const trial = await director.rpc("plan-allowances");
  assert.equal(trial.plan, plans.schoolTrial.label);
  assert.equal(trial.printableSummary, true);
  assert.equal(trial.voice.limit, plans.schoolTrial.voiceCharacters);
});

test("el historial semanal depende del plan del espacio: 4 semanas gratis y 12 con piloto", async (t) => {
  const { account, store } = await setup(t);
  const adult = await account("historial@example.invalid");
  const learning = (operation: string, input: Record<string, unknown>) =>
    adult.rpc(operation, input, "learning");
  const { workspaceId } = await adult.rpc("create", {
    kind: "family",
    name: "Casa con historial",
  });
  await adult.rpc("activate-starter", { workspaceId });
  const profile = await learning("profile", {
    workspaceId,
    alias: "Sol",
    level: "inicial",
    synthetic: true,
  });
  const report = () =>
    learning("weekly-report", { workspaceId, profileId: profile.id });
  const free = await report();
  assert.equal(free.weeks.length, plans.free.historyWeeks);
  assert.deepEqual(free.summary, { weeks: 4, printable: false });
  store.grantPilot({
    workspaceId,
    seats: 3,
    days: 30,
    operator: "OPS",
    reference: "HIST-1",
  });
  const family = await report();
  assert.equal(family.weeks.length, plans.family.historyWeeks);
  assert.deepEqual(family.summary, { weeks: 12, printable: true });
  // Consecutive Mondays, newest first.
  assert.equal(
    Date.parse(family.weeks[0].id) - Date.parse(family.weeks[11].id),
    11 * 7 * 86_400_000,
  );
});
