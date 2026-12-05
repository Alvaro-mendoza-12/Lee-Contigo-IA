import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { randomUUID } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import path from "node:path";
import { addReader, answer, getEntry } from "./helpers/aula";
import { grantPilot, openAccount } from "./helpers/comercial";

test("la familia programa otra lectura y compara los resultados al abrirse la fecha", async ({
  page,
  browser,
  baseURL,
}) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await openAccount(page, `seguimiento-${randomUUID()}@example.invalid`);
  await page.getByLabel("Nombre del espacio").fill("Familia de seguimiento");
  await page.getByLabel("Tipo de espacio").selectOption("family");
  await page.getByRole("button", { name: "Crear espacio" }).click();
  const { workspaceId } = await grantPilot(page, 3);
  await page.getByRole("link", { name: "Abrir el aula de lectura" }).click();
  await addReader(page, "Nube seguimiento", "fluidez");
  const code = await getEntry(page, "Nube seguimiento");
  await page
    .getByRole("link", { name: "Ruta individual y próxima lectura" })
    .click();
  const next = page
    .locator("section")
    .filter({ has: page.getByRole("heading", { name: "Próxima práctica" }) });
  await next
    .getByText("Revisar «La huella de la hoja»", { exact: true })
    .click();
  await next
    .getByRole("checkbox", { name: /He revisado la lectura original/ })
    .check();
  await next.getByRole("button", { name: "Confirmar asignación" }).click();
  const history = page.locator("section").filter({
    has: page.getByRole("heading", { name: "Historial del lector" }),
  });
  await expect(
    history.getByText("La huella de la hoja", { exact: true }),
  ).toBeVisible();

  const context = await browser.newContext({
    baseURL,
    viewport: { width: 320, height: 720 },
  });
  try {
    const child = await context.newPage();
    await child.goto("/aprender");
    await child.getByLabel("Código de estudiante").fill(code);
    await child.getByRole("button", { name: "Abrir mis lecturas" }).click();
    await expect(
      child.getByRole("heading", { name: "La huella de la hoja", exact: true }),
    ).toBeVisible();
    await answer(child, "Una sorpresa que siente Ada");
    await expect(child.getByText(/Una pista para ti/)).toBeVisible();
    await answer(child, "Una huella que queda en el papel");
    await expect(child.getByText("¡Lo descubriste!")).toBeVisible();
    await page.reload();
    const schedule = page.getByText(
      "Programar seguimiento con «El dibujo debajo del papel»",
      { exact: true },
    );
    await schedule.click();
    const form = schedule.locator("..");
    await form.getByLabel("Cuándo podrá abrirla").selectOption("7");
    await form
      .getByRole("checkbox", { name: "Revisé el texto y la pregunta." })
      .check();
    await form.getByRole("button", { name: "Programar lectura" }).click();
    await expect(page).toHaveURL(/#lecturas-seguimiento$/);
    const comparison = page.getByRole("region", {
      name: "Lecturas de seguimiento",
    });
    await expect(comparison.getByText(/Programada para el/)).toBeVisible();
    await expect(
      comparison.getByText(/Vocabulario en contexto · Crónica/),
    ).toBeVisible();
    await expect(
      comparison.getByText("Registrar observación", { exact: true }),
    ).toHaveCount(1);
    const first = comparison.getByRole("region", {
      name: "La huella de la hoja",
    });
    const later = comparison.getByRole("region", {
      name: "El dibujo debajo del papel",
    });
    await first.getByText("Registrar observación", { exact: true }).click();
    await first.getByLabel("Cómo encontró la pista").selectOption("juntos");
    await first.getByLabel("Cómo explicó su respuesta").selectOption("juntos");
    await first.getByRole("button", { name: "Guardar observación" }).click();
    await expect(first.getByRole("status")).toHaveText(
      "Observación actualizada.",
    );
    await expect(
      first.locator("p").filter({ hasText: "Explicó la pista con ayuda" }),
    ).toBeVisible();
    await expect(
      first.locator("p").filter({ hasText: "Encontró la pista con ayuda" }),
    ).toBeVisible();
    await expect(first.getByLabel("Cómo encontró la pista")).toHaveValue(
      "juntos",
    );
    await expect(first.getByLabel("Cómo explicó su respuesta")).toHaveValue(
      "juntos",
    );
    await expect(comparison.getByText(/Relean un párrafo corto/)).toBeVisible();
    await child.reload();
    const upcoming = child.getByRole("region", { name: "Próximas lecturas" });
    await expect(
      upcoming.getByText("El dibujo debajo del papel", { exact: true }),
    ).toBeVisible();
    await expect(
      child.getByRole("link", { name: /El dibujo debajo del papel/ }),
    ).toHaveCount(0);
    await expect(
      child.getByRole("heading", {
        name: "El dibujo debajo del papel",
        exact: true,
      }),
    ).toHaveCount(0);

    // Advance only the reserved task in this isolated database. The service's clock is tested separately.
    const filename = path.resolve(process.env.LEECONTIGO_E2E_DB!);
    expect(path.dirname(filename)).toBe(
      path.resolve("test-results/cuentas-db"),
    );
    const db = new DatabaseSync(filename);
    try {
      db.exec("PRAGMA busy_timeout=3000");
      const changed = db
        .prepare(
          `UPDATE reading_follow_ups SET opens_at=? WHERE task_id IN (
        SELECT t.id FROM learning_tasks t JOIN learning_profiles p ON p.id=t.profile_id
        WHERE p.workspace_id=? AND p.alias='Nube seguimiento'
      )`,
        )
        .run(Date.now() - 1000, workspaceId!);
      expect(changed.changes).toBe(1);
    } finally {
      db.close();
    }
    await child.reload();
    await expect(upcoming).toHaveCount(0);
    await child
      .getByRole("link", {
        name: "Leer «El dibujo debajo del papel»",
        exact: true,
      })
      .click();
    await expect(
      child.getByRole("heading", {
        name: "El dibujo debajo del papel",
        exact: true,
      }),
    ).toBeVisible();
    await expect(
      child.getByText(/Antes de comprobar tu respuesta/),
    ).toBeVisible();
    await answer(child, "Las partes que sobresalen");
    await expect(child.getByText("¡Lo descubriste!")).toBeVisible();
    await page.reload();
    await expect(comparison.getByText(/Con pista/)).toBeVisible();
    await expect(comparison.getByText(/Al primer intento/)).toBeVisible();
    await later.getByText("Registrar observación", { exact: true }).click();
    await later
      .getByLabel("Cómo encontró la pista")
      .selectOption("independiente");
    await later.getByLabel("Cómo explicó su respuesta").selectOption("juntos");
    await later.getByRole("button", { name: "Guardar observación" }).click();
    await expect(later.getByRole("status")).toHaveText(
      "Observación actualizada.",
    );
    await page.reload();
    await expect(
      first.locator("p").filter({ hasText: "Explicó la pista con ayuda" }),
    ).toBeVisible();
    await expect(
      later.locator("p").filter({ hasText: "Explicó la pista con ayuda" }),
    ).toBeVisible();
    await expect(
      later.locator("p").filter({ hasText: "Encontró la pista por su cuenta" }),
    ).toBeVisible();
    await expect(
      comparison
        .getByText("Al localizar la pista", { exact: true })
        .locator(".."),
    ).toContainText("Necesitó menos apoyo");
    await expect(
      comparison
        .getByText("Al explicar la relación", { exact: true })
        .locator(".."),
    ).toContainText("Mismo nivel de apoyo");
    await expect(
      comparison.getByText(/Esta parte apoya mi respuesta porque/),
    ).toBeVisible();
    await later.getByText("Cambiar observación", { exact: true }).click();
    await later
      .getByLabel("Cómo explicó su respuesta")
      .selectOption("independiente");
    await later.getByRole("button", { name: "Guardar observación" }).click();
    await expect(later.getByRole("status")).toHaveText(
      "Observación actualizada.",
    );
    await expect(
      later.locator("p").filter({ hasText: "Encontró la pista por su cuenta" }),
    ).toBeVisible();
    await expect(
      comparison.getByText(/Prueben con otro texto de dificultad parecida/),
    ).toBeVisible();
    const secondTab = await page.context().newPage();
    try {
      await secondTab.goto(page.url());
      const previous = secondTab.getByRole("region", {
        name: "El dibujo debajo del papel",
      });
      await previous.getByText("Cambiar observación", { exact: true }).click();
      await previous
        .getByLabel("Cómo explicó su respuesta")
        .selectOption("juntos");
      await later
        .getByLabel("Cómo encontró la pista")
        .selectOption("en_proceso");
      await later.getByRole("button", { name: "Guardar observación" }).click();
      await expect(later.getByLabel("Cómo explicó su respuesta")).toHaveValue(
        "independiente",
      );
      await previous
        .getByRole("button", { name: "Guardar observación" })
        .click();
      await expect(previous.getByRole("status")).toHaveText(
        "Observación actualizada.",
      );
      await expect(
        previous
          .locator("p")
          .filter({ hasText: "Sigue practicando cómo encontrar la pista" }),
      ).toBeVisible();
      await expect(
        previous.locator("p").filter({ hasText: "Explicó la pista con ayuda" }),
      ).toBeVisible();
    } finally {
      await secondTab.close();
    }
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(320);
    const audit = await new AxeBuilder({ page })
      .include("#lecturas-seguimiento")
      .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
      .analyze();
    expect(audit.violations).toEqual([]);
  } finally {
    await context.close();
  }
});
