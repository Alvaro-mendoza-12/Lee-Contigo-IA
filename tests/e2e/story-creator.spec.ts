import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { composeStoryPlan } from "../../lib/story-illustrations";
import sharp from "sharp";
import { expectMobileReaderLayout } from "./helpers/reader-layout";
import { expectBookMotion, observeBookMotion } from "./helpers/book-motion";
import { readingPlaceKey } from "../../lib/reading-place";

const story = {
  title: "La tortuga y la luz",
  subtitle: "Una aventura pequeña con un gran descubrimiento",
  paragraphs: [
    "Una tortuga curiosa encontró un mapa junto al jardín y quiso saber adónde llevaba el sendero. Se detuvo para mirar los dibujos y preparar su bolso.",
    "El camino subía hasta una colina. La tortuga avanzó despacio y escuchó el viento entre las hojas. Al llegar a la curva, volvió a consultar las señales del mapa.",
    "Al llegar arriba, vio que una luciérnaga buscaba el camino de regreso a casa y parecía confundida. Se acercó con calma para escuchar su problema.",
    "Las dos observaron el mapa y reconocieron un árbol junto a la curva del río. Decidieron seguir aquel sendero despacio, buscando señales entre las piedras.",
    "La luciérnaga alumbró las ramas y la tortuga encontró la entrada del jardín. Cerca de allí dejaron una piedra redonda para reconocer el lugar al volver.",
    "La tortuga compartió el mapa y caminaron juntas bajo las estrellas, felices por haber encontrado compañía. Entre las dos buscaron las pequeñas señales del sendero.",
  ],
  artDescription:
    "Una tortuga amable y una luciérnaga luminosa comparten un mapa en una colina verde al atardecer",
  questions: [
    {
      skill: "localizar",
      prompt: "¿Qué encontró la tortuga junto al jardín?",
      options: ["Un mapa", "Una campana", "Una flor"],
      correctIndex: 0,
      evidenceParagraph: 0,
      evidenceQuote: "Una tortuga curiosa encontró un mapa junto al jardín",
      explanation:
        "El primer párrafo cuenta que la tortuga encontró un mapa junto al jardín.",
      hints: [
        "Busca qué objeto llamó la atención de la tortuga junto al jardín.",
        "Vuelve a la primera oración y localiza lo que encontró allí.",
      ],
    },
    {
      skill: "inferir",
      prompt: "¿Por qué parecía confundida la visitante de la colina?",
      options: [
        "Porque no encontraba el camino de regreso.",
        "Porque quería llegar a la colina.",
        "Porque buscaba la luz de la luna.",
      ],
      correctIndex: 0,
      evidenceParagraph: 2,
      evidenceQuote: "buscaba el camino de regreso a casa y parecía confundida",
      explanation:
        "La visitante buscaba el camino de regreso y no sabía cómo encontrarlo.",
      hints: [
        "Fíjate qué estaba intentando encontrar la visitante en la colina.",
        "Relaciona su búsqueda con la emoción que muestra en ese momento.",
      ],
    },
    {
      skill: "idea_principal",
      prompt: "¿Qué idea deja el final sobre ayudar a alguien?",
      options: [
        "Que una ayuda pequeña puede ser importante.",
        "Que la luna debe guiar a todos.",
        "Que los grillos pueden cruzar cualquier río.",
      ],
      correctIndex: 0,
      evidenceParagraph: 5,
      evidenceQuote:
        "La tortuga compartió el mapa y caminaron juntas bajo las estrellas",
      explanation:
        "El último párrafo muestra cómo compartir una ayuda permitió que ambas siguieran juntas.",
      hints: [
        "Recuerda qué cambió para las dos después de encontrarse.",
        "Compara el problema del comienzo con lo que pudieron hacer al final.",
      ],
    },
  ],
};

test("la idea no se pierde mientras termina de cargar la interfaz", async ({
  page,
}) => {
  let releaseScripts!: () => void;
  const scripts = new Promise<void>((resolve) => {
    releaseScripts = resolve;
  });
  await page.route(/\/_next\/static\/.*\.js(?:\?|$)/, async (route) => {
    await scripts;
    await route.continue();
  });
  await page.route("**/api/crear", (route) =>
    route.fulfill({ json: { story } }),
  );
  await page.route("**/api/crear/portada", (route) =>
    route.fulfill({ status: 503, json: {} }),
  );
  await page.goto("/crear", { waitUntil: "commit" });
  const field = page.getByLabel("Mi idea", { exact: true });
  try {
    await expect(field).toBeDisabled();
  } finally {
    releaseScripts();
  }
  await field.fill("Una tortuga sigue un mapa");
  await expect(field).toHaveValue("Una tortuga sigue un mapa");
  await page.getByLabel(/Un adulto revisó mi idea/).check();
  await page
    .getByRole("button", { name: "Crear mi cuento", exact: true })
    .click();
  await expect(page.getByRole("heading", { name: story.title })).toBeVisible();
});

test("el libro creado anima las hojas y suma XP al leer y practicar sin repetir recompensas", async ({
  page,
}) => {
  test.setTimeout(60_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await observeBookMotion(page);
  await page.route("**/api/crear", (route) =>
    route.fulfill({ json: { story } }),
  );
  await page.route("**/api/crear/portada", (route) =>
    route.fulfill({ status: 503, json: {} }),
  );
  await page.goto("/crear");
  await page
    .getByLabel("Mi idea", { exact: true })
    .fill("Una tortuga sigue un mapa");
  await page.getByLabel(/Un adulto revisó mi idea/).check();
  await page
    .getByRole("button", { name: "Crear mi cuento", exact: true })
    .click();
  const xp = () =>
    page.evaluate(
      () => JSON.parse(localStorage.getItem("lee-contigo-progreso:" + document.querySelector("[data-reading-workspace]")?.getAttribute("data-reading-workspace"))!).xp,
    );
  await expect.poll(xp).toBe(515);
  // A deliberate choice can enable page turns when the OS asks for less motion.
  await page.getByRole("button", { name: "Ajustes", exact: true }).click();
  await expect(page.getByLabel("Animar páginas")).not.toBeChecked();
  await page.getByLabel("Animar páginas").check();
  await page
    .getByRole("button", { name: "Cerrar ajustes", exact: true })
    .click();
  const next = page.getByRole("button", { name: "Página siguiente" });
  const mode = page.viewportSize()!.width <= 600 ? "mobile" : "turn";
  await next.click();
  await expectBookMotion(page, `paper-${mode}-next`);
  await page.getByRole("button", { name: "Anterior", exact: true }).click();
  await expectBookMotion(page, `paper-${mode}-previous`);
  while (await next.isVisible()) await next.click();
  expect(await xp()).toBe(515);
  await expect(page.getByRole("alertdialog")).toHaveCount(0);
  await page.getByRole("button", { name: "Leer y explorar" }).click();
  await expect.poll(xp).toBe(545);
  await expect(page.locator(".creator-quiz .xp-pastilla-lector")).toBeVisible();
  const options = page
    .getByRole("group", { name: "Opciones de respuesta" })
    .getByRole("button");
  await options.nth(1).click();
  expect(await xp()).toBe(545);
  await page.getByRole("button", { name: "Intentar otra vez" }).click();
  await options.nth(0).click();
  await expect.poll(xp).toBe(550);
  await page.getByRole("button", { name: "Siguiente pregunta" }).click();
  for (let index = 1; index < story.questions.length; index++) {
    await options.nth(0).click();
    await page
      .getByRole("button", {
        name: index === 2 ? "Terminar cuento" : "Siguiente pregunta",
      })
      .click();
  }
  await expect(
    page.getByRole("heading", { name: "¡Terminaste de leer!" }),
  ).toBeVisible();
  await expect.poll(xp).toBe(590);
  await page.getByText("Cuéntalo a tu manera", { exact: true }).click();
  await expect(
    page.getByText("Puedes contarlo en voz alta o dibujarlo."),
  ).toBeVisible();
  await page.getByRole("button", { name: "Leer otra vez" }).click();
  while (await next.isVisible()) await next.click();
  await page.getByRole("button", { name: "Leer y explorar" }).click();
  for (let index = 0; index < story.questions.length; index++) {
    await options.nth(0).click();
    await page
      .getByRole("button", {
        name: index === 2 ? "Terminar cuento" : "Siguiente pregunta",
      })
      .click();
  }
  expect(await xp()).toBe(590);
});

test("la política de ilustración se conserva al guardar y reintentar, sin depender de la voz", async ({
  page,
}) => {
  const illustrationPolicy = {
    allowHumanAnimalHybrids: false,
    authorization: `${Date.now() + 86400_000}.${"a".repeat(64)}`,
  };
  const requests: Record<string, unknown>[] = [];
  await page.route("**/api/crear", (route) =>
    route.fulfill({ json: { story, illustrationPolicy } }),
  );
  await page.route("**/api/crear/portada", (route) => {
    requests.push(route.request().postDataJSON());
    return route.fulfill({
      json: {
        layout: "vector",
        source: "composed",
        illustrationPlan: composeStoryPlan(
          story.paragraphs,
          story.artDescription,
        ),
      },
    });
  });
  await page.goto("/crear");
  await page
    .getByLabel("Mi idea", { exact: true })
    .fill("Una tortuga sigue un mapa con su amiga");
  await page.getByLabel(/Un adulto revisó mi idea/).check();
  await page
    .getByRole("button", { name: "Crear mi cuento", exact: true })
    .click();
  await expect(page.getByRole("heading", { name: story.title })).toBeVisible();
  expect(requests).toHaveLength(1);
  expect(requests[0]).toMatchObject({
    scenes: story.paragraphs,
    artDescription: story.artDescription,
    illustrationPolicy,
  });
  expect(requests[0]).not.toHaveProperty("authorizations");
  expect(requests[0]).not.toHaveProperty("idea");
  await expect(page.getByText("Guardado por 7 días.")).toBeVisible();
  await page.reload();
  await page
    .getByRole("button", { name: `Abrir ${story.title}`, exact: true })
    .click();
  await page
    .getByRole("button", { name: "Reintentar ilustraciones", exact: true })
    .click();
  await expect.poll(() => requests.length).toBe(2);
  expect(requests[1]).toHaveProperty("illustrationPolicy", illustrationPolicy);
});

test("un cuento que falla la coherencia conserva la idea para reintentar", async ({
  page,
}) => {
  const idea = "Una tortuga sigue un mapa junto al río";
  const error =
    "El cuento o sus ilustraciones no coincidían bien con tu idea. Tu idea sigue aquí; vuelve a intentarlo.";
  await page.route("**/api/crear", (route) =>
    route.fulfill({
      status: 502,
      json: { code: "STORY_COHERENCE_FAILED", error },
    }),
  );
  await page.goto("/crear");
  await page.getByLabel("Mi idea", { exact: true }).fill(idea);
  await page.getByLabel(/Un adulto revisó mi idea/).check();
  await page
    .getByRole("button", { name: "Crear mi cuento", exact: true })
    .click();
  await expect(page.getByText(error, { exact: true })).toBeVisible();
  await expect(page.getByLabel("Mi idea", { exact: true })).toHaveValue(idea);
  await expect(page.getByRole("heading", { name: story.title })).toHaveCount(0);
});

test("las ideas ilustradas completan el campo sin crear un cuento automáticamente", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 740 });
  let requests = 0;
  page.on("request", (request) => {
    if (request.url().endsWith("/api/crear")) requests++;
  });
  await page.goto("/crear");
  await page.getByText("Necesito una idea", { exact: true }).click();
  const starters = page.getByRole("group", { name: "Ideas para empezar" });
  await expect(starters.getByRole("button")).toHaveCount(3);
  await starters.getByRole("button", { name: "Una nube", exact: true }).click();
  await expect(page.getByLabel("Mi idea", { exact: true })).toHaveValue(
    "Una nube quiere encontrar su camino a casa",
  );
  await expect(
    starters.getByRole("button", { name: "Una nube", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByLabel("Mi idea", { exact: true })).toBeFocused();
  expect(requests).toBe(0);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  const axe = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(axe.violations).toEqual([]);
});

test("las seis ilustraciones generadas cambian con la escena y se conservan al recargar", async ({
  page,
}) => {
  const illustrationPlan = composeStoryPlan(
    story.paragraphs,
    story.artDescription,
  );
  const pageImages = await Promise.all(
    Array.from({ length: 6 }, async (_, i) => {
      const bytes = await sharp({
        create: {
          width: 8,
          height: 8,
          channels: 3,
          background: { r: 30 + i * 30, g: 110, b: 90 },
        },
      })
        .webp()
        .toBuffer();
      return `data:image/webp;base64,${bytes.toString("base64")}`;
    }),
  );
  await page.route("**/api/crear", (route) =>
    route.fulfill({
      json: { story, audioTokens: story.paragraphs.map(() => "test-token") },
    }),
  );
  await page.route("**/api/crear/portada", (route) =>
    route.fulfill({
      json: {
        layout: "vector",
        illustrationPlan,
        pageImages,
        imageSource: "cloudflare",
      },
    }),
  );
  await page.goto("/crear");
  await page
    .getByLabel("Mi idea", { exact: true })
    .fill("Una tortuga comparte un mapa");
  await page.getByLabel(/Un adulto revisó mi idea/).check();
  await page
    .getByRole("button", { name: "Crear mi cuento", exact: true })
    .click();
  const art = page.locator(".paper-spread .generated-story-scene img");
  await expect(art).toHaveAttribute("src", pageImages[0]);
  for (
    let i = 0;
    i < 8 && (await art.getAttribute("src")) === pageImages[0];
    i++
  ) {
    await page.getByRole("button", { name: "Página siguiente" }).click();
  }
  await expect(art).toHaveAttribute("src", pageImages[1]);
  await expect(page.getByText("Guardado por 7 días.")).toBeVisible();
  await page.reload();
  await page
    .getByRole("button", { name: `Abrir ${story.title}`, exact: true })
    .click();
  // Reopening preserves both the scene and the reading place.
  await expect(art).toHaveAttribute("src", pageImages[1]);
  await page.getByRole("button", { name: "Ajustes", exact: true }).click();
  await page
    .getByRole("button", { name: "Leer desde el inicio", exact: true })
    .click();
  await expect(art).toHaveAttribute("src", pageImages[0]);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test("un libro creado dibuja personajes por página, conserva las escenas y permite ayuda del párrafo", async ({
  page,
}) => {
  const audioTokens = story.paragraphs.map((_, i) => `test-authorization-${i}`);
  const illustrationPlan = composeStoryPlan(
    story.paragraphs,
    story.artDescription,
  );
  await page.route("**/api/crear", (route) =>
    route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({ story, audioTokens }),
    }),
  );
  await page.route("**/api/crear/portada", (route) =>
    route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        layout: "vector",
        source: "ai-composed",
        illustrationPlan,
      }),
    }),
  );
  const helpRequests: unknown[] = [];
  await page.route("**/api/lectura/ayuda", (route) => {
    helpRequests.push(route.request().postDataJSON());
    return route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        source: "ai",
        explanation:
          "El mapa es un dibujo que representa el recorrido de la tortuga.",
        example:
          "Por ejemplo, puedes dibujar el camino de una puerta a una ventana.",
        reflection: "¿Qué detalle del dibujo ayudó a encontrar el camino?",
      }),
    });
  });
  await page.goto("/crear");
  await page
    .getByLabel("Mi idea", { exact: true })
    .fill("Una tortuga sigue un mapa con su amiga");
  await page.getByLabel(/Un adulto revisó mi idea/).check();
  await page
    .getByRole("button", { name: "Crear mi cuento", exact: true })
    .click();
  const art = page.locator(".paper-spread .composed-story-scene");
  await expect(art).toHaveCount(1);
  const first = await art.screenshot({ animations: "disabled" });
  await page.getByRole("button", { name: "Página siguiente" }).click();
  await expect(art).toHaveAttribute("data-scene-page", "1");
  const second = await art.screenshot({ animations: "disabled" });
  expect(first.equals(second)).toBe(false);
  await page.getByRole("button", { name: "No entendí" }).click();
  const dialog = page.getByRole("dialog", { name: "Lo pensamos juntos" });
  await expect(dialog.getByText(/El mapa es un dibujo/)).toBeVisible();
  expect(helpRequests[0]).toMatchObject({
    source: "generated",
    mode: "paragraph",
    authorization: expect.any(String),
  });
  await dialog.getByRole("button", { name: "Seguir leyendo" }).click();
  const axe = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(axe.violations).toEqual([]);
  await expect(page.getByText("Guardado por 7 días.")).toBeVisible();
  await page.reload();
  await page
    .getByRole("button", { name: `Abrir ${story.title}`, exact: true })
    .click();
  await expect(page.locator(".paper-spread .composed-story-scene")).toHaveCount(
    1,
  );
});

test("el cuento creado conecta la respuesta con una cita del texto sin reenviar respuestas", async ({
  page,
}) => {
  test.setTimeout(60_000);
  const audioTokens = story.paragraphs.map((_, i) => `test-authorization-${i}`);
  await page.route("**/api/crear", async (route) => {
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({ story, audioTokens }),
    });
  });
  const illustrationRequests: unknown[] = [];
  await page.route("**/api/narrar", (route) =>
    route.fulfill({ status: 503, contentType: "application/json", body: "{}" }),
  );
  await page.route("**/api/crear/portada", async (route) => {
    illustrationRequests.push(route.request().postDataJSON());
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        cover: "/images/lectura-paisajes.png",
        layout: "atlas",
        source: "collection",
      }),
    });
  });

  const tutorRequests: string[] = [];
  page.on("request", (request) => {
    if (request.url().endsWith("/api/tutor")) tutorRequests.push(request.url());
  });

  await page.goto("/crear");
  await page
    .getByLabel("Mi idea", { exact: true })
    .fill("Una tortuga busca un faro");
  await page.getByLabel(/Un adulto revisó mi idea/).check();
  await page.getByRole("button", { name: "Crear mi cuento" }).click();
  await expect(page.getByRole("heading", { name: story.title })).toBeVisible();
  await page.getByRole("button", { name: "Ajustes", exact: true }).click();
  await expect(page.getByLabel("Animar páginas")).toBeChecked();
  await page
    .getByRole("button", { name: "Cerrar ajustes", exact: true })
    .click();
  expect(illustrationRequests).toHaveLength(1);
  await expect(page.getByText("¿Quieres ilustrar la portada?")).toHaveCount(0);
  const audioRequest = page.waitForRequest((r) =>
    r.url().endsWith("/api/narrar"),
  );
  await page.getByRole("button", { name: "Ajustes", exact: true }).click();
  await page.getByLabel("¿Quién te lee?").selectOption("daniel");
  await page
    .getByRole("button", { name: "Cerrar ajustes", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Escuchar página", exact: true })
    .click();
  expect((await audioRequest).postDataJSON()).toMatchObject({
    source: "generated",
    paragraphText: story.paragraphs[0],
    authorization: audioTokens[0],
    start: 0,
    voice: "daniel",
  });

  const nextPage = page.getByRole("button", { name: "Página siguiente" });
  const startQuestions = page.getByRole("button", { name: /Leer y explorar/ });
  for (
    let turns = 0;
    turns < 16 && !(await startQuestions.isVisible());
    turns++
  ) {
    await nextPage.scrollIntoViewIfNeeded();
    await nextPage.click();
  }
  await expect(startQuestions).toBeVisible();
  await startQuestions.click();

  await page.getByRole("button", { name: /Un mapa/ }).click();
  await expect(
    page.getByText("Una tortuga curiosa encontró un mapa junto al jardín", {
      exact: true,
    }),
  ).toBeVisible();
  await page.getByText("Leer el párrafo 1 completo", { exact: true }).click();
  await expect(
    page.getByText(story.paragraphs[0], { exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBeTruthy();
  const accessibility = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(accessibility.violations).toEqual([]);
  expect(tutorRequests).toEqual([]);
  await page.reload({ waitUntil: "domcontentloaded" });
  const shelf = page.getByRole("region", { name: "Mis libros" });
  await expect(
    shelf.getByRole("button", { name: `Abrir ${story.title}` }),
  ).toBeVisible();
  const accessibilityShelf = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(accessibilityShelf.violations).toEqual([]);
  await shelf.getByRole("button", { name: `Abrir ${story.title}` }).click();
  await expect(page.getByRole("heading", { name: story.title })).toBeVisible();
  await expect(page.getByText("Guardado por 7 días.")).toBeVisible();
  expect(illustrationRequests).toHaveLength(1);
  await expect(page.locator(".paper-art img").first()).toHaveAttribute(
    "src",
    "/images/lectura-paisajes.png",
  );
  await page.getByRole("button", { name: "Mis libros", exact: true }).click();
  await page
    .getByRole("button", { name: `Borrar ${story.title}`, exact: true })
    .click();
  const deletion = page.getByRole("dialog", { name: "¿Borrar este libro?" });
  await expect(deletion).toBeVisible();
  await expect(
    deletion.getByRole("button", { name: "No, conservar" }),
  ).toBeFocused();
  const accessibilityDelete = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(accessibilityDelete.violations).toEqual([]);
  await page.keyboard.press("Escape");
  await expect(
    shelf.getByRole("button", { name: `Abrir ${story.title}` }),
  ).toBeVisible();
  await expect(
    shelf.getByRole("button", { name: `Borrar ${story.title}`, exact: true }),
  ).toBeFocused();
  await shelf
    .getByRole("button", { name: `Borrar ${story.title}`, exact: true })
    .click();
  await deletion
    .getByRole("button", { name: "Sí, borrar el libro", exact: true })
    .click();
  await expect(page.getByText("Aquí vivirán tus historias")).toBeVisible();
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "Mis libros", exact: true }).click();
  await expect(page.getByText("Aquí vivirán tus historias")).toBeVisible();
});

test("Mis libros conserva más de seis cuentos al crear y recargar", async ({
  page,
}) => {
  let created = 0;
  await page.route("**/api/crear", (route) => {
    created++;
    return route.fulfill({
      json: { story: { ...story, title: `Aventura de la tortuga ${created}` } },
    });
  });
  await page.route("**/api/crear/portada", (route) =>
    route.fulfill({ status: 503, json: {} }),
  );
  await page.goto("/crear");
  for (let index = 1; index <= 7; index++) {
    await page
      .getByLabel("Mi idea", { exact: true })
      .fill("Una tortuga sigue un mapa");
    await page.getByLabel(/Un adulto revisó mi idea/).check();
    await page
      .getByRole("button", { name: "Crear mi cuento", exact: true })
      .click();
    await expect(
      page.getByRole("heading", { name: `Aventura de la tortuga ${index}` }),
    ).toBeVisible();
    await expect(page.getByText("Guardado por 7 días.")).toBeVisible();
    if (index < 7)
      await page
        .getByRole("button", { name: "Crear otro cuento", exact: true })
        .click();
  }
  await page.reload();
  const shelf = page.getByRole("region", { name: "Mis libros" });
  await expect(
    shelf.getByRole("button", { name: /^Abrir Aventura de la tortuga/ }),
  ).toHaveCount(7);
  await shelf
    .getByRole("button", {
      name: "Abrir Aventura de la tortuga 1",
      exact: true,
    })
    .click();
  await expect(
    page.getByRole("heading", { name: "Aventura de la tortuga 1" }),
  ).toBeVisible();
});

test("un libro creado retoma su página y borrar todos pide confirmación", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 740 });
  let generations = 0;
  await page.route("**/api/crear", (route) => {
    generations++;
    return route.fulfill({ json: { story } });
  });
  await page.route("**/api/crear/portada", (route) =>
    route.fulfill({ status: 503, json: {} }),
  );
  await page.goto("/leer/puente-de-ardillas?nivel=paso");
  await page.getByRole("button", { name: "Página siguiente" }).click();
  await page.goto("/crear");
  await page
    .getByLabel("Mi idea", { exact: true })
    .fill("Una tortuga sigue un mapa");
  await page.getByLabel(/Un adulto revisó mi idea/).check();
  await page
    .getByRole("button", { name: "Crear mi cuento", exact: true })
    .click();
  await expect(page.getByText("Guardado por 7 días.")).toBeVisible();
  await page.getByRole("button", { name: "Página siguiente" }).click();
  await expect(page.getByText("Página 2 de 6", { exact: true })).toBeVisible();
  await page.reload();
  await page
    .getByRole("button", { name: `Abrir ${story.title}`, exact: true })
    .click();
  await expect(page.getByText("Página 2 de 6", { exact: true })).toBeVisible();
  await expect(page.locator(".book-page-text")).toHaveText(story.paragraphs[1]);
  expect(generations).toBe(1);
  await page.getByRole("button", { name: "Ajustes", exact: true }).click();
  await page
    .getByRole("button", { name: "Leer desde el inicio", exact: true })
    .click();
  await expect(page.getByText("Página 1 de 6", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Página siguiente" }).click();
  await page.getByRole("button", { name: "Mis libros", exact: true }).click();
  const clear = page.getByRole("button", { name: "Borrar todos", exact: true });
  await clear.click();
  const deletion = page.getByRole("dialog", { name: "¿Borrar tus libros?" });
  await expect(
    deletion.getByRole("button", { name: "No, conservar" }),
  ).toBeFocused();
  expect(
    await deletion.evaluate(
      (element) => element.scrollWidth <= element.clientWidth,
    ),
  ).toBe(true);
  await deletion.getByRole("button", { name: "No, conservar" }).click();
  await expect(clear).toBeFocused();
  await expect(
    page.getByRole("button", { name: `Abrir ${story.title}`, exact: true }),
  ).toBeVisible();
  await clear.click();
  await deletion
    .getByRole("button", { name: "Sí, borrar los libros", exact: true })
    .click();
  await expect(page.getByText("Aquí vivirán tus historias")).toBeVisible();
  const marks = await page.evaluate(
    (key) => JSON.parse(localStorage.getItem(key)!).places,
    readingPlaceKey + ":" + process.env.LEECONTIGO_E2E_SCOPE,
  );
  expect(marks).toHaveLength(1);
  expect(marks[0].source).toBe("catalogue");
  await page.reload();
  await page.getByRole("button", { name: "Mis libros", exact: true }).click();
  await expect(page.getByText("Aquí vivirán tus historias")).toBeVisible();
});

test("un cuento creado mantiene sus seis páginas legibles a 320 px con letra grande", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.route("**/api/crear", (route) =>
    route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({ story }),
    }),
  );
  await page.route("**/api/crear/portada", (route) =>
    route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        layout: "vector",
        source: "ai-composed",
        illustrationPlan: composeStoryPlan(
          story.paragraphs,
          story.artDescription,
        ),
      }),
    }),
  );
  await page.goto("/crear");
  await page
    .getByLabel("Mi idea", { exact: true })
    .fill("Una tortuga sigue un mapa con su amiga");
  await page.getByLabel(/Un adulto revisó mi idea/).check();
  await page
    .getByRole("button", { name: "Crear mi cuento", exact: true })
    .click();
  await expect(page.locator(".book-page-text")).toHaveText(story.paragraphs[0]);
  await page.getByRole("button", { name: "Aumentar tamaño de letra" }).click();
  for (const [index, paragraph] of story.paragraphs.entries()) {
    if (index)
      await page.getByRole("button", { name: "Página siguiente" }).click();
    await expect(page.locator(".book-turn-layer")).toHaveCount(0);
    await expect(page.locator(".book-page-text")).toHaveText(paragraph);
    await expect(page.locator(".book-page-text")).toHaveCSS(
      "font-size",
      "26px",
    );
    await expectMobileReaderLayout(page);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
});

test("un cuento sin guardar conserva la página hasta que el lector decide salir", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "indexedDB", {
      get: () => {
        throw new Error("StorageBlocked");
      },
    });
  });
  await page.route("**/api/crear", (route) =>
    route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({ story }),
    }),
  );
  await page.route("**/api/crear/portada", (route) =>
    route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        cover: "/images/lectura-paisajes.png",
        layout: "atlas",
        source: "collection",
      }),
    }),
  );
  await page.goto("/crear");
  await page
    .getByLabel("Mi idea", { exact: true })
    .fill("Una tortuga visita la colina");
  await page.getByLabel(/Un adulto revisó mi idea/).check();
  await page
    .getByRole("button", { name: "Crear mi cuento", exact: true })
    .click();
  await expect(page.getByRole("heading", { name: story.title })).toBeVisible();
  await expect(
    page.getByText(
      "No pudimos guardarlo aquí. Puedes seguir leyendo mientras esta página esté abierta.",
    ),
  ).toBeVisible();
  await page.getByRole("button", { name: "Página siguiente" }).click();
  await expect(page.getByText(/Página 2 de/)).toBeVisible();

  const shelfButton = page.getByRole("button", {
    name: "Mis libros",
    exact: true,
  });
  const confirmation = page.getByRole("dialog", {
    name: "¿Salir de este cuento?",
  });
  await shelfButton.click();
  const keepReading = confirmation.getByRole("button", {
    name: "Seguir leyendo",
  });
  await expect(keepReading).toBeFocused();
  await keepReading.click();
  await expect(shelfButton).toBeFocused();
  await expect(page.getByText(/Página 2 de/)).toBeVisible();

  await page.getByRole("button", { name: "Crear otro cuento" }).click();
  await expect(confirmation).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(confirmation).toBeHidden();
  await expect(page.getByText(/Página 2 de/)).toBeVisible();

  await page.getByRole("link", { name: "Volver a las historias" }).click();
  await expect(confirmation).toBeVisible();
  await keepReading.click();
  await expect(page).toHaveURL(/\/crear$/);
  await expect(page.getByText(/Página 2 de/)).toBeVisible();

  await shelfButton.click();
  await confirmation.getByRole("button", { name: "Salir del cuento" }).click();
  await expect(page.getByRole("region", { name: "Mis libros" })).toBeVisible();
  await expect(page.getByRole("heading", { name: story.title })).toHaveCount(0);
});
