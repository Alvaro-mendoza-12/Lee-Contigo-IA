import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("relee, ordena los hechos por teclado y termina las tres historias", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto("/herramientas/ordenar");
  await expect(
    page.getByRole("heading", { name: "Ordena la historia" }),
  ).toBeVisible();
  const story = page.getByRole("region", { name: "El huerto de Ana" });
  await story.getByText("Ver una pista", { exact: true }).press("Enter");
  const clue = "¿Qué puso Ana en la maceta antes de echar el agua?";
  await expect(story).toContainText(clue);

  const exercise = page.getByRole("region", { name: "¿En qué orden pasó?" });
  const answers = exercise.getByRole("list", { name: "Hechos de la historia" });
  const feedback = exercise.getByRole("status");
  const check = exercise.getByRole("button", { name: "Comprobar el orden" });
  const next = exercise.getByRole("button", { name: "Siguiente historia" });
  const move = (direction: "Subir" | "Bajar", event: string) =>
    answers.getByRole("button", { name: `${direction} «${event}»` });

  await check.press("Enter");
  await expect(feedback).toContainText("Relee y vuelve a probar.");
  await expect(feedback).toContainText(clue);
  await expect(feedback).toBeFocused();

  const leaf = "Asomó una hoja verde.";
  await expect(move("Subir", leaf)).toBeDisabled();
  await move("Bajar", leaf).press("Enter");
  await expect(move("Bajar", leaf)).toBeFocused();
  await move("Bajar", leaf).press("Enter");
  await expect(move("Subir", leaf)).toBeFocused();
  await expect(move("Bajar", leaf)).toBeDisabled();
  await expect(answers.getByRole("listitem").last()).toContainText(leaf);
  await check.press("Enter");
  await expect(feedback).toContainText("¡Así pasó!");
  await expect(feedback).toContainText("Ana sembró, regó y esperó");
  await expect(feedback).toBeFocused();
  await next.press("Enter");
  await expect(
    page.getByRole("heading", { name: "El dibujo de Sol" }),
  ).toBeFocused();
  await expect(page.getByText("Historia 2 de 3")).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "El dibujo de Sol" }),
  ).toBeVisible();
  await expect(answers.getByRole("listitem")).toHaveCount(4);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
  expect(
    (await new AxeBuilder({ page }).include("main").analyze()).violations,
  ).toEqual([]);

  await move("Subir", "Sol eligió una hoja.").click();
  await move("Subir", "Sol eligió una hoja.").click();
  await move("Subir", "Sol pintó la cola.").click();
  await check.click();
  await expect(feedback).toContainText("¡Así pasó!");
  await next.click();
  await expect(
    page.getByRole("heading", { name: "La visita del gorrión" }),
  ).toBeFocused();
  await expect(page.getByText("Historia 3 de 3")).toBeVisible();
  await move("Bajar", "El gorrión bajó a beber.").click();
  for (let position = 0; position < 3; position++) {
    await move("Subir", "Teo oyó al gorrión entre las ramas.").click();
  }
  await check.click();
  await expect(feedback).toContainText("¡Así pasó!");
  await expect(feedback).toContainText(
    "Práctica terminada. Ordenaste las tres historias.",
  );
  await expect(next).toHaveCount(0);
  await exercise.getByRole("link", { name: "Volver a herramientas" }).click();
  await expect(page).toHaveURL(/\/herramientas$/);
  await expect(
    page.getByText("Práctica terminada · Puedes repetirla"),
  ).toBeVisible();
  await page
    .getByRole("link", { name: "Ordena la historia", exact: true })
    .click();
  await expect(feedback).toContainText(
    "Práctica terminada. Ordenaste las tres historias.",
  );
  await exercise.getByRole("button", { name: "Practicar de nuevo" }).click();
  await expect(
    page.getByRole("heading", { name: "El huerto de Ana" }),
  ).toBeFocused();
});

test("ordenar historias requiere una sesión de lectura", async ({
  browser,
  baseURL,
}) => {
  const context = await browser.newContext({
    baseURL,
    storageState: { cookies: [], origins: [] },
  });
  try {
    const page = await context.newPage();
    await page.goto("/herramientas/ordenar");
    await expect(page).toHaveURL(/\/cuenta\?aviso=lectura/);
  } finally {
    await context.close();
  }
});
