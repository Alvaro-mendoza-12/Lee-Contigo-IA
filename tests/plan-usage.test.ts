import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, type TestContext } from "node:test";
import { openAccounts } from "../servidor-cuentas/store.mjs";
import { registrationPolicies } from "../servidor-cuentas/registration-policies.mjs";
import limits from "../servidor-cuentas/plan-limits.json" with { type: "json" };

async function setup(t: TestContext) {
  const dir = mkdtempSync(join(tmpdir(), "lc-plans-"));
  let now = Date.UTC(2026, 8, 1, 15);
  const db = openAccounts(join(dir, "test.sqlite"), () => now, null);
  t.after(() => {
    db.close();
    rmSync(dir, { recursive: true, force: true });
  });
  const email = "familia@example.invalid";
  let login = await db.execute("register", {
    email,
    password: "Contraseña solo de prueba",
    adult: true,
    ...registrationPolicies,
    inviteCode: db.issue("invite", email),
  });
  const rpc = (
    operation: string,
    input: Record<string, unknown> = {},
    action = "workspace",
  ) =>
    db.execute(action, { sessionToken: login.sessionToken, operation, input });
  const { workspaceId } = await rpc("create", {
    name: "Familia de prueba",
    kind: "family",
  });
  await rpc("activate-starter", { workspaceId });
  return {
    db,
    rpc,
    workspaceId,
    tick: async (value: number) => {
      now = value;
      login = await db.execute("login", {
        email,
        password: "Contraseña solo de prueba",
      });
    },
  };
}

test("inicio gratuito limita perfiles y materiales, y conserva la lectura al alcanzar la cuota de asignación", async (t) => {
  const { db, rpc, workspaceId, tick } = await setup(t);
  const create = (alias: string) =>
    rpc(
      "profile",
      { workspaceId, alias, level: "inicial", synthetic: true },
      "learning",
    );
  const profile = await create("Sol");
  await assert.rejects(() => create("Nube"), { message: "capacity_exceeded" });
  const material = (i: number) => ({
    workspaceId,
    title: "Práctica " + i,
    passage: "Lila leyó un libro en el huerto y miró las nubes.",
    question: "¿Qué encontró?",
    choices: ["Luz", "Luna", "Libro"],
    correct: 2,
    hint: "Vuelve a la primera frase.",
    level: "inicial",
    rights: true,
  });
  for (let i = 0; i < limits.free.materials; i++)
    await rpc("save-material", material(i), "learning");
  await assert.rejects(() => rpc("save-material", material(99), "learning"), {
    message: "material_quota",
  });
  // A paid seat cycle is not required for catalog activities, and duplicate assignments cost nothing.
  const pick = (activityKey: string) =>
    rpc(
      "path-assign",
      {
        workspaceId,
        profileId: profile.id,
        activityKey,
        target: "profile",
        rights: true,
      },
      "learning",
    );
  const dashboard = await rpc("summary", { workspaceId });
  assert.equal(dashboard.usage.materials.used, 3);
  const { pathwayCatalog } =
    await import("../servidor-cuentas/pathway-catalog.mjs");
  const entries = pathwayCatalog.filter((x) => x.level === "inicial");
  for (const item of entries.slice(0, 5)) await pick(item.key);
  assert.equal((await pick(entries[0].key)).assigned, 0);
  await assert.rejects(() => pick(entries[5].key), {
    message: "assignment_quota",
  });
  const report = await rpc(
    "path-report",
    { workspaceId, profileId: profile.id },
    "learning",
  );
  assert.equal(report.history.length, 5);
  const { code } = await rpc(
    "entry",
    { workspaceId, profileId: profile.id },
    "learning",
  );
  const { studentToken } = await db.execute("learning", {
    operation: "enter",
    input: {},
    studentToken: code,
  });
  const work = await db.execute("learning", {
    operation: "student-work",
    input: {},
    studentToken,
  });
  assert.equal(work.tasks.length, 5);
  await tick(Date.UTC(2026, 8, 7, 5));
  assert.equal((await pick(entries[5].key)).assigned, 1);
  assert.equal(
    (await rpc("summary", { workspaceId })).usage.assignments.used,
    1,
  );
});

test("cuota de IA persiste por cuenta, y la prueba institucional vence sin volver a empezar ni perder el acceso", async (t) => {
  const { rpc, tick } = await setup(t);
  const { workspaceId } = await rpc("create", {
    name: "Escuela de prueba",
    kind: "school",
  });
  await rpc("activate-starter", { workspaceId });
  assert.equal(
    (await rpc("summary", { workspaceId })).license.capacity,
    limits.schoolTrial.seats,
  );
  const other = await rpc("create", {
    name: "Segundo colegio",
    kind: "school",
  });
  await assert.rejects(() => rpc("activate-starter", other), {
    message: "starter_already_used",
  });
  const attempts = await Promise.all(
    Array.from({ length: 4 }, () => rpc("reserve-story")),
  );
  assert.equal(attempts.filter((x) => x.allowed).length, 2);
  assert.equal((await rpc("story-usage")).used, 2);
  await tick(Date.UTC(2026, 8, 15, 15));
  assert.equal((await rpc("story-usage")).used, 0);
  const trial = (await rpc("summary", { workspaceId })).license;
  assert.equal(trial.source, "starter");
  assert.equal(trial.active, true);
  // Six weeks after the sign-up the trial ends; activating it again does not
  // restart it, and the school continues on «Colegio gratuito».
  await tick(Date.UTC(2026, 8, 1, 15) + limits.schoolTrial.days * 86_400_000);
  await rpc("activate-starter", { workspaceId });
  const result = await rpc("summary", { workspaceId });
  assert.equal(result.license.source, "school-free");
  assert.equal(result.license.active, true);
  assert.equal(result.license.capacity, limits.schoolFree.seats);
  assert.equal(result.usage.label, limits.schoolFree.label);
});
