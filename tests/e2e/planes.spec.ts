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
  const layout = await page.locator("#contenido > article").evaluate((article) => {
    const { left, right } = article.getBoundingClientRect();
    const header = document.querySelector(".site-header .header-inner")!;
    return {
      left,
      rightGutter: document.documentElement.clientWidth - right,
      headerLeft: header.getBoundingClientRect().left,
    };
  });
  expect(layout.left).toBeGreaterThanOrEqual(12);
  expect(Math.abs(layout.left - layout.rightGutter)).toBeLessThanOrEqual(2);
  expect(Math.abs(layout.left - layout.headerLeft)).toBeLessThanOrEqual(2);
  await expect(
    page.getByText(/39[.,]80 menos que 12 mensualidades/),
  ).toBeVisible();
  await expect(
    page.getByText(/336[.,]00 menos que 10 mensualidades/),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Pagar · solo demostración" }),
  ).toBeDisabled();
  const payment = page.getByRole("region", { name: "Muestra de pago" });
  await page.getByLabel("Plan de muestra").selectOption("family-year");
  await expect(payment).toContainText(/199[.,]00/);
  await expect(payment).toContainText("3 plazas · por año");
  await page.getByLabel("Plan de muestra").selectOption("school-reader-month");
  const readers = page.getByLabel("Lectores del colegio");
  await readers.fill("26");
  await expect(payment).toContainText(/127[.,]40/);
  await expect(payment).toContainText("26 plazas · por mes");
  await page.getByLabel("Plan de muestra").selectOption("school-reader-year");
  await readers.fill("101");
  await expect(payment).toContainText(/4[,.\s]?540[.,]00/);
  await expect(payment.getByRole("button", { name: /Pagar/ })).toBeDisabled();
  await expect(
    page.getByRole("link", { name: /Consultar a administracion/ }),
  ).toHaveAttribute("href", /^mailto:administracion@novvinapp\.com/);
  await page.getByText("Opinar sobre los precios", { exact: true }).click();
  const familyDraft = await page
    .getByRole("link", { name: "Opinar como familia por correo" })
    .getAttribute("href");
  const schoolDraft = await page
    .getByRole("link", { name: "Opinar como colegio por correo" })
    .getAttribute("href");
  expect(familyDraft).toMatch(/^mailto:administracion@novvinapp\.com\?/);
  expect(schoolDraft).toMatch(/^mailto:administracion@novvinapp\.com\?/);
  expect(new URL(familyDraft!).searchParams.get("body")).toMatch(
    /19[.,]90.*199[.,]00/,
  );
  expect(new URL(schoolDraft!).searchParams.get("body")).toMatch(
    /4[.,]90 por lector al mes.*45[.,]00 por lector al año lectivo.*25 lectores/,
  );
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
