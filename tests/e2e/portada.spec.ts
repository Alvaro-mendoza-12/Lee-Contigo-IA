import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.use({ storageState: { cookies: [], origins: [] } });

test("la portada muestra la ilustración entera y conserva el acceso con movimiento reducido", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const heading = page.getByRole("heading", { name: "¿Qué leer después?" });
  await expect(heading).toBeVisible();
  const hero = page.locator("article > header").filter({ has: heading });
  const carousel = page.getByRole("figure", { name: "Historias ilustradas" });
  const first = carousel.getByRole("img", { name: /semilla brota/ });
  await expect(first).toBeVisible();
  await expect(first).toHaveCSS("object-fit", "contain");
  await expect(carousel.locator("img")).toHaveCount(1);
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

test("el carrusel mantiene el ciclo real de dos segundos con el puntero encima", async ({
  page,
  isMobile,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  const carousel = page.getByRole("figure", { name: "Historias ilustradas" });
  if (!isMobile) await carousel.hover();
  const caption = carousel.locator("figcaption");
  await expect(caption).toHaveText("La semilla viajera");
  const changes = await caption.evaluate(
    (element) =>
      new Promise<{ title: string; time: number }[]>((resolve) => {
        const changes: { title: string; time: number }[] = [];
        let title = element.textContent?.trim();
        const observer = new MutationObserver(() => {
          const nextTitle = element.textContent?.trim();
          if (!nextTitle || nextTitle === title) return;
          title = nextTitle;
          changes.push({ title, time: performance.now() });
          if (changes.length === 5) finish();
        });
        const timeout = window.setTimeout(finish, 13_000);
        function finish() {
          window.clearTimeout(timeout);
          observer.disconnect();
          resolve(changes);
        }
        observer.observe(element, {
          childList: true,
          characterData: true,
          subtree: true,
        });
      }),
  );
  expect(changes.map(({ title }) => title)).toEqual([
    "Una luz en el bosque",
    "Una historia compartida",
    "La cometa que aprendió a volar",
    "El camino al faro",
    "La semilla viajera",
  ]);
  for (let index = 1; index < changes.length; index++) {
    const duration = changes[index].time - changes[index - 1].time;
    expect(duration).toBeGreaterThan(1500);
    expect(duration).toBeLessThan(2700);
  }
});

test("la pausa por teclado y toque persiste y el carrusel se detiene al ocultar la pestaña", async ({
  page,
  isMobile,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/presentacion");
  const carousel = page.getByRole("figure", { name: "Historias ilustradas" });
  const caption = carousel.locator("figcaption");
  const pause = carousel.getByRole("button", { name: "Pausar ilustraciones" });
  await expect(pause).toHaveCount(1);
  await expect(pause.locator("span")).toHaveCSS("opacity", "0");
  await expect(
    carousel.getByRole("button", { name: /anterior|siguiente/i }),
  ).toHaveCount(0);
  await pause.focus();
  await page.keyboard.press("Space");
  const resume = carousel.getByRole("button", {
    name: "Reanudar ilustraciones",
  });
  await expect(resume).toBeFocused();
  await expect(resume.locator("span")).toHaveCSS("opacity", "1");
  await page.keyboard.press("Tab");
  const pausedTitle = await caption.innerText();
  await page.waitForTimeout(2300);
  await expect(caption).toHaveText(pausedTitle);
  if (isMobile) await resume.tap();
  else await resume.click();
  await expect(caption).not.toHaveText(pausedTitle, { timeout: 3500 });

  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", {
      configurable: true,
      value: true,
    });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  const hiddenTitle = await caption.innerText();
  await page.waitForTimeout(2300);
  await expect(caption).toHaveText(hiddenTitle);
  await page.evaluate(() => {
    Reflect.deleteProperty(document, "hidden");
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect(caption).not.toHaveText(hiddenTitle, { timeout: 3500 });
});
