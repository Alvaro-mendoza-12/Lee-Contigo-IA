import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { randomUUID } from "node:crypto";
import {
  literacyWorkshop,
  workshopTransfer,
  type WorkshopLesson,
} from "../../lib/literacy-workshop";
import { addReader, getEntry } from "./helpers/aula";
import { grantPilot, openAccount } from "./helpers/comercial";

async function answerWorkshop(page: Page, lesson: WorkshopLesson, start = 0) {
  const remaining = lesson.questions.slice(start);
  for (const [index, question] of remaining.entries()) {
    await page
      .getByRole("radio", {
        name: question.choices[question.correct],
        exact: true,
      })
      .check();
    await page.getByRole("button", { name: "Comprobar mi respuesta" }).click();
    await page
      .getByRole("button", {
        name:
          index === remaining.length - 1
            ? "Ir a escribir"
            : "Siguiente actividad",
      })
      .click();
  }
}

test("el taller enlaza dos prácticas con las observaciones adultas y mantiene privado el borrador", async ({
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
  await expect(page).toHaveURL(/\/aula\?espacio=/);
  const classroom = page.url();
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
  await expect(assignments.getByText(/^Registrar apoyo/)).toHaveCount(0);
  await assignments
    .getByRole("link", { name: "Abrir guía de " + lesson.title })
    .click();
  await expect(page).toHaveURL(/#guia-taller$/);
  const guide = page.getByRole("region", { name: "Qué observar al acompañar" });
  for (const criterion of Object.values(lesson.criteria))
    await expect(guide.getByText(criterion, { exact: true })).toBeVisible();
  await guide.getByText("Cómo acompañar la resolución").click();
  await expect(
    guide.getByText(/qué quiere averiguar y explique por qué eligió/),
  ).toBeVisible();
  await guide.getByText("Cómo observar «tubo» y «tuvo»").click();
  await expect(guide.getByText(/dos frases nuevas/)).toBeVisible();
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
    await expect(
      child.getByText(/Puedes retomar esta práctica en el mismo navegador/),
    ).toBeVisible();
    const firstQuestion = lesson.questions[0];
    await child
      .getByRole("radio", {
        name: firstQuestion.choices[firstQuestion.correct],
        exact: true,
      })
      .check();
    await child.getByRole("button", { name: "Comprobar mi respuesta" }).click();
    await child.getByRole("button", { name: "Siguiente actividad" }).click();
    await child.reload();
    const secondActivity = child.getByText(
      `Actividad 2 de ${lesson.questions.length + 1}`,
    );
    await expect(secondActivity).toBeVisible();
    await page.reload();
    await expect(
      assignments.getByText("Pendiente", { exact: true }),
    ).toBeVisible();

    const access = await page.context().newPage();
    let freshCode: string;
    try {
      await access.goto(classroom);
      freshCode = await getEntry(access, "Sauce ejemplo");
    } finally {
      await access.close();
    }
    await childContext.clearCookies();
    await child.goto("/aprender");
    await child.getByLabel("Código de estudiante").fill(freshCode);
    await child.getByRole("button", { name: "Abrir mis lecturas" }).click();
    await child.getByRole("link", { name: new RegExp(lesson.title) }).click();
    await expect(secondActivity).toBeVisible();
    await answerWorkshop(child, lesson, 1);
    await expect(
      child.getByText(lesson.writing.plan, { exact: true }),
    ).toBeVisible();
    await child.reload();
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
      await child.evaluate(() => JSON.stringify(localStorage)),
    ).not.toContain(draft);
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
    const finishedURL = child.url();
    await child
      .getByRole("link", { name: "Practicar «tubo» y «tuvo»" })
      .click();
    await expect(
      child.getByRole("heading", { name: "Palabras que suenan igual" }),
    ).toBeVisible();
    await expect(
      child.getByText("Agua para las plantas · Frase 1 de 2"),
    ).toBeVisible();
    await child.getByRole("textbox", { name: "Tu respuesta" }).fill("tubo");
    await child.getByRole("button", { name: "Comprobar" }).click();
    await expect(child.getByText("¡Bien escrito!")).toBeVisible();
    await child.getByRole("button", { name: "Siguiente frase" }).click();
    await child.getByRole("button", { name: "tuvo", exact: true }).click();
    await child.getByRole("button", { name: "Comprobar" }).click();
    await child
      .getByRole("button", { name: "Escribir mi propia frase" })
      .click();
    await child
      .getByRole("region", { name: "Ahora una frase tuya" })
      .getByRole("link", { name: "Volver a mi taller" })
      .click();
    await expect(child).toHaveURL(finishedURL);
    await child.getByRole("link", { name: "Volver a mis lecturas" }).click();
    const completed = child.getByRole("link", {
      name: /Terminada · Ver resultado/,
    });
    await completed.click();
    await expect(
      child.getByRole("heading", { name: "Práctica terminada" }),
    ).toBeVisible();
    await child.getByRole("link", { name: "Volver a practicar" }).click();
    await expect(
      child.getByText(/Tu avance anterior sigue guardado/),
    ).toBeVisible();
    await expect(
      child.getByText(`Actividad 1 de ${lesson.questions.length + 1}`),
    ).toBeVisible();
    await child.getByRole("link", { name: "Resultado de mi práctica" }).click();
    await expect(child).toHaveURL(finishedURL);
    await child.getByRole("link", { name: "Volver a mis lecturas" }).click();
    await page.reload();
    await expect(
      assignments.getByText("Marcada como terminada", { exact: true }),
    ).toBeVisible();
    const record = (adultPage: Page, title: string) =>
      adultPage
        .getByRole("region", { name: "Prácticas del taller" })
        .getByRole("listitem")
        .filter({
          has: adultPage.getByRole("link", { name: "Abrir guía de " + title }),
        });
    const first = record(page, lesson.title);
    await first.getByText(/^Registrar apoyo/).click();
    await first
      .getByLabel("Comprensión", { exact: true })
      .selectOption("independiente");
    await first
      .getByLabel("Resolución de problemas", { exact: true })
      .selectOption("en_proceso");
    await first.getByRole("button", { name: "Guardar observaciones" }).click();
    await expect(first.getByRole("status")).toHaveText(
      "Observaciones de la práctica guardadas.",
    );
    await expect(
      page.getByRole("complementary", { name: "Próximo paso del taller" }),
    ).toContainText("Próximo paso en resolución de problemas");

    const parallel = await page.context().newPage();
    try {
      await parallel.goto(page.url());
      const otherEdit = record(parallel, lesson.title);
      await otherEdit.getByText(/^Registrar apoyo/).click();
      await otherEdit
        .getByLabel("Comprensión", { exact: true })
        .selectOption("en_proceso");
      await first
        .getByLabel("Comprensión", { exact: true })
        .selectOption("juntos");
      await first
        .getByRole("button", { name: "Guardar observaciones" })
        .click();
      await expect(first.getByRole("status")).toHaveText(
        "Observaciones de la práctica guardadas.",
      );
      await otherEdit
        .getByRole("button", { name: "Guardar observaciones" })
        .click();
      await expect(otherEdit.getByRole("status")).toContainText(
        "Otra persona guardó cambios",
      );
      await otherEdit
        .getByRole("button", { name: "Cargar lo guardado" })
        .click();
      await expect(
        otherEdit.getByLabel("Comprensión", { exact: true }),
      ).toHaveValue("juntos");
    } finally {
      await parallel.close();
    }

    const another = literacyWorkshop.fluidez;
    await assignments
      .getByText("Asignar una práctica del taller", { exact: true })
      .click();
    await assignments
      .getByLabel("Texto de la práctica")
      .selectOption("primera");
    await assignments.getByRole("button", { name: "Asignar práctica" }).click();
    await expect(
      record(page, another.title).getByText("Pendiente"),
    ).toBeVisible();
    await child.reload();
    await child.getByRole("link", { name: new RegExp(another.title) }).click();
    await answerWorkshop(child, another);
    await child.getByRole("button", { name: "Empezar a escribir" }).click();
    await child.getByRole("button", { name: "Revisar mi texto" }).click();
    await child.getByRole("button", { name: "Terminar práctica" }).click();
    await expect(
      child.getByRole("heading", { name: "Práctica terminada" }),
    ).toBeVisible();
    await page.reload();
    const second = record(page, another.title);
    await second.getByText(/^Registrar apoyo/).click();
    await second
      .getByLabel("Comprensión", { exact: true })
      .selectOption("independiente");
    await second.getByRole("button", { name: "Guardar observaciones" }).click();
    await expect(second.getByRole("status")).toHaveText(
      "Observaciones de la práctica guardadas.",
    );
    await page.reload();
    await assignments.getByText(/^Comparar dos textos/).click();
    const reading = assignments
      .getByRole("heading", { name: "Comprensión" })
      .locator("..");
    await expect(
      reading.getByText("Lo hizo con ayuda", { exact: true }),
    ).toBeVisible();
    await expect(
      reading.getByText("Lo hizo por su cuenta", { exact: true }),
    ).toBeVisible();
    const problem = assignments
      .getByRole("heading", { name: "Resolución de problemas" })
      .locator("..");
    await expect(
      problem.getByText("Sin observar", { exact: true }),
    ).toBeVisible();
    await page.setViewportSize({ width: 390, height: 780 });
    await record(page, another.title)
      .getByText(/^Registrar apoyo/)
      .click();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(390);
    expect(
      (await new AxeBuilder({ page }).include("#practicas-taller").analyze())
        .violations,
    ).toEqual([]);
  } finally {
    await childContext.close();
  }
});
