import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { grantPilot, openAccount } from "./helpers/comercial";
import {
  addReader,
  answer,
  assignSample,
  getEntry,
  openReader,
} from "./helpers/aula";
import { samples, stages } from "../../lib/learning";

test("el plan familiar amplía historial y resumen imprimible, y el lector sigue su meta con Luma", async ({
  page,
  browser,
}) => {
  const alias = "Ceibo";
  await openAccount(page, "funciones-" + randomUUID() + "@example.test");
  await page.getByLabel("Nombre del espacio").fill("Casa Ceibo");
  await page.getByLabel("Tipo de espacio").selectOption("family");
  await page.getByRole("button", { name: "Crear espacio" }).click();
  await expect(page).toHaveURL(/[?&]espacio=/);
  await page.goto(page.url() + "&seccion=plan");
  await expect(page.getByTestId("plan-features")).toContainText(
    "plan Gratuito: historial de 4 semanas",
  );
  await expect(
    page.getByText("Voz natural de mi cuenta esta semana (caracteres)"),
  ).toBeVisible();

  await grantPilot(page, 3);
  await expect(page.getByTestId("plan-features")).toContainText(
    "plan Familia: historial de 12 semanas y resumen semanal para imprimir",
  );
  const space = new URL(page.url()).searchParams.get("espacio")!;
  await page.goto("/aula?espacio=" + space);
  await addReader(page, alias, "inicial");
  await assignSample(page, "inicial", alias + " · " + stages.inicial.name);
  const code = await getEntry(page, alias);

  await page.getByRole("link", { name: "Plan y avance semanal" }).click();
  await expect(
    page.getByRole("heading", { name: "Últimas 12 semanas" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Imprimir o guardar en PDF" }),
  ).toBeVisible();
  await expect(page.getByTestId("history-plan-note")).toHaveCount(0);
  await expect(
    page.getByText("La tendencia aparecerá cuando termine actividades con pregunta."),
  ).toBeVisible();
  await page.getByText("Elegir una meta semanal").click();
  await page.getByLabel("Actividades para esta semana").selectOption("2");
  await page.getByRole("button", { name: "Guardar meta" }).click();
  await expect(page.getByText("Meta actualizada.")).toBeVisible();

  // The printed sheet keeps the report and drops navigation and forms.
  await page.emulateMedia({ media: "print" });
  await expect(page.getByRole("heading", { name: "Últimas 12 semanas" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Imprimir o guardar en PDF" })).toBeHidden();
  await expect(page.locator("body > header").first()).toBeHidden();
  await page.emulateMedia({ media: "screen" });

  const student = await browser.newContext();
  try {
    const reader = await student.newPage();
    await reader.setViewportSize({ width: 320, height: 740 });
    await reader.addInitScript(() =>
      localStorage.setItem("tutorial-visto", "true"),
    );
    await openReader(reader, code, alias, "inicial");
    const goal = reader.getByRole("region", { name: /Mi meta semanal/ });
    await expect(goal).toContainText("Completaste 0 de 2 actividades acordadas.");
    await expect(goal.getByTestId("goal-luma")).toHaveCount(1);
    await expect(goal.locator("[data-lit]")).toHaveCount(0);
    const next = reader.getByRole("link", { name: /Leer mi próxima lectura/ });
    await expect(next).toBeInViewport();
    await next.click();
    await expect(reader).toHaveURL(/actividad=.*#titulo-actividad$/);
    await answer(reader, samples.inicial.choices[samples.inicial.correct]);
    await expect(
      reader.getByText("¡Lo descubriste!", { exact: true }),
    ).toBeVisible();
    await reader.goto("/aprender");
    await expect(goal).toContainText("Completaste 1 de 2 actividades acordadas.");
    await expect(goal.locator("[data-lit]")).toHaveCount(1);
    // The reader's own content never mentions plans or prices.
    await expect(
      reader
        .getByRole("main")
        .getByText(/\b(plan|planes|precio|precios)\b|S\/\s?\d/i),
    ).toHaveCount(0);
    // Nor does the footer lead to prices; help and legal links stay.
    const footer = reader.getByRole("contentinfo");
    await expect(footer.getByRole("link", { name: "Planes" })).toHaveCount(0);
    await expect(footer.getByRole("link", { name: "Presentación" })).toHaveCount(0);
    await expect(footer.getByRole("link", { name: "Ayuda" })).toBeVisible();
  } finally {
    await student.close();
  }
});
