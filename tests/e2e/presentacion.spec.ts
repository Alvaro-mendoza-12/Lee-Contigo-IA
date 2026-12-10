import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("la demo pública permite tomar decisiones en doce momentos", async ({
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
  await expect(
    page.getByRole("button", { name: "Imprimir presentación" }),
  ).toHaveCount(0);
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
  await page
    .getByRole("link", { name: "Consultar planes", exact: true })
    .last()
    .click();
  const table = page.getByRole("table", {
    name: "Importes propuestos para un colegio",
  });
  const pen = new Intl.NumberFormat("es-PE", { style: "currency", currency: "PEN" });
  for (const [seats, monthly, annual] of [
    [25, 122.5, 1125],
    [84, 411.6, 3780],
    [150, 735, 6500],
  ]) {
    const cells = table.getByRole("row").filter({
      has: page.getByRole("rowheader", { name: new RegExp("^" + seats) }),
    }).getByRole("cell");
    await expect(cells.nth(0)).toHaveText(pen.format(monthly));
    await expect(cells.nth(2)).toHaveText(pen.format(annual));
  }
  await expect(
    page.getByRole("button", { name: "Pagar · solo demostración" }),
  ).toBeDisabled();
});
