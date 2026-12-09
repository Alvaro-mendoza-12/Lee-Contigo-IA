import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { openAccount, grantPilot } from "./helpers/comercial";
import {
  addReader,
  assignSample,
  getEntry,
  openReader,
  answer,
} from "./helpers/aula";
import { samples, stages, type Stage } from "../../lib/learning";

test("una familia utiliza las tres plazas y acompaña avances independientes en tres etapas", async ({
  page,
  browser,
  baseURL,
}) => {
  await openAccount(page, "tres-" + randomUUID() + "@example.test");
  await page.getByLabel("Nombre del espacio").fill("Familia Brotitos");
  await page.getByLabel("Tipo de espacio").selectOption("family");
  await page.getByRole("button", { name: "Crear espacio" }).click();
  await grantPilot(page, 3);
  const panel = page.url();
  await page.goto(panel + "&seccion=plan");
  const payment = page.getByRole("region", { name: "Muestra de pago" });
  await expect(
    payment.getByLabel("Plan de muestra").locator("option"),
  ).toHaveText(["Familia mensual", "Familia anual"]);
  await expect(payment).toContainText("3 plazas");
  await page.goto(panel);
  await page.getByRole("link", { name: "Abrir el aula de lectura" }).click();
  await expect(
    page.getByRole("heading", { name: "Lecturas en familia" }),
  ).toBeVisible();
  const aula = page.url();
  const readers: { alias: string; stage: Stage; outcome: string }[] = [
    {
      alias: "Luna",
      stage: "inicial",
      outcome: "Resolvió la pregunta al primer intento",
    },
    {
      alias: "Río",
      stage: "fluidez",
      outcome: "Resolvió la pregunta con pista",
    },
    { alias: "Sol", stage: "interpretacion", outcome: "Para conversar juntos" },
  ];
  for (const { alias, stage } of readers) {
    await addReader(page, alias, stage);
    await assignSample(page, stage, alias + " · " + stages[stage].name);
  }
  await page.goto(panel);
  await expect(page.getByText(/3 de 3 plazas ocupadas/)).toBeVisible();
  for (const [i, { alias, stage, outcome }] of readers.entries()) {
    await page.goto(aula);
    const code = await getEntry(page, alias);
    const ctx = await browser.newContext({ baseURL });
    try {
      const student = await ctx.newPage();
      await openReader(student, code, alias, stage);
      for (const other of readers.filter((p) => p.alias !== alias))
        await expect(
          student.getByRole("link", { name: samples[other.stage].title }),
        ).toHaveCount(0);
      const sample = samples[stage];
      if (i) {
        await answer(student, sample.choices[(sample.correct + 1) % 3]);
        await expect(
          student.getByRole("status").filter({ hasText: "Una pista para ti" }),
        ).toContainText(sample.hint);
        await student.reload();
        await expect(
          student.getByRole("status").filter({ hasText: "Una pista para ti" }),
        ).toContainText(sample.hint);
      }
      await answer(
        student,
        sample.choices[i === 2 ? (sample.correct + 1) % 3 : sample.correct],
      );
      await expect(
        student.getByText("1 de 1 lectura terminada."),
      ).toBeVisible();
    } finally {
      await ctx.close();
    }
    const refresh = page.getByRole("button", {
      name: "Actualizar avance y permisos",
    });
    if (!(await refresh.isVisible()))
      await page.getByText("Herramientas del espacio", { exact: true }).click();
    await page
      .getByRole("button", { name: "Actualizar avance y permisos" })
      .click();
    await expect(page.getByText(outcome, { exact: true })).toBeVisible();
  }
});
