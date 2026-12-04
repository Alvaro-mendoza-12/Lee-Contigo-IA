import { expect, type Page } from "@playwright/test";
import { samples, stages, type Stage } from "../../../lib/learning";

export async function openMaterials(page: Page) {
  await expect(
    page.getByRole("main").getByRole("heading", { level: 1 }),
  ).toHaveText(/^(Lecturas en familia|Aula de lectura|Mi lectura)$/);
  const summary = page.getByText("Preparar y reutilizar materiales", {
    exact: true,
  });
  const library = page.getByRole("heading", {
    name: "Biblioteca de materiales",
  });
  await expect(
    summary.or(library).filter({ visible: true }).first(),
  ).toBeVisible();
  if (!(await library.isVisible())) await summary.click();
}
export async function addReader(page: Page, alias: string, level: Stage) {
  const form = page
    .locator("form")
    .filter({ has: page.getByRole("button", { name: "Guardar lector" }) });
  const toggle = page
    .getByRole("link", {
      name: /Crear el primer lector ficticio|Crear mi perfil ficticio/,
    })
    .or(page.getByText("Añadir lector", { exact: true }));
  await expect(form.or(toggle).filter({ visible: true }).first()).toBeVisible();
  if (!(await form.isVisible()))
    await toggle.filter({ visible: true }).first().click();
  await form.getByLabel("Alias del lector").fill(alias);
  await form.getByLabel("Etapa de lectura").selectOption(level);
  await form.getByRole("checkbox", { name: /Este lector es ficticio/ }).check();
  await form.getByRole("button", { name: "Guardar lector" }).click();
  await expect(
    page.getByRole("link", { name: "Ver progreso de " + alias }),
  ).toBeVisible();
}
export async function assignSample(
  page: Page,
  level: Stage,
  destination: string,
) {
  await openMaterials(page);
  const form = page
    .locator("form")
    .filter({ has: page.getByLabel("Material de partida") });
  await form.getByLabel("Para quién").selectOption({ label: destination });
  await form.getByLabel("Material de partida").selectOption(level);
  await form
    .getByRole("checkbox", { name: /Es material de LeeContigo/ })
    .check();
  await form.getByRole("button", { name: "Asignar lectura" }).click();
  await expect(
    page.getByRole("link", { name: samples[level].title, exact: true }),
  ).toBeVisible();
}
export async function getEntry(page: Page, alias: string) {
  await page.getByRole("link", { name: "Ver progreso de " + alias }).click();
  await expect(
    page.getByRole("heading", { name: "Progreso de " + alias }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Crear código de estudiante" })
    .click();
  return page
    .locator("strong")
    .filter({ hasText: /^[0-9A-F]{4}( [0-9A-F]{4}){3}$/ })
    .innerText();
}
export async function openReader(
  page: Page,
  code: string,
  alias: string,
  stage: Stage,
) {
  await page.goto("/aprender");
  await page.getByLabel("Código de estudiante").fill(code);
  await page.getByRole("button", { name: "Abrir mis lecturas" }).click();
  await expect(
    page.getByRole("heading", { name: "Las lecturas de " + alias }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: samples[stage].title }),
  ).toBeVisible();
  await expect(
    page.getByText(stages[stage].name, { exact: true }),
  ).toBeVisible();
}
export async function answer(page: Page, choice: string) {
  await page.getByRole("radio", { name: choice, exact: true }).check();
  await page.getByRole("button", { name: "Comprobar mi respuesta" }).click();
}
