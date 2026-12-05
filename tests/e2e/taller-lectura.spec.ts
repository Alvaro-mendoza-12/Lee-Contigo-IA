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
  await page.getByRole("radio", { name: "tubo", exact: true }).check();
  await check.click();
  await expect(page.getByRole("status")).toContainText(
    "Tuvo viene del verbo tener",
  );
  await expect(page.getByText(/Di una frase con «tubo»/)).toBeVisible();
  await next.click();
  await page.getByText("Dibujar los datos", { exact: true }).click();
  await expect(page.getByText(/Marca los ocho litros/)).toBeVisible();
  await page.getByRole("radio", { name: "Tres litros." }).check();
  await check.click();
  await expect(page.getByText(/Junta lo de las dos jardineras/)).toBeVisible();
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
    page.getByRole("heading", { name: "Explicar una causa" }),
  ).toBeVisible();
  const other = page.getByRole("link", { name: "Prueba con otro texto" });
  await other.click();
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
