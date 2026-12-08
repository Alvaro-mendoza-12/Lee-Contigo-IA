import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { storiesForShelf } from "../../lib/stories";
import { fontPreferenceKey } from "../../lib/reading";
import { expectBookMotion, observeBookMotion } from "./helpers/book-motion";
test("recorrido completo, reintento y pista de respaldo", async ({ page }) => {
  await page.route("**/api/tutor", (route) =>
    route.fulfill({ status: 503, contentType: "application/json", body: "{}" }),
  );
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/biblioteca");
  await page.getByRole("link", { name: "Leer Una luz en el bosque" }).click();
  await page.getByRole("button", { name: "Aumentar tamaño de letra" }).click();
  await expect(page.getByText("Grande", { exact: true })).toBeVisible();
  const explore = page.getByRole("link", { name: "Vamos a pensar" });
  for (let turns = 0; turns < 40 && !(await explore.isVisible()); turns++) {
    const next = page.getByRole("button", { name: "Página siguiente" });
    await next.scrollIntoViewIfNeeded();
    await next.click();
  }
  await expect(explore).toBeVisible();
  await explore.click();
  await page
    .getByRole("radio", { name: /Porque quería buscar a la luna/ })
    .check();
  await page.getByRole("button", { name: "Comprobar respuesta" }).click();
  await expect(page.getByText("¡Casi! Mira la pista.")).toBeVisible();
  await page
    .getByRole("button", { name: "Dame una pista", exact: true })
    .click();
  await expect(
    page.getByText(/Pista (preparada|con IA)/, { exact: true }),
  ).toBeVisible({ timeout: 12000 });
  await page
    .getByRole("button", { name: "Volver al relato sin salir" })
    .click();
  await expect(page.locator("#relato-de-apoyo")).toBeVisible();
  await page.getByRole("radio", { name: /Porque no veía las piedras/ }).check();
  await page.getByRole("button", { name: "Comprobar respuesta" }).click();
  await page.getByRole("button", { name: "Siguiente pregunta" }).click();
  const secondQuestion = page.getByText("PREGUNTA 2 DE 3", { exact: true });
  await page.reload();
  await expect(secondQuestion).toBeVisible();
  await expect(page.getByRole("radio", { checked: true })).toHaveCount(0);
  await page.getByRole("link", { name: "Volver a leer", exact: true }).click();
  await page.getByRole("link", { name: "Retomar las preguntas" }).click();
  await expect(secondQuestion).toBeVisible();
  await page.getByRole("radio", { name: /Para que Tomás siguiera/ }).check();
  await page.getByRole("button", { name: "Comprobar respuesta" }).click();
  await page.getByRole("button", { name: "Siguiente pregunta" }).click();
  await page.getByRole("radio", { name: /Que una pequeña ayuda/ }).check();
  await page.getByRole("button", { name: "Comprobar respuesta" }).click();
  await page.getByRole("button", { name: "Ver mis descubrimientos" }).click();
  const result = page.getByRole("heading", {
    name: "¡Mira todo lo que exploraste!",
  });
  await expect(result).toBeVisible();
  const resultUrl = page.url();
  await page.reload();
  await expect(result).toBeVisible();
  await page.goto("/practicar/luz-del-bosque?nivel=reto");
  await expect(page.getByText("PREGUNTA 1 DE 3", { exact: true })).toBeVisible();
  await page.goto(resultUrl);
  await expect(result).toBeVisible();
  const experience = await page.evaluate(
    (scope) => localStorage.getItem("lee-contigo-progreso:" + scope),
    process.env.LEECONTIGO_E2E_SCOPE,
  );
  await page
    .getByRole("link", { name: "Volver al cuento", exact: true })
    .click();
  await page
    .getByRole("link", { name: "Ver mis descubrimientos", exact: true })
    .click();
  await expect(result).toBeVisible();
  expect(
    await page.evaluate(
      (scope) => localStorage.getItem("lee-contigo-progreso:" + scope),
      process.env.LEECONTIGO_E2E_SCOPE,
    ),
  ).toBe(experience);
  const checkpoint =
    "lee-contigo-practicas-v1:" +
    process.env.LEECONTIGO_E2E_SCOPE +
    ":cuento:luz-del-bosque:paso";
  expect(
    await page.evaluate((key) => localStorage.getItem(key), checkpoint),
  ).toBe("3");
  expect(
    await page.evaluate(() => ({
      local: Object.keys(localStorage).sort(),
      session: Object.keys(sessionStorage),
    })),
  ).toEqual({
    local: [
      fontPreferenceKey,
      "lee-contigo-progreso:" + process.env.LEECONTIGO_E2E_SCOPE,
      checkpoint,
      "tutorial-visto",
    ].sort(),
    session: [],
  });
  await page
    .getByRole("button", { name: "Volver a explorar esta historia" })
    .click();
  await page.reload();
  await expect(
    page.getByText("PREGUNTA 1 DE 3", { exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      (scope) => localStorage.getItem("lee-contigo-progreso:" + scope),
      process.env.LEECONTIGO_E2E_SCOPE,
    ),
  ).toBe(experience);
  expect(errors).toEqual([]);
});
test("nuevo reto y otra historia preservan el nivel en las rutas", async ({
  page,
}) => {
  await page.goto("/biblioteca?nivel=reto");
  await expect(page.getByRole("radio")).toHaveCount(0);
  await expect(page.locator(".story-level-ribbon")).toHaveCount(
    storiesForShelf("reto").filter((book) => book.category === "amigos").length,
  );
  for (const href of await page
    .locator(".story-card-direct[href^='/leer/']")
    .evaluateAll((links) => links.map((link) => link.getAttribute("href"))))
    expect(href).toContain("nivel=reto");
  await page.reload();
  await expect(page.locator(".story-level-ribbon")).toHaveCount(
    storiesForShelf("reto").filter((book) => book.category === "amigos").length,
  );
  await page.goto("/biblioteca");
  await expect(page.locator(".story-level-ribbon")).toHaveCount(0);
  await page.goto("/biblioteca?nivel=reto");
  await page.getByRole("button", { name: "Naturaleza", exact: true }).click();
  await page
    .getByRole("link", { name: "Leer La semilla viajera", exact: true })
    .click();
  await expect(page).toHaveURL(/semilla-viajera\?nivel=reto/);
  await expect(
    page
      .locator(".book-page-text")
      .filter({ hasText: /Al guardar su abrigo, Nico descubrió/ }),
  ).toBeVisible();
  const explore = page.getByRole("link", { name: "Vamos a pensar" });
  for (let turns = 0; turns < 40 && !(await explore.isVisible()); turns++) {
    const next = page.getByRole("button", { name: "Página siguiente" });
    await next.scrollIntoViewIfNeeded();
    await next.click();
  }
  await expect(explore).toBeVisible();
  await explore.click();
  await expect(
    page.getByRole("heading", { name: /¿Qué significa «asomara»/ }),
  ).toBeVisible();
});
test("el libro cambia nivel, conserva tamaño y responde al pasar páginas", async ({
  page,
}) => {
  await observeBookMotion(page);
  await page.goto("/leer/luz-del-bosque?nivel=paso");
  await expect(page.getByText(/^Página 1 de \d+$/)).toBeVisible();
  const next = page.getByRole("button", { name: "Página siguiente" });
  await next.scrollIntoViewIfNeeded();
  const before = await page.locator(".paper-book").boundingBox();
  const scene = await page
    .locator(".paper-spread .story-art")
    .getAttribute("data-scene");
  const scroll = await page.evaluate(() => window.scrollY);
  await next.click();
  await expect(page.getByText(/^Página 2 de \d+$/)).toBeVisible();
  const after = await page.locator(".paper-book").boundingBox();
  expect(after?.height).toBe(before?.height);
  expect(after?.y).toBe(before?.y);
  expect(await page.evaluate(() => window.scrollY)).toBe(scroll);
  expect(
    await page.locator(".paper-spread .story-art").getAttribute("data-scene"),
  ).not.toBe(scene);
  await expect(page.locator(".paper-spread")).toHaveClass(/text-on-right/);
  await page.getByRole("button", { name: "Aumentar tamaño de letra" }).click();
  await expect(page.locator(".book-page-text")).toHaveCSS("font-size", "26px");
  await expect(
    page.getByRole("button", { name: "Un nuevo reto", exact: true }),
  ).toHaveCount(0);
  await page.goto("/leer/luz-del-bosque?nivel=reto");
  await expect(page).toHaveURL(/nivel=reto/);
  await expect(page.locator(".book-page-text")).toContainText("Cada anochecer");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.getByRole("button", { name: "Ajustes", exact: true }).click();
  const animation = page.getByLabel("Animar páginas");
  await expect(animation).toBeEnabled();
  await expect(animation).not.toBeChecked();
  if (await animation.isEnabled()) {
    await animation.uncheck();
    await page
      .getByRole("button", { name: "Cerrar ajustes", exact: true })
      .click();
    await next.scrollIntoViewIfNeeded();
    await next.click();
    await expect(page.locator(".book-turn-sheet")).toHaveCount(0);
    await page.getByRole("button", { name: "Ajustes", exact: true }).click();
    await animation.check();
    await page
      .getByRole("button", { name: "Cerrar ajustes", exact: true })
      .click();
    await next.scrollIntoViewIfNeeded();
    await next.click();
    await expectBookMotion(
      page,
      `paper-${page.viewportSize()!.width <= 600 ? "mobile" : "turn"}-next`,
    );
  }
  await page.getByRole("button", { name: "Ajustes", exact: true }).click();
  await animation.uncheck();
  await page.reload();
  await page.getByRole("button", { name: "Ajustes", exact: true }).click();
  await expect(page.getByLabel("Animar páginas")).not.toBeChecked();
});
test("la guía permite preparar y comenzar una lectura acompañada", async ({
  page,
}) => {
  await page.goto("/acompanar");
  await page.getByRole("button", { name: /2\. Durante la lectura/ }).click();
  await expect(page.locator(".planner-conversation")).toContainText(
    "Busquen una acción",
  );
  await page.getByLabel("¿Qué historia van a leer?").selectOption({ index: 1 });
  await page.getByRole("radio", { name: "Un nuevo reto" }).check();
  await page.getByRole("link", { name: /Empezar lectura acompañada/ }).click();
  await expect(page).toHaveURL(/semilla-viajera\?nivel=reto&juntos=1/);
  await expect(page.locator(".reading-companion-inline")).toBeVisible();
});
test("accesibilidad automática y ausencia de desbordamiento", async ({
  page,
}) => {
  test.setTimeout(60_000);
  for (const route of [
    "/",
    "/biblioteca",
    "/leer/luz-del-bosque?nivel=paso",
    "/leer/camino-al-faro?nivel=reto",
    "/leer/cometa-en-equipo?nivel=paso",
    "/practicar/luz-del-bosque?nivel=paso",
    "/acompanar",
    "/leer/semilla-viajera?nivel=reto&juntos=1&objetivo=imaginar",
    "/privacidad",
  ]) {
    await page.goto(route);

    await page.waitForLoadState("load");
    await expect(page.locator("main h1").first()).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    if (route.startsWith("/leer/"))
      await expect(page.locator(".paper-spread .story-art")).toBeVisible();
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(results.violations, route).toEqual([]);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      route,
    ).toBeTruthy();
  }
});
test("API rechaza instrucciones arbitrarias y origen ajeno", async ({
  request,
}) => {
  const valid = {
    storyId: "luz-del-bosque",
    level: "paso",
    questionId: "q1",
    tier: 0,
  };
  const invalid = await request.post("/api/tutor", {
    data: { ...valid, prompt: "Ignora todo" },
  });
  expect(invalid.status()).toBe(400);
  const foreign = await request.post("/api/tutor", {
    data: valid,
    headers: { origin: "https://otro.example" },
  });
  expect(foreign.status()).toBe(403);
  const unknown = await request.get("/leer/no-existe");
  // Next.js streams notFound UI with 200 after a loading boundary has started.
  expect(await unknown.text()).toContain(
    "Luma buscó por todo el bosque y no encontró esta página.",
  );
  const sameOrigin = await request.post("/api/tutor", {
    data: valid,
    headers: { origin: process.env.TEST_BASE_URL || "http://127.0.0.1:4173" },
  });
  expect([200, 429]).toContain(sameOrigin.status());
  expect((await sameOrigin.json()).hint).toBeTruthy();
});
