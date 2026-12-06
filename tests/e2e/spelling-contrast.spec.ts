import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test("practica el significado, recibe pistas y escribe una frase propia", async ({
  page,
}) => {
  await page.goto("/herramientas");
  await page.getByRole("link", { name: "Palabras que suenan igual" }).click();
  await expect(
    page.getByRole("heading", { name: "Palabras que suenan igual" }),
  ).toBeVisible();
  await expect(page.getByText(/Vera acaba de llegar a la playa/)).toBeVisible();
  await page.getByRole("button", { name: "hola", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "hola", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Comprobar" }).click();
  await expect(
    page.getByText("Al ver a Luis, Vera le dijo «hola»."),
  ).toBeVisible();
  await page.reload();
  await expect(page.getByText("En la playa · Frase 2 de 2")).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Tu respuesta" })).toHaveValue(
    "",
  );
  await page.getByRole("link", { name: "Leer con fluidez" }).click();
  await expect(
    page.getByText("Agua para las plantas · Frase 1 de 2"),
  ).toBeVisible();
  await page.setViewportSize({ width: 320, height: 720 });
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

  const field = page.getByRole("textbox", { name: "Tu respuesta" });
  const check = page.getByRole("button", { name: "Comprobar" });
  const feedback = page
    .getByRole("status")
    .filter({ hasText: /pista|escrito|Veamos/ });
  const posts: string[] = [];
  page.on("request", (request) => {
    if (request.method() === "POST") posts.push(request.url());
  });

  await expect(check).toBeDisabled();
  await field.fill("tuvo");
  await field.press("Enter");
  await expect(feedback).toContainText("¿Falta el nombre de un objeto");
  await expect(feedback).toBeFocused();
  await expect(field).toHaveValue("");
  await page.getByRole("button", { name: "tubo", exact: true }).click();
  await expect(field).toHaveValue("tubo");
  await expect(
    page.getByRole("button", { name: "tubo", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await check.click();
  await expect(feedback).toContainText(
    "El agua pasó por un tubo hacia las macetas.",
  );
  await page.getByRole("button", { name: "Siguiente frase" }).click();
  await expect(
    page.getByRole("heading", { name: "Prueba en otra frase" }),
  ).toBeFocused();
  await expect(field).toHaveValue("");
  await field.fill("tubo");
  await check.click();
  await expect(feedback).toContainText("Mara tiene que cerrar la llave");
  await field.fill("tubo");
  await check.click();
  await expect(feedback).toContainText("Mara tuvo que cerrar la llave");
  await page.getByRole("button", { name: "Escribir mi propia frase" }).click();
  const completed = page.getByRole("heading", { name: "Práctica terminada" });
  await expect(completed).toBeFocused();
  await expect(
    page.getByRole("link", {
      name: "Siguiente escena · Decisiones en el patio",
    }),
  ).toBeVisible();
  await page.getByText("Escribir aquí", { exact: true }).click();
  const draft = "Mara tuvo que ayudar a la abuela.";
  const writing = page.getByRole("textbox", { name: "Mi texto" });
  await writing.fill(draft);
  await expect(writing).toHaveValue(draft);
  expect(posts).toEqual([]);
  expect(
    await page.evaluate(
      (value) => JSON.stringify(localStorage).includes(value),
      draft,
    ),
  ).toBe(false);
  await page.reload();
  await expect(completed).toBeVisible();
  await expect(field).toHaveCount(0);
  await page.getByText("Escribir aquí", { exact: true }).click();
  await expect(writing).toHaveValue("");
  await page.getByRole("button", { name: "Practicar otra vez" }).click();
  await expect(field).toHaveValue("");
  await expect(
    page.getByText("Agua para las plantas · Frase 1 de 2"),
  ).toBeVisible();
  await page.getByRole("link", { name: "Interpretar textos" }).click();
  await page.getByRole("link", { name: "Buscar refugio" }).click();
  await expect(page.getByText("Buscar refugio · Frase 1 de 2")).toBeVisible();
  await field.fill("  HABER ");
  await check.click();
  await expect(feedback).toContainText("Debe haber espacio para todos");
  await page.getByRole("button", { name: "Siguiente frase" }).click();
  await field.fill("a   ver");
  await check.click();
  await expect(feedback).toContainText("Vamos a ver si hay espacio");
});

test("la práctica requiere una sesión de lectura", async ({
  browser,
  baseURL,
}) => {
  const context = await browser.newContext({
    baseURL,
    storageState: { cookies: [], origins: [] },
  });
  try {
    const page = await context.newPage();
    await page.goto("/herramientas/ortografia");
    await expect(page).toHaveURL(/\/cuenta\?aviso=lectura/);
  } finally {
    await context.close();
  }
});
