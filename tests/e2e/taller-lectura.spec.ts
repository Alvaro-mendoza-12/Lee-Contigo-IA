import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { appUrl } from "./helpers/reading-state";

test("relee una pista, distingue palabras, resuelve y escribe un borrador privado", async ({
  page,
}) => {
  await page.goto("/herramientas");
  await page
    .getByRole("link", { name: "Taller de lectura y escritura" })
    .click();
  await page.getByRole("link", { name: "Leer con fluidez" }).click();
  await expect(
    page.getByRole("heading", { name: "Agua para el huerto" }),
  ).toBeVisible();

  const check = page.getByRole("button", { name: "Comprobar mi respuesta" });
  await expect(check).toBeDisabled();
  await page.getByRole("radio", { name: "Hay dos jardineras." }).check();
  await check.click();
  await expect(page.getByRole("status")).toContainText("Prueba con esta pista");
  await page.getByRole("link", { name: "Volver al texto" }).click();
  await expect(page.locator("#texto-taller")).toBeFocused();
  await page.getByRole("radio", { name: "El tubo pierde agua." }).check();
  await check.click();
  await expect(page.getByRole("status")).toContainText("¡Encontraste la idea!");
  const next = page.getByRole("button", { name: "Siguiente actividad" });
  await next.click();
  await expect(
    page.getByRole("heading", { name: "Distinguir palabras" }),
  ).toBeFocused();
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Distinguir palabras" }),
  ).toBeVisible();
  await page.getByRole("radio", { name: "tubo", exact: true }).check();
  await check.click();
  await expect(page.getByRole("status")).toContainText(
    "Tuvo viene del verbo tener",
  );
  await expect(page.getByText(/Di una frase con «tubo»/)).toBeVisible();
  await next.click();
  await page.getByText("Dibujar los datos", { exact: true }).click();
  await expect(page.getByText(/Usa una ficha por cada unidad/)).toBeVisible();
  const reserve = page.getByLabel("Brotes nuevos");
  const first = page.getByLabel("Primera jardinera");
  const second = page.getByLabel("Segunda jardinera");
  const drawing = page.locator("details").filter({
    has: page.locator("summary").filter({ hasText: /^Dibujar los datos$/ }),
  });
  const review = drawing.getByRole("button", { name: "Revisar el reparto" });
  await reserve.selectOption("3");
  await review.click();
  await expect(drawing.getByRole("status")).toContainText(
    "Relee cuánto reservaron",
  );
  await reserve.selectOption("2");
  await expect(first.locator('option[value="7"]')).toHaveAttribute(
    "disabled",
    "",
  );
  await review.click();
  await expect(drawing.getByRole("status")).toContainText("Aún quedan fichas");
  await first.selectOption("2");
  await second.selectOption("4");
  await review.click();
  await expect(drawing.getByRole("status")).toContainText("repartir por igual");
  await second.selectOption("3");
  await first.selectOption("3");
  await review.click();
  await expect(drawing.getByRole("status")).toContainText(
    "Tu reparto coincide",
  );
  await drawing.getByRole("link", { name: "Volver a las opciones" }).click();
  await expect(page.locator("#opciones-taller")).toBeFocused();
  await page.getByRole("radio", { name: "Tres litros." }).check();
  await check.click();
  await expect(page.getByText(/Junta lo de las dos jardineras/)).toBeVisible();
  await page.getByText("Probar la comprobación", { exact: true }).click();
  const proof = page
    .locator("details")
    .filter({ hasText: "Probar la comprobación" });
  const result = proof.getByRole("textbox", {
    name: "Resultado de la comprobación",
  });
  await result.fill("5");
  await result.press("Enter");
  await expect(proof.getByRole("status")).toContainText(
    "Vuelve a juntar las partes",
  );
  await proof.getByRole("button", { name: "Ver cómo se comprueba" }).click();
  await expect(proof.getByRole("status")).toHaveText("2 + 3 + 3 = 8 litros");
  await result.fill("8");
  await result.press("Enter");
  await expect(proof.getByRole("status")).toContainText(
    "Tu comprobación coincide",
  );
  await page.getByRole("button", { name: "Ir a escribir" }).click();
  await expect(
    page.getByRole("heading", { name: "Escribe y revisa" }),
  ).toBeVisible();

  const draft = "Frase ficticia de prueba para el huerto";
  const network: string[] = [];
  page.on("request", (request) => network.push(request.postData() ?? ""));
  await expect(page.getByText(/Ubica primero la causa/)).toBeVisible();
  await page.getByRole("button", { name: "Empezar a escribir" }).press("Enter");
  await page.getByRole("textbox", { name: "Mi borrador" }).fill(draft);
  await page.getByRole("button", { name: "Revisar mi texto" }).press("Enter");
  await expect(
    page.getByRole("heading", { name: "Relee y mejora" }),
  ).toBeFocused();
  await expect(page.getByText(draft, { exact: true })).toBeVisible();
  await page
    .getByText("Conté qué hicieron primero y qué pasó después.", {
      exact: true,
    })
    .click();
  await expect(
    page.getByRole("checkbox", { name: /Conté qué hicieron primero/ }),
  ).toBeChecked();
  await page.getByText("Ver un ejemplo", { exact: true }).click();
  await expect(
    page.getByText(/guardaron dos litros para los brotes/),
  ).toBeVisible();
  await page.getByRole("button", { name: "Volver al borrador" }).press("Enter");
  await expect(page.getByRole("textbox", { name: "Mi borrador" })).toHaveValue(
    draft,
  );
  await page
    .getByRole("textbox", { name: "Mi borrador" })
    .fill(draft + " revisada.");
  await page.getByRole("button", { name: "Revisar mi texto" }).press("Enter");
  await expect(
    page.getByText(draft + " revisada.", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Qué observar al acompañar" }),
  ).toBeVisible();
  expect(
    (
      await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
        .analyze()
    ).violations,
  ).toEqual([]);
  await page.reload();
  expect(network.some((body) => body.includes(draft))).toBe(false);
  expect(
    await page.evaluate(
      (value) =>
        JSON.stringify(localStorage).includes(value) ||
        JSON.stringify(sessionStorage).includes(value),
      draft,
    ),
  ).toBe(false);
  await expect(
    page.getByRole("heading", { name: "Prepara tu idea" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Empezar a escribir" }).click();
  await expect(page.getByRole("textbox", { name: "Mi borrador" })).toHaveValue(
    "",
  );
  await page.getByRole("button", { name: "Revisar mi texto" }).click();
  await page.getByRole("button", { name: "Terminar práctica" }).click();
  const complete = page.getByRole("heading", { name: "Práctica terminada" });
  await expect(complete).toBeFocused();
  await page.reload();
  await expect(complete).toBeVisible();
  await page.getByRole("link", { name: "Leer el siguiente texto" }).click();
  const other = page.getByRole("link", { name: "Prueba con otro texto" });
  await expect(other).toHaveAttribute("aria-current", "page");
  await expect(
    page.getByRole("heading", { name: "Los carteles de la feria" }),
  ).toBeVisible();
  await page.getByRole("radio", { name: "Porque la lluvia los mojó." }).check();
  await check.click();
  await next.click();
  await page.getByRole("radio", { name: "tuvo", exact: true }).check();
  await check.click();
  await expect(page.getByRole("status")).toContainText(
    "Tuvo pertenece al verbo tener",
  );
});

test("un visitante necesita acceder a su cuenta para abrir el taller", async ({
  browser,
}) => {
  const context = await browser.newContext({
    storageState: { cookies: [], origins: [] },
  });
  try {
    expect(await context.cookies()).toHaveLength(0);
    const page = await context.newPage();
    await page.goto(new URL("/taller-lectura", appUrl).href);
    await expect(page).toHaveURL(/\/cuenta/);
    await expect(
      page.getByRole("heading", { name: "Taller de lectura y escritura" }),
    ).toHaveCount(0);
  } finally {
    await context.close();
  }
});
