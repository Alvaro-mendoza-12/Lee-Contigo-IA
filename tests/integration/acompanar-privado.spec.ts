import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { randomUUID } from "node:crypto";
import { grantPilot, openAccount } from "./helpers/comercial";
import { addReader } from "./helpers/aula";
import { getStory } from "../../lib/stories";

test("el acompañamiento muestra el historial y la meta del lector elegido y exige sesión adulta", async ({
  page,
  browser,
}) => {
  const alias = "Luna";
  await openAccount(page, "acompanar-" + randomUUID() + "@example.test");
  await page.getByLabel("Nombre del espacio").fill("Casa Jacarandá");
  await page.getByLabel("Tipo de espacio").selectOption("family");
  await page.getByRole("button", { name: "Crear espacio" }).click();
  await grantPilot(page, 3);
  const space = new URL(page.url()).searchParams.get("espacio")!;
  await page.goto("/aula?espacio=" + space);
  await addReader(page, alias, "fluidez");
  await addReader(page, "Sol", "inicial");
  await page.goto("/acompanar?espacio=" + space);
  await expect(
    page.getByText("Selecciona un lector de este espacio"),
  ).toBeVisible();
  await page.getByLabel("Lector que acompañas").selectOption({ label: alias });
  await page.getByRole("button", { name: "Ver seguimiento" }).click();
  await expect(
    page.getByRole("heading", { name: "El recorrido de Luna" }),
  ).toBeVisible();
  await expect(
    page.getByText("Aún no hay actividades terminadas.", { exact: false }),
  ).toBeVisible();
  const privateUrl = page.url();
  await expect(
    page.getByRole("link", { name: "Ver la ruta individual" }),
  ).toHaveAttribute("href", /\/aula\/ruta\?espacio=.*&perfil=/);
  const axe = await new AxeBuilder({ page })
    .include("#contenido")
    .withTags(["wcag2a", "wcag2aa"])
    .analyze();
  expect(axe.violations.map((v) => v.id)).toEqual([]);
  await page.getByRole("link", { name: "Consultar y ajustar la meta" }).click();
  await expect(page).toHaveURL(/\/aula\/semana\?espacio=.*&perfil=/);
  await page.goto(privateUrl);
  const story = getStory("semilla-viajera")!;
  const storyChoice = page.getByLabel("¿Qué historia van a leer?");
  const goal = page.getByRole("radio", { name: /Explicar lo leído/ });
  const during = page.getByRole("button", { name: /2\. Durante la lectura/ });
  const after = page.getByRole("button", { name: /3\. Al terminar/ });
  const resume = page.getByRole("link", { name: "Empezar lectura acompañada" });
  await storyChoice.selectOption(story.id);
  await goal.check();
  await during.click();
  await resume.click();
  const nextPage = page.getByRole("button", { name: "Página siguiente" });
  await nextPage.click();
  await page.getByRole("link", { name: "Volver a Acompañar" }).click();
  await expect(storyChoice).toHaveValue(story.id);
  await expect(goal).toBeChecked();
  await expect(during).toHaveAttribute("aria-pressed", "true");
  await expect(
    page.getByRole("heading", { name: "El recorrido de Luna" }),
  ).toBeVisible();
  await resume.click();
  await expect(page.getByText(/^Página 2 de /)).toBeVisible();
  for (let i = 2; i < story.versions.paso.paragraphs.length; i++)
    await nextPage.click();
  await page.getByRole("link", { name: "Vamos a pensar" }).click();
  await expect(
    page.getByRole("link", { name: "Volver a leer" }),
  ).toHaveAttribute("href", /objetivo=explicar.*perfil=/);
  for (const [index, question] of story.versions.paso.questions.entries()) {
    await page
      .getByRole("radio", {
        name: question.options[question.correct],
        exact: true,
      })
      .check();
    await page.getByRole("button", { name: "Comprobar respuesta" }).click();
    await page
      .getByRole("button", {
        name: index === 2 ? "Ver mis descubrimientos" : "Siguiente pregunta",
      })
      .click();
  }
  await expect(
    page.getByText(/Cuenten la historia en dos frases/),
  ).toBeVisible();
  await page.getByRole("link", { name: "Cerrar en Acompañar" }).click();
  await expect(
    page.getByRole("heading", { name: "El recorrido de Luna" }),
  ).toBeVisible();
  await expect(storyChoice).toHaveValue(story.id);
  await expect(goal).toBeChecked();
  await expect(after).toHaveAttribute("aria-pressed", "true");

  await page.goto("/acompanar?espacio=" + space + "&perfil=" + randomUUID());
  await expect(
    page.getByRole("heading", { name: "El recorrido de Luna" }),
  ).toHaveCount(0);
  const guest = await browser.newContext({
    baseURL: new URL(privateUrl).origin,
  });
  try {
    const empty = await guest.newPage();
    await empty.goto(privateUrl);
    await expect(empty).toHaveURL(/\/cuenta/);
    await expect(
      empty.getByRole("heading", { name: "Mis lectores" }),
    ).toHaveCount(0);
    await expect(
      empty.getByRole("heading", { name: "Preparen su momento juntos" }),
    ).toHaveCount(0);
  } finally {
    await guest.close();
  }
});
