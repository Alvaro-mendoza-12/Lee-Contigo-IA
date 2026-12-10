import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

test.use({ storageState: { cookies: [], origins: [] } });

test("la portada muestra la ilustración entera y conserva el acceso", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const heading = page.getByRole("heading", { name: "¿Qué leer después?" });
  await expect(heading).toBeVisible();
  const brand = page.getByRole("link", { name: "LeeContigo IA, inicio" });
  await expect(brand.getByText("LeeContigo IA")).toBeVisible();
  const hero = page.locator("article > header").filter({ has: heading });
  const carousel = page.getByRole("figure", { name: "Historias ilustradas" });
  const first = carousel.getByRole("img", { name: /semilla brota/ });
  await expect(first).toBeVisible();
  await expect(first).toHaveCSS("object-fit", "contain");
  await expect(first).toHaveCSS("transition-duration", "0s");
  await expect(carousel.locator("img")).toHaveCount(5);
  await expect(carousel.getByRole("button")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Imprimir presentación" }),
  ).toHaveCount(0);
  const start = page.getByRole("link", { name: "Comenzar", exact: true });
  await expect(start).toBeInViewport();
  await expect(hero).toBeInViewport({ ratio: 1 });
  expect((await hero.boundingBox())?.width ?? 0).toBeGreaterThan(
    page.viewportSize()!.width * 0.88,
  );
  const guides = await hero.evaluate((element) => {
    const heroBounds = element.getBoundingClientRect();
    const menu = document.querySelector(".site-header .header-inner")!;
    const demo = document.querySelector("#demostracion")!;
    return {
      left: heroBounds.left,
      rightGutter: document.documentElement.clientWidth - heroBounds.right,
      menuLeft: menu.getBoundingClientRect().left,
      demoLeft: demo.getBoundingClientRect().left,
    };
  });
  expect(Math.abs(guides.left - guides.rightGutter)).toBeLessThanOrEqual(2);
  expect(Math.abs(guides.left - guides.menuLeft)).toBeLessThanOrEqual(2);
  expect(Math.abs(guides.left - guides.demoLeft)).toBeLessThanOrEqual(2);
  await expect(
    page.getByRole("link", { name: "Crear una cuenta familiar" }),
  ).toHaveAttribute("href", "/cuenta?accion=alta&tipo=familia");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  expect(
    (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze())
      .violations,
  ).toEqual([]);
  await start.click();
  await expect(page).toHaveURL(/\/cuenta/);
  await expect(
    page.getByRole("button", { name: "Iniciar sesión" }),
  ).toBeVisible();
  await page.goto("/planes");
  await expect(
    page.getByRole("heading", { name: "Planes de lectura" }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Empezar en Personal gratis" }),
  ).toHaveAttribute("href", "/cuenta?accion=alta&tipo=personal");
});

test("desde la portada se llega al plan escolar, al alta familiar y al aula de ejemplo", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Ver opciones para colegios" }).click();
  await expect(page).toHaveURL(/\/colegios$/);

  await page.goBack();
  await page.getByRole("link", { name: "Crear una cuenta familiar" }).click();
  await expect(page).toHaveURL(/\/cuenta\?accion=alta&tipo=familia$/);
  await expect(page.getByRole("radio", { name: "Familia" })).toBeChecked();

  await page.goBack();
  const sample = page.getByRole("region", { name: "Un aula de ejemplo" });
  const moments = page.getByRole("navigation", {
    name: "Momentos de la demostración",
  });
  await expect(moments).toHaveCount(0);
  await sample.getByRole("link", { name: "Ver la demostración" }).click();
  await expect(page).toHaveURL(/\/presentacion#demostracion$/);
  await expect(moments.getByRole("link").first()).toHaveAttribute(
    "aria-current",
    "step",
  );

  await page.goto("/?paso=10");
  await expect(page).toHaveURL(/\/presentacion\?paso=10#demostracion$/);
  await expect(moments.getByRole("link").nth(9)).toHaveAttribute(
    "aria-current",
    "step",
  );
});

async function loadCarouselWithClock(
  page: Page,
  path: string,
  reducedMotion: "reduce" | "no-preference" = "no-preference",
) {
  const startTime = new Date("2025-01-01T00:00:00Z");
  await page.emulateMedia({ reducedMotion });
  await page.addInitScript(() => {
    Object.defineProperty(document, "hidden", {
      configurable: true,
      value: true,
    });
  });
  await page.clock.install({ time: startTime });
  await page.goto(path);

  const carousel = page.getByRole("figure", { name: "Historias ilustradas" });
  const images = carousel.locator("img");
  await expect(images).toHaveCount(5);
  await expect
    .poll(() =>
      images.evaluateAll((items: HTMLImageElement[]) =>
        items.every((image) => image.complete && image.naturalWidth > 0),
      ),
    )
    .toBe(true);
  await page.clock.pauseAt(new Date(startTime.getTime() + 60_000));
  await page.evaluate(() => {
    Reflect.deleteProperty(document, "hidden");
    document.dispatchEvent(new Event("visibilitychange"));
  });
  return carousel;
}

for (const reducedMotion of ["no-preference", "reduce"] as const) {
  test(`el carrusel alterna cinco portadas cada dos segundos con movimiento ${reducedMotion}`, async ({
    page,
    isMobile,
  }) => {
    const carousel = await loadCarouselWithClock(page, "/", reducedMotion);
    const caption = carousel.locator("figcaption");
    await expect(carousel.getByRole("button")).toHaveCount(0);
    if (!isMobile) await carousel.hover();
    await carousel.click();
    await expect(caption).toHaveText("La semilla viajera");

    const sequence = [
      ["Una luz en el bosque", /luciérnaga/],
      ["Una historia compartida", /Dos niños leen/],
      ["La cometa que aprendió a volar", /cometa azul/],
      ["El camino al faro", /contemplan el faro/],
      ["La semilla viajera", /semilla brota/],
    ] as const;

    let previousTitle = "La semilla viajera";
    for (const [title, description] of sequence) {
      await page.clock.runFor(1999);
      await expect(caption).toHaveText(previousTitle);
      await page.clock.runFor(1);
      await expect(caption).toHaveText(title);
      await expect(carousel.getByRole("img")).toHaveCount(1);
      await expect(carousel.getByRole("img", { name: description })).toHaveCSS(
        "transition-duration",
        reducedMotion === "reduce" ? "0s" : "0.3s",
      );
      previousTitle = title;
    }
  });
}

test("se puede pausar fuera del carrusel y la pestaña oculta detiene la rotación", async ({
  page,
  isMobile,
}) => {
  const carousel = await loadCarouselWithClock(page, "/presentacion", "reduce");
  const caption = carousel.locator("figcaption");
  const pause = page.getByRole("button", { name: "Pausar ilustraciones" });
  await expect(pause).toBeVisible();
  const touchTarget = await pause.boundingBox();
  expect(touchTarget?.height ?? 0).toBeGreaterThanOrEqual(44);
  expect(touchTarget?.width ?? 0).toBeGreaterThanOrEqual(44);
  await expect(pause).toHaveAttribute("aria-controls", "ilustraciones-portada");
  await expect(carousel.getByRole("button")).toHaveCount(0);
  if (isMobile) await pause.tap();
  else await pause.press("Space");

  const resume = page.getByRole("button", { name: "Reanudar ilustraciones" });
  await expect(resume).toBeVisible();
  await page.clock.runFor(4300);
  await expect(caption).toHaveText("La semilla viajera");
  if (isMobile) await resume.tap();
  else await resume.press("Space");
  await expect(pause).toBeVisible();
  await page.clock.runFor(2000);
  await expect(caption).toHaveText("Una luz en el bosque");

  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", {
      configurable: true,
      value: true,
    });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await page.clock.runFor(4300);
  await expect(caption).toHaveText("Una luz en el bosque");
  await page.evaluate(() => {
    Reflect.deleteProperty(document, "hidden");
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await page.clock.runFor(2000);
  await expect(caption).toHaveText("Una historia compartida");
});
