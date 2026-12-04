import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("la demo pública permite tomar decisiones en doce momentos y consultar el guion impreso", async ({
  page,
}) => {
  await page.goto("/presentacion");
  const headings = page.locator("#demostracion h3:visible");
  await expect(headings).toHaveCount(1);
  await expect(
    page
      .getByRole("navigation", { name: "Momentos de la demostración" })
      .getByRole("link"),
  ).toHaveCount(12);
  for (let i = 1; i <= 12; i++) {
    await expect(
      page
        .getByRole("navigation", { name: "Momentos de la demostración" })
        .getByRole("link")
        .nth(i - 1),
    ).toHaveAttribute("aria-current", "step");
    const choices = page
      .getByRole("group")
      .filter({ has: page.getByRole("button", { pressed: false }) });
    await choices.getByRole("button").first().click();
    await expect(
      page.getByRole("status").filter({ hasText: /\S/ }).first(),
    ).toBeVisible();
    if (i < 12)
      await page.getByRole("link", { name: "Siguiente momento" }).click();
  }
  await expect(
    page.getByRole("heading", {
      name: "Decidir con evidencia al terminar el piloto",
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Volver al comienzo" }),
  ).toHaveAttribute("href", /paso=1#/);
  await page.goto("/presentacion?paso=10#demostracion");
  await page
    .getByRole("button", { name: "Incorporar a ocho lectores" })
    .click();
  await expect(
    page.getByRole("status").filter({ hasText: "Falta una plaza" }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  const violations = await new AxeBuilder({ page })
    .include("#contenido")
    .withTags(["wcag2a", "wcag2aa"])
    .analyze();
  expect(violations.violations.map((v) => v.id)).toEqual([]);
  await page.emulateMedia({ media: "print" });
  await expect(page.locator("#demostracion h3:visible")).toHaveCount(12);
});

test("el recorrido enlaza a la presentación y la oferta escolar muestra el precio total por capacidad", async ({
  page,
}) => {
  await page.goto("/recorrido");
  await page
    .getByRole("link", {
      name: "Explorar la presentación interactiva en doce momentos",
    })
    .click();
  await page.getByRole("link", { name: "Consultar planes y acceso" }).click();
  const table = page.getByRole("table", {
    name: "Importes mensuales propuestos para un colegio",
  });
  for (const [seats, price] of [
    [25, 120],
    [50, 240],
    [100, 480],
  ]) {
    await expect(
      table
        .getByRole("row")
        .filter({
          has: page.getByRole("rowheader", {
            name: String(seats),
            exact: true,
          }),
        }),
    ).toContainText(String(price));
  }
  await expect(
    page.getByRole("button", { name: "Pagar · solo demostración" }),
  ).toBeDisabled();
});
