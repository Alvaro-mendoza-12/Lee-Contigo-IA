import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("la biblioteca abre las herramientas y permite pausar, terminar y reiniciar la lectura", async ({
  page,
}) => {
  await page.goto("/biblioteca");
  await page.getByRole("link", { name: /^Herramientas\b/ }).click();
  await expect(
    page.getByRole("heading", { name: "Herramientas de lectura" }),
  ).toBeVisible();
  await page.setViewportSize({ width: 320, height: 740 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);

  await page.getByRole("button", { name: "Durante", exact: true }).click();
  await expect(
    page.getByText("¿Qué detalle te ayuda a entender lo que pasó?"),
  ).toBeVisible();
  await page.getByRole("button", { name: "Después", exact: true }).click();
  await expect(
    page.getByText("¿Cómo contarías la historia con tus palabras?"),
  ).toBeVisible();

  const axe = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(axe.violations).toEqual([]);

  await page.clock.install();
  await page.getByRole("button", { name: "3 min", exact: true }).click();
  const timer = page.getByRole("timer");
  await expect(timer).toHaveText("3:00");
  await page.getByRole("button", { name: "Empezar", exact: true }).click();
  await page.clock.fastForward(3_000);
  await page.getByRole("button", { name: "Pausar", exact: true }).click();
  const pausedAt = await timer.innerText();
  expect(pausedAt).toMatch(/^2:[0-5]\d$/);
  await page.clock.fastForward(10_000);
  await expect(timer).toHaveText(pausedAt);
  await page.getByRole("button", { name: "Continuar", exact: true }).click();
  await page.clock.fastForward(180_000);
  await expect(page.getByRole("status")).toHaveText(
    "¡Terminaste tu tiempo de lectura!",
  );
  await expect(timer).toHaveText("0:00");
  await page.getByRole("button", { name: "Reiniciar", exact: true }).click();
  await expect(timer).toHaveText("3:00");
});

test("la página de herramientas requiere una cuenta o un código de lector", async ({
  page,
  context,
}) => {
  await context.clearCookies();
  await page.goto("/herramientas");
  await expect(page).toHaveURL(/\/cuenta\?aviso=lectura/);
});
