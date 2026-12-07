import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { randomUUID } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import path from "node:path";
import { addReader, answer, getEntry } from "./helpers/aula";
import { grantPilot, openAccount } from "./helpers/comercial";

function releaseFixtureReading(workspaceId: string, alias: string) {
  // Change only the reserved task in the isolated test database.
  const filename = path.resolve(process.env.LEECONTIGO_E2E_DB!);
  expect(path.dirname(filename)).toBe(path.resolve("test-results/cuentas-db"));
  const db = new DatabaseSync(filename);
  try {
    db.exec("PRAGMA busy_timeout=3000");
    const changed = db
      .prepare(
        `UPDATE reading_follow_ups SET opens_at=? WHERE task_id IN (
        SELECT t.id FROM learning_tasks t JOIN learning_profiles p ON p.id=t.profile_id
        WHERE p.workspace_id=? AND p.alias=?
      )`,
      )
      .run(Date.now() - 1000, workspaceId, alias);
    expect(changed.changes).toBe(1);
  } finally {
    db.close();
  }
}

test("el seguimiento de sílabas observa por separado cómo las distingue y las junta", async ({
  page,
  browser,
  baseURL,
}) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await openAccount(page, `silabas-${randomUUID()}@example.invalid`);
  await page.getByLabel("Nombre del espacio").fill("Familia de sílabas");
  await page.getByLabel("Tipo de espacio").selectOption("family");
  await page.getByRole("button", { name: "Crear espacio" }).click();
  const { workspaceId } = await grantPilot(page, 3);
  await page.getByRole("link", { name: "Abrir el aula de lectura" }).click();
  await addReader(page, "Mateo de ensayo", "inicial");
  const code = await getEntry(page, "Mateo de ensayo");
  await page
    .getByRole("link", { name: "Ruta individual y próxima lectura" })
    .click();
  const next = page
    .getByRole("heading", { name: "Próxima práctica" })
    .locator("..");
  await next.getByText("Revisar «El ovillo de Lina»", { exact: true }).click();
  await next
    .getByRole("checkbox", { name: /He revisado la lectura original/ })
    .check();
  await next.getByRole("button", { name: "Confirmar asignación" }).click();
  const history = page
    .getByRole("heading", { name: "Historial del lector" })
    .locator("..");
  await expect(
    history.getByText("El ovillo de Lina", { exact: true }),
  ).toBeVisible();
  const child = await browser.newPage({
    baseURL,
    viewport: { width: 320, height: 720 },
  });
  try {
    await child.goto("/aprender");
    await child.getByLabel("Código de estudiante").fill(code);
    await child.getByRole("button", { name: "Abrir mis lecturas" }).click();
    await answer(child, "Lana");
    await expect(child.getByText("¡Lo descubriste!")).toBeVisible();
    await expect(child.getByText(/cómo las juntaste/)).toBeVisible();
    await page.reload();
    const schedule = page.getByText(
      "Programar seguimiento con «El camino de Mateo»",
      { exact: true },
    );
    await schedule.click();
    const form = schedule.locator("..");
    await form
      .getByRole("checkbox", { name: "Revisé el texto y la pregunta." })
      .check();
    await form.getByRole("button", { name: "Programar lectura" }).click();
    const comparison = page.getByRole("region", {
      name: "Lecturas de seguimiento",
    });
    const baseline = comparison.getByRole("region", {
      name: "El ovillo de Lina",
    });
    const later = comparison.getByRole("region", {
      name: "El camino de Mateo",
    });
    await expect(later.getByText(/Programada para el/)).toBeVisible();
    await baseline.getByText("Registrar observación", { exact: true }).click();
    await baseline
      .getByLabel("Cómo distinguió las sílabas")
      .selectOption("independiente");
    await baseline.getByLabel("Cómo juntó las sílabas").selectOption("juntos");
    await baseline.getByRole("button", { name: "Guardar observación" }).click();
    await expect(baseline.getByRole("status")).toHaveText(
      "Observación actualizada.",
    );
    await expect(
      comparison.getByText(/decirlas juntas en el mismo orden/),
    ).toBeVisible();
    await child.reload();
    await expect(
      child
        .getByRole("region", { name: "Próximas lecturas" })
        .getByText("El camino de Mateo"),
    ).toBeVisible();
    await expect(
      child.getByRole("link", { name: "Leer «El camino de Mateo»" }),
    ).toHaveCount(0);
    releaseFixtureReading(workspaceId!, "Mateo de ensayo");
    await child.reload();
    await child
      .getByRole("link", { name: "Leer «El camino de Mateo»" })
      .click();
    await answer(child, "Mapa");
    await expect(child.getByText("¡Lo descubriste!")).toBeVisible();
    await page.reload();
    await later.getByText("Registrar observación", { exact: true }).click();
    await later
      .getByLabel("Cómo distinguió las sílabas")
      .selectOption("independiente");
    await later
      .getByLabel("Cómo juntó las sílabas")
      .selectOption("independiente");
    await later.getByRole("button", { name: "Guardar observación" }).click();
    await expect(later.getByRole("status")).toHaveText(
      "Observación actualizada.",
    );
    await expect(
      comparison.getByText("Juntar las sílabas", { exact: true }).locator(".."),
    ).toContainText("Necesitó menos apoyo");
    await expect(comparison.getByText(/Usen dos sílabas nuevas/)).toBeVisible();
    const audit = await new AxeBuilder({ page })
      .include("#lecturas-seguimiento")
      .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
      .analyze();
    expect(audit.violations).toEqual([]);
  } finally {
    await child.close();
  }
});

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

    releaseFixtureReading(workspaceId!, "Nube seguimiento");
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

test("el docente filtra el apoyo observado y envía una lectura a su selección", async ({
  page,
  browser,
  baseURL,
}) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await openAccount(page, `refuerzo-${randomUUID()}@example.invalid`);
  await page
    .getByLabel("Nombre del espacio")
    .fill("Colegio ficticio de lectura");
  await page.getByLabel("Tipo de espacio").selectOption("school");
  await page.getByRole("button", { name: "Crear espacio" }).click();
  await grantPilot(page, 25);
  await page.getByRole("link", { name: "Abrir el aula de lectura" }).click();
  await page.getByText("Crear grupo o curso", { exact: true }).click();
  await page.getByLabel("Nombre del grupo", { exact: true }).fill("Horizonte");
  await page.getByLabel("Curso", { exact: true }).fill("Primaria");
  await page.getByRole("button", { name: "Guardar grupo" }).click();
  await addReader(page, "Brisa ejemplo", "fluidez");
  await addReader(page, "Jardín ejemplo", "fluidez");
  const code = await getEntry(page, "Brisa ejemplo");
  const route = await page
    .getByRole("link", { name: "Ruta individual y próxima lectura" })
    .getAttribute("href");
  const peerCode = await getEntry(page, "Jardín ejemplo");
  const group = await page
    .getByRole("link", { name: "Ver habilidades de Horizonte" })
    .getAttribute("href");
  expect(route && group).toBeTruthy();
  await page.goto(route!);
  const next = page
    .getByRole("heading", { name: "Próxima práctica" })
    .locator("..");
  await next
    .getByText("Revisar «La huella de la hoja»", { exact: true })
    .click();
  await next
    .getByRole("checkbox", { name: /He revisado la lectura original/ })
    .check();
  await next.getByRole("button", { name: "Confirmar asignación" }).click();
  await expect(
    page.getByRole("heading", { name: "Historial del lector" }).locator(".."),
  ).toContainText("La huella de la hoja");
  const child = await browser.newPage({ baseURL });
  const peer = await browser.newPage({ baseURL });
  try {
    await child.goto("/aprender");
    await child.getByLabel("Código de estudiante").fill(code);
    await child.getByRole("button", { name: "Abrir mis lecturas" }).click();
    await answer(child, "Una huella que queda en el papel");
    await expect(child.getByText("¡Lo descubriste!")).toBeVisible();
    await page.reload();
    const schedule = page.getByText(
      "Programar seguimiento con «El dibujo debajo del papel»",
      { exact: true },
    );
    await schedule.click();
    const form = schedule.locator("..");
    await form.getByLabel("Cuándo podrá abrirla").selectOption("3");
    await form
      .getByRole("checkbox", { name: "Revisé el texto y la pregunta." })
      .check();
    await form.getByRole("button", { name: "Programar lectura" }).click();
    const baseline = page.getByRole("region", { name: "La huella de la hoja" });
    await baseline.getByText("Registrar observación", { exact: true }).click();
    await baseline
      .getByLabel("Cómo encontró la pista")
      .selectOption("independiente");
    await baseline
      .getByLabel("Cómo explicó su respuesta")
      .selectOption("juntos");
    await baseline.getByRole("button", { name: "Guardar observación" }).click();
    await expect(baseline.getByRole("status")).toHaveText(
      "Observación actualizada.",
    );
    await page.goto(group!);
    await page
      .getByRole("link", {
        name: "Preparar un refuerzo de vocabulario en contexto",
      })
      .click();
    const focus = page.getByRole("region", {
      name: "Refuerzo de vocabulario en contexto",
    });
    const filters = focus.getByRole("navigation", {
      name: "Filtrar por apoyo observado",
    });
    await expect(
      filters.getByRole("link", { name: "Completar la observación · 1" }),
    ).toBeVisible();
    const explanation = filters.getByRole("link", {
      name: "Explicar la relación · 1",
    });
    await explanation.click();
    await expect(explanation).toHaveAttribute("aria-current", "true");
    await focus.getByText("Ver lectores y su evidencia").click();
    await expect(
      focus.getByText("Respuestas en ejercicios · Por observar"),
    ).toBeVisible();
    await expect(
      focus.getByRole("link", { name: "Ruta de Brisa ejemplo" }),
    ).toHaveAttribute("href", /#lecturas-seguimiento$/);
    await expect(
      focus.getByRole("link", { name: "Ruta de Jardín ejemplo" }),
    ).toHaveCount(0);
    await expect(
      focus.getByText(/Esta parte apoya mi respuesta porque/),
    ).toBeVisible();
    const suggested = focus.getByRole("link", {
      name: /Una línea en la tierra/,
    });
    await expect(suggested).toHaveAttribute("aria-current", "true");
    await expect(page).toHaveURL(/[?&]lectura=surco-huerto(?:[&#]|$)/);
    await expect(explanation).toHaveAttribute("aria-current", "true");
    await focus.getByText("Revisar «Una línea en la tierra»").click();
    const recipient = focus.getByRole("checkbox", { name: /Brisa ejemplo/ });
    await expect(recipient).not.toBeChecked();
    await expect(
      focus.getByRole("checkbox", { name: /Jardín ejemplo/ }),
    ).toHaveCount(0);
    await recipient.check();
    await focus.getByRole("checkbox", { name: /Revisé el ejercicio/ }).check();
    await focus.getByRole("button", { name: "Asignar a la selección" }).click();
    await expect(focus.getByRole("status")).toHaveText(
      "Ejercicio asignado a un lector.",
    );
    await expect(suggested).toHaveAttribute("aria-current", "true");
    await expect(
      focus.getByText(
        "Todos los lectores de esta selección ya tienen «Una línea en la tierra».",
      ),
    ).toBeVisible();
    await page.reload();
    await expect(suggested).toHaveAttribute("aria-current", "true");
    await child.reload();
    await expect(
      child.getByRole("link", { name: "Leer «Una línea en la tierra»" }),
    ).toBeVisible();
    await peer.goto("/aprender");
    await peer.getByLabel("Código de estudiante").fill(peerCode);
    await peer.getByRole("button", { name: "Abrir mis lecturas" }).click();
    await expect(
      peer.getByRole("heading", { name: "Las lecturas de Jardín ejemplo" }),
    ).toBeVisible();
    await expect(peer.getByText("Una línea en la tierra")).toHaveCount(0);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(320);
    const audit = await new AxeBuilder({ page })
      .include("#refuerzo")
      .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
      .analyze();
    expect(audit.violations).toEqual([]);
  } finally {
    await Promise.all([child.close(), peer.close()]);
  }
});
