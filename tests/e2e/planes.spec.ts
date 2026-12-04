import AxeBuilder from "@axe-core/playwright";
import { test, expect } from "@playwright/test";

test("una familia puede comparar condiciones y abrir su alta desde móvil o escritorio", async ({
  page,
}) => {
  await page.goto("/planes");
  await expect(
    page.getByRole("heading", { name: "Planes de lectura", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Familia", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Colegio", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Pagar · solo demostración" }),
  ).toBeDisabled();
  await page.getByLabel("Plan de muestra").selectOption("school-month");
  await page.getByLabel("Bloques de 25 lectores").fill("2");
  await expect(
    page.getByRole("region", { name: "Muestra de pago" }),
  ).toContainText("240");
  await expect(
    page.getByRole("link", { name: /Consultar a administracion/ }),
  ).toHaveAttribute("href", /^mailto:administracion@novvinapp\.com/);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  const accessibility = await new AxeBuilder({ page })
    .include("#contenido")
    .withTags(["wcag2a", "wcag2aa"])
    .analyze();
  expect(accessibility.violations.map((v) => v.id)).toEqual([]);
  await expect(
    page.getByRole("heading", { name: "Individual", exact: true }),
  ).toBeVisible();
  await expect(
    page
      .getByRole("table", { name: "Límites de lectura y preparación" })
      .getByRole("rowheader", { name: "Prueba institucional" }),
  ).toBeVisible();
  await page.getByLabel("Plan de muestra").selectOption("individual-month");
  await expect(
    page.getByRole("region", { name: "Muestra de pago" }),
  ).toContainText(/12[.,]90/);
  await expect(
    page.getByRole("link", { name: "Crear cuenta familiar" }),
  ).toHaveAttribute("href", "/cuenta?accion=alta&tipo=familia");
});
