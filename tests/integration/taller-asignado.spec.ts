import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { randomUUID } from "node:crypto";
import { workshopTransfer } from "../../lib/literacy-workshop";
import { addReader, getEntry } from "./helpers/aula";
import { grantPilot, openAccount } from "./helpers/comercial";

test("una práctica asignada enlaza el plan adulto y el taller del lector sin enviar su borrador", async ({
  page,
  browser,
  baseURL,
}) => {
  const lesson = workshopTransfer.fluidez;
  await openAccount(page, `taller-${randomUUID()}@example.invalid`);
  await page.getByLabel("Nombre del espacio").fill("Familia de práctica");
  await page.getByLabel("Tipo de espacio").selectOption("family");
  await page.getByRole("button", { name: "Crear espacio" }).click();
  await grantPilot(page, 3);
  await page.getByRole("link", { name: "Abrir el aula de lectura" }).click();
  await addReader(page, "Sauce ejemplo", "fluidez");
  const code = await getEntry(page, "Sauce ejemplo");
  await page.getByRole("link", { name: "Plan y avance semanal" }).click();
  await page
    .getByText("Asignar una práctica del taller", { exact: true })
    .click();
  await page.getByLabel("Texto de la práctica").selectOption("nuevo");
  await page.getByRole("button", { name: "Asignar práctica" }).click();
  await expect(page.getByText("Práctica asignada a un lector.")).toBeVisible();
  const assignments = page.getByRole("region", {
    name: "Prácticas del taller",
  });
  await expect(
    assignments.getByRole("listitem").getByText(lesson.title, { exact: true }),
  ).toBeVisible();
  await expect(
    assignments.getByText("Pendiente", { exact: true }),
  ).toBeVisible();
  await assignments
    .getByRole("link", { name: "Abrir guía de " + lesson.title })
    .click();
  await expect(page).toHaveURL(/#guia-taller$/);
  const guide = page.getByRole("region", { name: "Qué observar al acompañar" });
  for (const criterion of Object.values(lesson.criteria))
    await expect(guide.getByText(criterion, { exact: true })).toBeVisible();
  await guide.getByRole("link", { name: "Volver al plan semanal" }).click();
  await expect(assignments).toBeVisible();

  const childContext = await browser.newContext({
    baseURL,
    viewport: { width: 320, height: 680 },
  });
  const child = await childContext.newPage();
  try {
    await child.goto("/aprender");
    await child.getByLabel("Código de estudiante").fill(code);
    await child.getByRole("button", { name: "Abrir mis lecturas" }).click();
    await expect(
      child.getByRole("heading", { name: "Las lecturas de Sauce ejemplo" }),
    ).toBeVisible();
    await child.getByRole("link", { name: new RegExp(lesson.title) }).click();
    await expect(
      child.getByRole("heading", { name: lesson.title }),
    ).toBeVisible();
    await expect(
      child.getByRole("navigation", { name: "Etapas del taller" }),
    ).toHaveCount(0);
    await expect(
      child.getByRole("region", { name: "Qué observar al acompañar" }),
    ).toHaveCount(0);
    for (const [index, question] of lesson.questions.entries()) {
      await child
        .getByRole("radio", {
          name: question.choices[question.correct],
          exact: true,
        })
        .check();
      await child
        .getByRole("button", { name: "Comprobar mi respuesta" })
        .click();
      await child
        .getByRole("button", {
          name:
            index === lesson.questions.length - 1
              ? "Ir a escribir"
              : "Siguiente actividad",
        })
        .click();
    }
    await expect(
      child.getByText(lesson.writing.plan, { exact: true }),
    ).toBeVisible();
    await child.getByRole("button", { name: "Empezar a escribir" }).click();
    await expect(
      child.getByRole("heading", { name: "Escribe tu idea" }),
    ).toBeFocused();
    await child.getByRole("button", { name: "Revisar mi texto" }).click();
    await expect(child.getByText(/Si escribiste en el cuaderno/)).toBeVisible();
    await expect(
      child.getByRole("button", { name: "Terminar práctica" }),
    ).toBeEnabled();
    await child.getByRole("button", { name: "Volver al borrador" }).click();
    const draft = "Borrador temporal para comprobar privacidad";
    await child.getByRole("textbox", { name: "Mi borrador" }).fill(draft);
    await child.getByRole("button", { name: "Revisar mi texto" }).click();
    expect(
      await child.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(320);
    expect(
      (await new AxeBuilder({ page: child }).analyze()).violations,
    ).toEqual([]);
    const finishing = child.waitForRequest(
      (request) =>
        request.method() === "POST" &&
        request.url().includes("/taller-lectura"),
    );
    await child.getByRole("button", { name: "Terminar práctica" }).click();
    expect((await finishing).postData() ?? "").not.toContain(draft);
    await expect(child).toHaveURL(/resultado=guardado$/);
    await expect(
      child.getByRole("heading", { name: "Práctica terminada" }),
    ).toBeVisible();
    await expect(
      child.getByText("Tu acompañante ya puede ver tu avance."),
    ).toBeVisible();
    await expect(child).toHaveTitle(
      "Taller de lectura y escritura · LeeContigo IA",
    );
    expect(
      await child.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(320);
    expect(
      (await new AxeBuilder({ page: child }).analyze()).violations,
    ).toEqual([]);
    await child.getByRole("link", { name: "Volver a mis lecturas" }).click();
    await expect(
      child.getByRole("link", { name: /Terminada · Volver a practicar/ }),
    ).toBeVisible();
    await page.reload();
    await expect(
      assignments.getByText("Marcada como terminada", { exact: true }),
    ).toBeVisible();
  } finally {
    await childContext.close();
  }
});
