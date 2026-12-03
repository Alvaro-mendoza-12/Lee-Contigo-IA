import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("probar tres lectores desde los planes, recibir una pista y ver la práctica que corresponde sin conexión", async ({
  page,
  context,
}) => {
  await page.goto("/planes");
  await page
    .getByRole("link", { name: "Probar el acompañamiento sin cuenta" })
    .click();
  await expect(
    page.getByRole("heading", { name: "Prueba el acompañamiento lector" }),
  ).toBeVisible();
  const guide = page.getByRole("complementary", {
    name: "Para quien acompaña",
  });
  const store = () =>
    page.evaluate(() => [
      JSON.stringify(localStorage),
      JSON.stringify(sessionStorage),
    ]);
  const before = await store();
  const button = page.getByRole("button", { name: "Comprobar respuesta" });
  await context.setOffline(true);
  try {
    await page.getByRole("radio", { name: "Lupa", exact: true }).check();
    await button.click();
    await expect(guide).toContainText(
      "Resolvió la pregunta al primer intento.",
    );
    await expect(guide).toContainText("En una frase nueva");
    await page.getByRole("radio", { name: /Río · 8–10 años/ }).check();
    await expect(guide).toContainText("Todavía no ha respondido.");
    await page
      .getByRole("radio", { name: "Una herramienta del huerto" })
      .check();
    await button.click();
    await expect(
      page.getByRole("heading", { name: "Una pista para ti" }),
    ).toBeVisible();
    await expect(guide).toContainText(
      "Probó una respuesta y recibió una pista.",
    );
    await page
      .getByRole("radio", { name: "Un camino por donde pasar" })
      .check();
    await button.click();
    await expect(guide).toContainText("Resolvió la pregunta con pista.");
    await expect(guide).toContainText("Prueben una palabra conocida");
    await page.getByRole("radio", { name: /Sol · 11–12 años/ }).check();
    await expect(
      page.getByRole("heading", { name: "Una pista para ti" }),
    ).toHaveCount(0);
    await page
      .getByRole("radio", { name: "Para dejar de regar una maceta" })
      .check();
    await button.click();
    await expect(
      page.getByRole("heading", { name: "Una pista para ti" }),
    ).toBeVisible();
    await page
      .getByRole("radio", { name: "Para asegurar que ambas crezcan igual" })
      .check();
    await button.click();
    await expect(
      page.getByRole("heading", { name: "Vamos a leerlo juntos" }),
    ).toBeVisible();
    await expect(guide).toContainText("Dibujen las dos macetas");
    await page
      .getByRole("button", { name: "Volver a probar esta lectura" })
      .click();
    await expect(guide).toContainText("Todavía no ha respondido.");
    expect(await store()).toEqual(before);
  } finally {
    await context.setOffline(false);
  }
  await page.reload();
  await expect(
    page.getByRole("radio", { name: /Luna · 6–7 años/ }),
  ).toBeChecked();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  const a11y = await new AxeBuilder({ page })
    .include("#contenido")
    .withTags(["wcag2a", "wcag2aa"])
    .analyze();
  expect(a11y.violations.map((v) => v.id)).toEqual([]);
});

test("el recorrido público abre la actividad que acaba de explicar", async ({
  page,
}) => {
  await page.goto("/acompanar");
  await page
    .getByRole("link", { name: "Ver cómo funciona en familia y en el colegio" })
    .click();
  await expect(
    page.getByRole("heading", { name: "Cómo funciona LeeContigo" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Probar la lectura de Río" }).click();
  await expect(
    page.getByRole("radio", { name: /Río · 8–10 años/ }),
  ).toBeChecked();
  await expect(
    page.getByRole("radio", { name: "Un camino por donde pasar" }),
  ).toBeVisible();
  await page
    .getByRole("link", { name: "Ver el recorrido de familias y colegios" })
    .click();
  await expect(page).toHaveURL(/\/recorrido$/);
});
