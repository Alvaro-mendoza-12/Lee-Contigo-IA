import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("compara dos fichas y prepara una hoja sin pauta para el lector", async ({
  page,
}) => {
  await page.goto("/aula/piloto");
  await expect(
    page.getByRole("heading", { name: "Observar el aprendizaje lector" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Leer con fluidez" }).click();
  await expect(
    page.getByRole("heading", { name: "Fundas para el intercambio" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Primero B, luego A" }).click();
  await expect(
    page.getByRole("heading", { name: "Fundas para la exposición" }),
  ).toBeVisible();
  await page.getByText("Ortografía", { exact: true }).first().click();
  await expect(page.getByText(/aquí se nombra el objeto/)).toBeVisible();

  const vocabulary = page.getByRole("group", {
    name: "Vocabulario",
    exact: true,
  });
  await vocabulary.getByLabel("Primera observación").selectOption("juntos");
  await expect(vocabulary.getByRole("status")).toHaveText(
    "Pendiente de observar",
  );
  await vocabulary
    .getByLabel("Segunda observación")
    .selectOption("independiente");
  await expect(vocabulary.getByRole("status")).toHaveText(
    "Necesitó menos apoyo",
  );
  const comprehension = page.getByRole("group", {
    name: "Comprensión",
    exact: true,
  });
  await comprehension
    .getByLabel("Primera observación")
    .selectOption("independiente");
  await comprehension.getByLabel("Segunda observación").selectOption("juntos");
  await expect(comprehension.getByRole("status")).toHaveText(
    "Necesitó más apoyo",
  );
  await expect(
    page.getByText("2 habilidades observadas en ambas fichas."),
  ).toBeVisible();
  await page.reload();
  await expect(vocabulary.getByLabel("Primera observación")).toHaveValue("");
  await vocabulary.getByLabel("Primera observación").selectOption("en_proceso");
  await page.getByRole("button", { name: "Borrar el ensayo" }).click();
  await expect(vocabulary.getByLabel("Primera observación")).toHaveValue("");
  await page.setViewportSize({ width: 320, height: 720 });
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.getByRole("link", { name: "Abrir ficha del lector" }).click();
  await expect(
    page.getByRole("heading", { name: "Fundas para la exposición" }),
  ).toBeVisible();
  await expect(page.getByText(/aquí se nombra el objeto/)).toHaveCount(0);
  await expect(
    page.getByText(/¿Cuántas fundas recibió cada mesa/),
  ).toBeVisible();
  await page.evaluate(() => {
    window.print = () =>
      document.body.setAttribute("data-print-checked", "yes");
  });
  await page.getByRole("button", { name: "Imprimir ficha" }).click();
  await expect(page.locator("body")).toHaveAttribute(
    "data-print-checked",
    "yes",
  );
  await page.emulateMedia({ media: "print" });
  await expect(
    page.getByRole("button", { name: "Imprimir ficha" }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("heading", { name: "Fundas para la exposición" }),
  ).toBeVisible();
});

test("las fichas requieren una sesión adulta", async ({ browser, baseURL }) => {
  const context = await browser.newContext({
    baseURL,
    storageState: { cookies: [], origins: [] },
  });
  try {
    const page = await context.newPage();
    await page.goto("/aula/piloto?vista=lector");
    await expect(page).toHaveURL(/\/cuenta\?aviso=lectura/);
    await expect(
      page.getByRole("heading", { name: "Tarjetas para la mesa" }),
    ).toHaveCount(0);
  } finally {
    await context.close();
  }
});
