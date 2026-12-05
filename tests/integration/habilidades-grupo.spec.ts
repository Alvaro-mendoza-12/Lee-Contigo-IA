import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { randomUUID } from "node:crypto";
import { addReader, answer, getEntry } from "./helpers/aula";
import { grantPilot, openAccount } from "./helpers/comercial";

test("el grupo muestra la necesidad de refuerzo y recibe ejercicios según la etapa", async ({
  page,
  browser,
  baseURL,
}) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await openAccount(page, "habilidades-" + randomUUID() + "@example.invalid");
  await page.getByLabel("Nombre del espacio").fill("Escuela ficticia");
  await page.getByLabel("Tipo de espacio").selectOption("school");
  await page.getByRole("button", { name: "Crear espacio" }).click();
  await grantPilot(page, 25);
  await page.getByRole("link", { name: "Abrir el aula de lectura" }).click();
  await page.getByText("Crear grupo o curso", { exact: true }).click();
  await page.getByLabel("Nombre del grupo", { exact: true }).fill("Bosque");
  await page.getByLabel("Curso", { exact: true }).fill("Lectura");
  await page.getByRole("button", { name: "Guardar grupo" }).click();
  await addReader(page, "Nube ejemplo", "fluidez");
  await addReader(page, "Pino ejemplo", "inicial");
  const code = await getEntry(page, "Nube ejemplo");
  const route = await page
    .getByRole("link", { name: "Ruta individual y próxima lectura" })
    .getAttribute("href");
  expect(route).toBeTruthy();
  const group = page.getByRole("link", { name: "Ver habilidades de Bosque" });
  await group.click();
  await expect(
    page.getByRole("heading", { name: "Habilidades de Bosque" }),
  ).toBeVisible();
  const groupPage = page.url();
  const stage = page.getByRole("region", { name: "Leer con fluidez" });
  const vocab = stage.getByRole("article", { name: "Vocabulario en contexto" });
  await expect(
    vocab.locator("dl div").filter({ hasText: "Por observar" }),
  ).toContainText("1");
  const learner = await browser.newContext({
    baseURL,
    viewport: { width: 320, height: 720 },
  });
  try {
    const child = await learner.newPage();
    await child.goto("/aprender");
    await child.getByLabel("Código de estudiante").fill(code);
    await child.getByRole("button", { name: "Abrir mis lecturas" }).click();
    await expect(
      child.getByRole("heading", { name: "Las lecturas de Nube ejemplo" }),
    ).toBeVisible();
    await vocab
      .getByText("Elegir ejercicio de vocabulario en contexto", { exact: true })
      .click();
    for (const [title, wrong, correct] of [
      [
        "La huella de la hoja",
        "Una hoja que crece de nuevo",
        "Una huella que queda en el papel",
      ],
      [
        "El dibujo debajo del papel",
        "El color de la tiza",
        "Las partes que sobresalen",
      ],
    ]) {
      const preview = vocab
        .locator("details")
        .filter({ has: page.getByText(`Revisar «${title}»`, { exact: true }) })
        .last();
      await preview.locator("summary").click();
      await expect(
        preview.getByText("1 lector de esta etapa recibirá el ejercicio."),
      ).toBeVisible();
      await preview
        .getByRole("checkbox", { name: "Revisé el ejercicio para este grupo." })
        .check();
      await preview.getByRole("button", { name: "Asignar al grupo" }).click();
      await expect(preview.getByRole("status")).toHaveText(
        "Ejercicio asignado a un lector.",
      );
      await child.reload();
      await expect(
        child.getByRole("heading", { name: title, exact: true }),
      ).toBeVisible();
      await answer(child, wrong);
      await expect(child.getByText(/Una pista para ti/)).toBeVisible();
      await expect(
        child.getByRole("heading", { name: "Volvamos al texto" }),
      ).toHaveCount(0);
      await answer(child, correct);
      await expect(child.getByText("¡Lo descubriste!")).toBeVisible();
      const review = child.getByRole("complementary", {
        name: "Volvamos al texto",
      });
      await expect(review.getByText(correct, { exact: true })).toBeVisible();
    }
    await page.reload();
    await expect(
      vocab.locator("dl div").filter({ hasText: "Necesitaron apoyo" }),
    ).toContainText("1");
    await expect(
      vocab.getByText(/Relean la frase con la palabra/),
    ).toBeVisible();
    await stage
      .getByText("Escritura, ortografía y resolución de problemas", {
        exact: true,
      })
      .click();
    const workshop = stage
      .locator("details")
      .filter({
        has: page.getByText("Revisar «Los carteles de la feria»", {
          exact: true,
        }),
      })
      .last();
    await workshop.locator("summary").click();
    await workshop
      .getByRole("checkbox", { name: "Revisé el ejercicio para este grupo." })
      .check();
    await workshop.getByRole("button", { name: "Asignar al grupo" }).click();
    await expect(workshop.getByRole("status")).toHaveText(
      "Ejercicio asignado a un lector.",
    );
    await child.reload();
    await expect(
      child.getByRole("link", { name: /Los carteles de la feria/ }),
    ).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(320);
    const { violations } = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
      .analyze();
    expect(violations.map(({ id }) => id)).toEqual([]);
    await page.goto(route!);
    await expect(
      page.getByText("Lo que se repitió en 2 lecturas."),
    ).toBeVisible();
    await expect(
      page.getByText(/Tapen la palabra y lean lo que hay alrededor/),
    ).toBeVisible();
    const history = page.locator("section").filter({
      has: page.getByRole("heading", { name: "Historial del lector" }),
    });
    const row = history
      .getByRole("listitem")
      .filter({ hasText: "El dibujo debajo del papel" });
    await row.getByText("Revisar respuestas", { exact: true }).click();
    await expect(
      row.getByText("El color de la tiza", { exact: true }),
    ).toBeVisible();
    await expect(
      row.getByText("Después de la pista", { exact: true }),
    ).toBeVisible();
    await expect(row.getByText(/¿Cuáles se veían en el papel\?/)).toBeVisible();

    await page.goto(groupPage);
    await page.getByRole("link", { name: /Volver al aula/ }).click();
    await addReader(page, "Viento ejemplo", "fluidez");
    const secondCode = await getEntry(page, "Viento ejemplo");
    await group.click();
    await vocab
      .getByRole("link", {
        name: "Preparar un refuerzo de vocabulario en contexto",
      })
      .click();
    const focus = page.getByRole("region", {
      name: "Refuerzo de vocabulario en contexto",
    });
    await focus.getByText("Ver lectores y su evidencia").click();
    await expect(
      focus.getByRole("listitem").filter({ hasText: "Ruta de Nube ejemplo" }),
    ).toContainText("Necesitó apoyo en dos lecturas");
    await expect(
      focus.getByRole("listitem").filter({ hasText: "Ruta de Viento ejemplo" }),
    ).toContainText("Por observar");
    await expect(
      focus.getByRole("link", { name: "Ruta de Pino ejemplo" }),
    ).toHaveCount(0);
    await focus.getByRole("link", { name: /Una línea en la tierra/ }).click();
    await focus.getByText("Revisar «Una línea en la tierra»").click();
    const send = focus.getByRole("button", { name: "Asignar a la selección" });
    const confirmed = focus.getByRole("checkbox", {
      name: /Revisé el ejercicio/,
    });
    await confirmed.check();
    await send.click();
    await expect(focus.getByRole("status")).toHaveText(
      "Marca al menos un lector para enviar la lectura.",
    );
    await focus.getByRole("checkbox", { name: /Nube ejemplo/ }).check();
    await confirmed.check();
    await send.click();
    await expect(focus.getByRole("status")).toHaveText(
      "Ejercicio asignado a un lector.",
    );
    await expect(
      focus.getByRole("checkbox", { name: /Nube ejemplo/ }),
    ).toHaveCount(0);
    await expect(
      focus.getByRole("checkbox", { name: /Viento ejemplo/ }),
    ).not.toBeChecked();
    await child.reload();
    await expect(
      child.getByRole("heading", { name: "Una línea en la tierra" }),
    ).toBeVisible();

    const second = await browser.newPage({ baseURL });
    try {
      await second.goto("/aprender");
      await second.getByLabel("Código de estudiante").fill(secondCode);
      await second.getByRole("button", { name: "Abrir mis lecturas" }).click();
      await expect(
        second.getByRole("heading", { name: "Las lecturas de Viento ejemplo" }),
      ).toBeVisible();
      await expect(second.getByText("Una línea en la tierra")).toHaveCount(0);
    } finally {
      await second.close();
    }
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(320);
    const focusedA11y = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
      .analyze();
    expect(focusedA11y.violations.map(({ id }) => id)).toEqual([]);
  } finally {
    await learner.close();
  }
});
