import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import {
  calibrationCases,
  calibrationMarks,
} from "../../lib/pilot-calibration";

test("dos docentes marcan por separado y vuelven a la ficha de su grupo", async ({
  page,
}) => {
  await page.goto(
    "/aula/piloto?etapa=fluidez&ficha=b&orden=ba&espacio=centro&grupo=azul",
  );
  await page
    .getByRole("link", { name: "Ensayar la pauta entre docentes" })
    .click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Ensayar la pauta docente",
  );
  await page.setViewportSize({ width: 320, height: 720 });
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

  const posts: string[] = [];
  page.on("request", (request) => {
    if (request.method() === "POST") posts.push(request.url());
  });
  const caseHeading = page.getByRole("heading", { level: 2 });
  const next = page.getByRole("button", { name: "Siguiente caso" });
  const firstMark = page.getByRole("radio", { name: "Lo hizo por su cuenta" });
  await expect(next).toBeDisabled();
  await firstMark.focus();
  await firstMark.press("Space");
  await expect(firstMark).toBeChecked();
  await next.click();
  await expect(caseHeading).toBeFocused();
  await page.getByRole("button", { name: "Caso anterior" }).click();
  await expect(firstMark).toBeChecked();

  for (const [index, example] of calibrationCases.entries()) {
    const label =
      index === 1 ? "Sigue practicando" : calibrationMarks[example.reference];
    await expect(
      page.getByText(`Primer docente · Caso ${index + 1} de 10`),
    ).toBeVisible();
    await page.getByRole("radio", { name: label }).check();
    await page
      .getByRole("button", {
        name: index === 9 ? "Terminar primera revisión" : "Siguiente caso",
      })
      .click();
  }

  await expect(caseHeading).toHaveText("Turno del segundo docente");
  await expect(page.getByRole("radio")).toHaveCount(0);
  const reference = page.getByText("Referencia del ejemplo", { exact: true });
  await expect(reference).toHaveCount(0);
  await page.getByRole("button", { name: "Empezar segunda revisión" }).click();

  for (const [index, example] of calibrationCases.entries()) {
    await expect(
      page.getByText(`Segundo docente · Caso ${index + 1} de 10`),
    ).toBeVisible();
    await expect(page.getByRole("radio", { checked: true })).toHaveCount(0);
    const label =
      index < 2 ? "Sigue practicando" : calibrationMarks[example.reference];
    await page.getByRole("radio", { name: label }).check();
    await page
      .getByRole("button", {
        name: index === 9 ? "Comparar revisiones" : "Siguiente caso",
      })
      .click();
  }

  await expect(caseHeading).toHaveText("Comparar las dos revisiones");
  await expect(page.getByText("Coincidieron en 9 de 10 casos.")).toBeVisible();
  await expect(page.getByText("Marcas distintas", { exact: true })).toHaveCount(
    1,
  );
  await expect(
    page.getByText("Coinciden y difieren de la referencia"),
  ).toHaveCount(1);
  const differingCase = page.locator("details").filter({
    hasText: "Comprensión · Tarjetas para la mesa",
  });
  await differingCase.locator("summary").click();
  await expect(
    differingCase.getByText(/letra grande y la lectura de la consigna/),
  ).toBeVisible();
  await expect(differingCase.locator("dd")).toHaveText([
    "Lo hizo por su cuenta",
    "Sigue practicando",
    "Lo hizo por su cuenta",
  ]);
  expect(posts).toEqual([]);
  await page.getByRole("button", { name: "Reiniciar ensayo" }).click();
  await expect(firstMark).not.toBeChecked();
  await expect(reference).toHaveCount(0);
  await firstMark.check();
  await page.reload();
  await expect(firstMark).not.toBeChecked();
  await page.getByRole("link", { name: "Volver a las fichas" }).click();
  await expect(page).toHaveURL(/ficha=b.*orden=ba.*espacio=centro.*grupo=azul/);
  await expect(
    page.getByRole("heading", { name: "Fundas para la exposición" }),
  ).toBeVisible();
});

test("el ensayo de pauta requiere una sesión adulta", async ({
  browser,
  baseURL,
}) => {
  const context = await browser.newContext({
    baseURL,
    storageState: { cookies: [], origins: [] },
  });
  try {
    const page = await context.newPage();
    await page.goto("/aula/piloto/calibrar");
    await expect(page).toHaveURL(/\/cuenta\?aviso=lectura/);
  } finally {
    await context.close();
  }
});
