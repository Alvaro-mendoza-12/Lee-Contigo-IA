import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("relee una pista y distingue dos sentidos de la misma palabra", async ({
  page,
}) => {
  await page.goto("/herramientas");
  await page.getByRole("link", { name: "Palabras con pistas" }).click();
  await page.getByRole("link", { name: "Leer con fluidez" }).click();
  await page.getByRole("link", { name: "impresión", exact: true }).click();
  await expect(
    page.getByRole("group", {
      name: "¿Qué detalle permite saber qué clase de impresión quedó?",
    }),
  ).toBeVisible();
  await page.getByText("Ayúdame a encontrarla", { exact: true }).press("Enter");
  await expect(
    page.getByText(
      "Al levantarla, quedó una impresión con todas las líneas de la hoja.",
      { exact: true },
    ),
  ).toBeVisible();
  const check = page.getByRole("button", { name: "Comprobar mi respuesta" });
  await expect(check).toBeDisabled();
  await page.getByRole("radio", { name: "Ada está en un taller." }).check();
  await check.press("Enter");
  await expect(page.getByRole("status")).toContainText(
    "Busca lo que quedó sobre el papel.",
  );
  await expect(page.getByRole("status")).toBeFocused();
  await page
    .getByRole("radio", { name: "Se ven las líneas de la hoja." })
    .check();
  await check.press("Enter");
  await expect(page.getByRole("status")).toContainText("es una marca");
  await page
    .getByRole("button", { name: "Probar en otra frase" })
    .press("Enter");
  await expect(
    page.getByRole("heading", { name: "Pruébala en otra frase" }),
  ).toBeFocused();
  await expect(
    page.getByText("«Me dio la impresión de que la sala estaba vacía»."),
  ).toBeVisible();
  await expect(page.getByText("Lee lo que pasó", { exact: true })).toHaveCount(
    0,
  );
  await page
    .getByRole("radio", { name: "Una idea que me hice al mirar." })
    .check();
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Pruébala en otra frase" }),
  ).toBeVisible();
  await expect(
    page.getByRole("radio", { name: "Una idea que me hice al mirar." }),
  ).not.toBeChecked();
  await page.getByRole("radio", { name: "Una marca de tinta." }).check();
  await check.click();
  await page.getByRole("radio", { name: "Una hoja sobre la mesa." }).check();
  await check.click();
  await expect(page.getByRole("status")).toContainText("Leámoslo juntos");
  await expect(page.getByRole("status")).toContainText(
    "lo que le pareció a la persona",
  );
  await page.getByRole("button", { name: "Terminar práctica" }).click();
  await expect(
    page.getByRole("heading", { name: "Una palabra para recordar" }),
  ).toBeFocused();
  await expect(
    page.getByRole("link", { name: "Practicar «relieve»" }),
  ).toHaveAttribute("href", "/herramientas/palabras?palabra=papel-con-tiza");
  await page.reload();
  await expect(
    page.getByText("Práctica terminada", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Practicar otra vez" }).click();
  await expect(
    page.getByRole("heading", { name: "Encuentra la pista" }),
  ).toBeFocused();
  await page.reload();
  await expect(
    page.getByText("Práctica terminada", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Practicar otra vez" }).click();
  await page.setViewportSize({ width: 320, height: 720 });
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test("la práctica de palabras requiere una sesión", async ({
  browser,
  baseURL,
}) => {
  const context = await browser.newContext({
    baseURL,
    storageState: { cookies: [], origins: [] },
  });
  try {
    const page = await context.newPage();
    await page.goto("/herramientas/palabras?palabra=surco-huerto");
    await expect(page).toHaveURL(/\/cuenta\?aviso=lectura/);
  } finally {
    await context.close();
  }
});
