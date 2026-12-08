import { expect, test } from "@playwright/test";
import { getStory } from "../../lib/stories";

test("la lectura repetida calcula palabras correctas por minuto y muestra el avance", async ({
  page,
}) => {
  const story = getStory("luz-del-bosque")!;
  const total = story.versions.paso.paragraphs
    .slice(0, 2)
    .join(" ")
    .trim()
    .split(/\s+/).length;
  await page.clock.install({ time: new Date("2026-12-07T15:00:00Z") });
  await page.goto("/herramientas/fluidez?cuento=luz-del-bosque&nivel=paso");
  await expect(
    page.getByRole("heading", { name: "Lectura repetida y fluidez" }),
  ).toBeVisible();
  const words = page.locator("p[data-phase] button");
  await expect(words).toHaveCount(total);
  await expect(words.first()).toBeDisabled();

  await page.getByRole("button", { name: "Empezar a leer" }).click();
  await words.nth(2).click();
  await words.nth(5).click();
  await expect(words.nth(2)).toHaveAttribute("aria-pressed", "true");
  await page.clock.fastForward(60_000);
  await page.getByRole("button", { name: "Terminó de leer" }).click();
  const result = page.getByTestId("fluency-result");
  await expect(result.getByText("Palabras correctas por minuto")).toBeVisible();
  await expect(result.locator("dd").first()).toHaveText(String(total - 2));
  await expect(result).toContainText("Repasen juntos");

  // A faster second reading without errors shows progress against itself.
  await page.getByRole("button", { name: "Leer otra vez" }).click();
  await page.clock.fastForward(40_000);
  await page.getByRole("button", { name: "Terminó de leer" }).click();
  await expect(result.locator("dd").first()).toHaveText(
    String(Math.round((total / 40) * 60)),
  );
  await expect(result).toContainText(/Leíste \d+ palabras correctas más por minuto/);
  await expect(result.getByRole("list", { name: "Lecturas de hoy" }).getByRole("listitem")).toHaveCount(2);

  await page.reload();
  await page.getByText("Lecturas guardadas en este dispositivo").click();
  await expect(page.locator("details table tbody tr")).toHaveCount(2);
});
