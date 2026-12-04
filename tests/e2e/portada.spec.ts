import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.use({ storageState: { cookies: [], origins: [] } });

test("la portada compacta conserva el acceso y deja una ilustración fija con movimiento reducido", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "¿Qué leer después?" }),
  ).toBeVisible();
  const carousel = page.getByRole("figure", { name: "Historias ilustradas" });
  const first = carousel.getByRole("img", { name: /semilla brota/ });
  await expect(first).toBeVisible();
  await expect(carousel.locator("img")).toHaveCount(1);
  await expect(carousel.getByRole("button")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Imprimir presentación" }),
  ).toHaveCount(0);
  const start = page.getByRole("link", { name: "Comenzar", exact: true });
  await expect(start).toBeInViewport();
  await expect(carousel).toBeInViewport({ ratio: 1 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.clock.install();
  await page.clock.runFor(6100);
  await expect(first).toBeVisible();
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

test("las cinco ilustraciones cambian cada dos segundos y la pausa por teclado y toque persiste", async ({
  page,
  isMobile,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.clock.install({ time: new Date("2026-01-10T12:00:00Z") });
  await page.clock.pauseAt(new Date("2026-01-10T12:00:03Z"));
  await page.goto("/presentacion");
  const carousel = page.getByRole("figure", { name: "Historias ilustradas" });
  const pause = carousel.getByRole("button", { name: "Pausar ilustraciones" });
  await expect(pause).toHaveCount(1);
  await expect(pause.locator("span")).toHaveCSS("opacity", "0");
  await expect(
    carousel.getByRole("button", { name: /anterior|siguiente/i }),
  ).toHaveCount(0);
  await expect(carousel.getByRole("img")).toHaveAccessibleName(/semilla/);

  const slides = [
    ["bosque", /luciérnaga/],
    ["lectores", /Dos niños/],
    ["cometa", /cometa azul/],
    ["faro", /tortuga/],
    ["semilla", /semilla/],
  ] as const;
  for (const [file, description] of slides) {
    await carousel
      .locator(`img[src*="${file}."]`)
      .evaluate((image: HTMLImageElement) => image.decode());
    await page.clock.runFor(2000);
    await expect(carousel.getByRole("img")).toHaveAccessibleName(description);
  }
  await pause.focus();
  await page.keyboard.press("Space");
  const resume = carousel.getByRole("button", {
    name: "Reanudar ilustraciones",
  });
  await expect(resume).toBeFocused();
  await expect(resume.locator("span")).toHaveCSS("opacity", "1");
  await page.keyboard.press("Tab");
  await page.clock.runFor(6000);
  await expect(carousel.getByRole("img")).toHaveAccessibleName(/semilla/);
  if (isMobile) await resume.tap();
  else await resume.click();
  await page.mouse.move(0, 0);
  await page.clock.runFor(2000);
  await expect(carousel.getByRole("img")).toHaveAccessibleName(/luciérnaga/);

  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", {
      configurable: true,
      value: true,
    });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await page.clock.runFor(6000);
  await expect(carousel.getByRole("img")).toHaveAccessibleName(/luciérnaga/);
  await page.evaluate(() => {
    Reflect.deleteProperty(document, "hidden");
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await page.clock.runFor(2000);
  await expect(carousel.getByRole("img")).toHaveAccessibleName(/Dos niños/);
});
