import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import {
  literacyWorkshop,
  workshopTransfer,
  type WorkshopLesson,
} from "../../lib/literacy-workshop";

async function reachProblem(page: Page, lesson: WorkshopLesson) {
  await expect(page.getByRole("heading", { name: lesson.title })).toBeVisible();
  for (const question of lesson.questions.slice(0, -1)) {
    await page
      .getByRole("radio", {
        name: question.choices[question.correct],
        exact: true,
      })
      .check();
    await page.getByRole("button", { name: "Comprobar mi respuesta" }).click();
    await page.getByRole("button", { name: "Siguiente actividad" }).click();
  }
  await page.getByText("Dibujar los datos", { exact: true }).click();
  return page.locator("details").filter({
    has: page.locator("summary").filter({ hasText: /^Dibujar los datos$/ }),
  });
}

test("marca semillas, revisa cuántas quedan y comprueba el total", async ({
  page,
}) => {
  await page.goto("/taller-lectura?etapa=inicial");
  const drawing = await reachProblem(page, literacyWorkshop.inicial);
  await page.setViewportSize({ width: 320, height: 720 });
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  const review = drawing.getByRole("button", { name: "Revisar las marcas" });
  await drawing.getByRole("button", { name: "Semilla 2" }).press("Enter");
  await review.click();
  await expect(drawing.getByRole("status")).toContainText("antes de la ayuda");
  for (const index of [1, 4, 6]) {
    await drawing.getByRole("button", { name: `Semilla ${index}` }).click();
  }
  await expect(drawing.getByRole("button", { pressed: true })).toHaveCount(4);
  await review.click();
  await expect(drawing.getByRole("status")).toContainText("Tu dibujo coincide");
  await expect(
    drawing.getByText("Semillas con vaso 4 · Sin vaso 2"),
  ).toBeVisible();
  await page.getByRole("radio", { name: "Dos vasos." }).check();
  await page.getByRole("button", { name: "Comprobar mi respuesta" }).click();
  await page.getByText("Probar la comprobación", { exact: true }).click();
  const result = page.getByRole("textbox", {
    name: "Resultado de la comprobación",
  });
  await result.fill("6");
  await result.press("Enter");
  await expect(page.getByText(/4 \+ 2 = 6 semillas/)).toBeVisible();
});

test("separa medidas anteriores, muestra la comparación válida y reconstruye la mayor", async ({
  page,
}) => {
  await page.goto("/taller-lectura?etapa=interpretacion&texto=nuevo");
  const drawing = await reachProblem(page, workshopTransfer.interpretacion);
  const review = drawing.getByRole("button", { name: "Revisar las medidas" });
  await expect(review).toBeDisabled();
  const park = drawing.getByLabel("Camino del parque");
  const square = drawing.getByLabel("Camino de la plaza");
  await park.selectOption("current");
  await square.selectOption("earlier");
  await review.click();
  await expect(drawing.getByRole("status")).toContainText("prueba anterior");
  await expect(drawing.getByRole("meter")).toHaveCount(0);
  await square.selectOption("current");
  await review.click();
  await expect(drawing.getByRole("status")).toContainText("de la misma prueba");
  await expect(drawing.getByRole("meter")).toHaveCount(2);
  await expect(
    drawing.getByRole("meter", { name: "Camino del parque en minutos" }),
  ).toHaveAttribute("value", "13");
  await expect(
    drawing.getByRole("meter", { name: "Camino de la plaza en minutos" }),
  ).toHaveAttribute("value", "9");
  await page
    .getByRole("radio", { name: "El de la plaza, por cuatro minutos." })
    .check();
  await page.getByRole("button", { name: "Comprobar mi respuesta" }).click();
  await expect(drawing).toHaveCount(0);
  await page.getByText("Probar la comprobación", { exact: true }).click();
  const result = page.getByRole("textbox", {
    name: "Resultado de la comprobación",
  });
  await result.fill("13");
  await result.press("Enter");
  await expect(page.getByText(/9 \+ 4 = 13 minutos/)).toBeVisible();
});
