import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("Herramientas vuelve a la práctica con avance y Ajustes lo puede borrar", async ({
  page,
}) => {
  await page.goto("/herramientas/palabras?palabra=surco-huerto");
  await page
    .getByRole("radio", { name: "La abertura es larga y estrecha." })
    .check();
  await page.getByRole("button", { name: "Comprobar mi respuesta" }).click();
  await expect(page.getByRole("status")).toContainText("La segunda oración");

  await page.goto("/herramientas");
  const card = page.getByRole("link", {
    name: "Palabras con pistas",
    exact: true,
  });
  await expect(card).toContainText("Retomar «surco»");
  await expect(card).toHaveAttribute(
    "href",
    "/herramientas/palabras?palabra=surco-huerto",
  );
  await card.click();
  await expect(
    page.getByRole("heading", { name: "Pruébala en otra frase" }),
  ).toBeVisible();

  await page.goto("/leer/puente-de-ardillas?nivel=paso");
  await page.getByRole("button", { name: "Ajustes", exact: true }).click();
  const settings = page.getByRole("dialog", { name: "Ajustes de lectura" });
  await settings.getByRole("button", { name: "Borrar mi progreso" }).click();
  await settings.getByRole("button", { name: "Sí, borrar" }).click();
  await page.goto("/herramientas");
  await expect(card).toHaveAttribute("href", "/herramientas/palabras");
  await page.goto("/herramientas/palabras?palabra=surco-huerto");
  await expect(
    page.getByRole("heading", { name: "Encuentra la pista" }),
  ).toBeVisible();
});

test("al terminar una práctica, Herramientas abre la siguiente pendiente", async ({
  page,
}) => {
  await page.goto("/herramientas");
  const card = page.getByRole("link", {
    name: "Palabras con pistas",
    exact: true,
  });
  await card.click();
  const check = page.getByRole("button", { name: "Comprobar mi respuesta" });
  await page.getByRole("radio", { name: "Dice hola con un gesto." }).check();
  await check.click();
  await page.getByRole("button", { name: "Probar en otra frase" }).click();
  await page.getByRole("radio", { name: "Saludó a Luz." }).check();
  await check.click();
  await page.getByRole("button", { name: "Terminar práctica" }).click();
  await expect(
    page.getByRole("heading", { name: "Una palabra para recordar" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Volver a herramientas" }).click();
  await expect(card).toContainText("prácticas terminadas · Sigue con «surco»");
  await page.reload();
  await expect(card).toHaveAttribute(
    "href",
    "/herramientas/palabras?palabra=surco-huerto",
  );
  await card.click();
  await expect(
    page.getByRole("group", {
      name: "¿Qué detalle te ayuda a imaginar el surco?",
    }),
  ).toBeVisible();
});

test("el tiempo empieza al elegir un cuento y muestra cómo continuar desde la misma página", async ({
  page,
}) => {
  await page.goto("/biblioteca");
  await page
    .getByRole("navigation", { name: "Navegación principal" })
    .getByRole("link", { name: "Herramientas", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Herramientas de lectura" }),
  ).toBeVisible();
  await page.setViewportSize({ width: 320, height: 740 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.getByRole("link", { name: "Ver ejercicios" }).click();
  const practices = page.getByRole("region", {
    name: "Practica con una historia",
  });
  await expect(practices).toBeFocused();
  await expect(practices.getByRole("link")).toHaveCount(5);
  await expect(
    practices.getByRole("link", { name: /Lee otra vez, más fluido/ }),
  ).toHaveAttribute("href", "/herramientas/fluidez");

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
  await page.evaluate(() => localStorage.removeItem("tutorial-visto"));
  await expect(page.getByRole("button", { name: "5 min", exact: true }))
    .toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "3 min", exact: true }).click();
  await page.getByRole("link", { name: "Empezar", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Elige un cuento" })).toBeVisible();
  await expect(page.getByRole("timer")).toHaveCount(0);
  await page.clock.fastForward(10_000);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const firstStory = page.getByRole("link", { name: /^Leer / }).first();
  const storyHref = await firstStory.getAttribute("href");
  await firstStory.click();
  await expect(page).toHaveURL(/\/leer\/[^?]+\?nivel=paso&tiempo=3$/);
  const timer = page.getByRole("timer");
  await expect(timer).toHaveText(/^(3:00|2:5[0-9])$/);
  const pause = page.getByRole("button", { name: "Pausar", exact: true });
  const resume = page.getByRole("button", { name: "Continuar", exact: true });
  await expect(pause).toBeEnabled();
  await page.getByRole("button", { name: "Página siguiente" }).click();
  const currentPage = page.getByText(/^Página 2 de /);
  await expect(currentPage).toBeVisible();
  await expect(timer).toBeInViewport();
  await page.clock.fastForward(30_000);
  await page.reload();
  await expect(pause).toBeEnabled();
  await expect(timer).toHaveText(/^2:[0-3]\d$/);
  await expect(currentPage).toBeVisible();
  await pause.click();
  const pausedAt = await timer.innerText();
  expect(pausedAt).toMatch(/^2:[0-5]\d$/);
  await page.clock.fastForward(10_000);
  await page.reload();
  await expect(resume).toBeEnabled();
  await expect(timer).toHaveText(pausedAt);
  await resume.click();
  await page.clock.fastForward(180_000);
  const completed = page.getByRole("heading", { name: "¡Terminaste tu tiempo de lectura!" });
  await expect(completed).toBeFocused();
  await page.reload();
  await expect(completed).toBeVisible();
  await expect(page.getByRole("link", { name: "Practicar este cuento" })).toHaveCount(0);
  await page.getByRole("button", { name: "Seguir leyendo", exact: true }).click();
  await expect(currentPage).toBeVisible();
  await expect(timer).toHaveCount(0);
  await page.reload();
  await expect(timer).toHaveCount(0);
  await expect(completed).toHaveCount(0);
  await page.getByRole("link", { name: "Volver a las historias" }).click();
  await expect(page.getByRole("heading", { name: "Elige un cuento" })).toBeVisible();
  const sameStory = page.getByRole("link").and(page.locator(`[href="${storyHref}"]`));
  await sameStory.first().click();
  await expect(pause).toBeEnabled();
  await expect(timer).toHaveText(/^(3:00|2:5[0-9])$/);
  await expect(completed).toHaveCount(0);
});

test("al llegar a la última página el fin del tiempo enlaza a la práctica del mismo cuento", async ({
  page,
}) => {
  await page.clock.install();
  await page.goto("/leer/semilla-viajera?tiempo=5");
  await expect(page.getByRole("button", { name: "Pausar", exact: true })).toBeVisible();
  const next = page.getByRole("button", { name: "Página siguiente" });
  const progression = page.getByText(/^Página \d+ de \d+$/);
  const pageCount = Number((await progression.innerText()).match(/de (\d+)/)?.[1]);
  expect(pageCount).toBeGreaterThan(1);
  for (let i = 1; i < pageCount; i += 1) {
    await next.click();
  }
  await page.clock.fastForward(300_000);
  await expect(
    page.getByRole("heading", { name: "¡Terminaste tu tiempo de lectura!" }),
  ).toBeFocused();
  await page.getByRole("link", { name: "Practicar este cuento" }).click();
  await expect(page).toHaveURL(/\/practicar\/semilla-viajera\?nivel=paso$/);
});

test("la página de herramientas requiere una cuenta o un código de lector", async ({
  page,
  context,
}) => {
  await context.clearCookies();
  await page.goto("/herramientas");
  await expect(page).toHaveURL(/\/cuenta\?aviso=lectura/);
});
