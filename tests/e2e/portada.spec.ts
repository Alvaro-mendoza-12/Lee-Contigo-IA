import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.use({ storageState: { cookies: [], origins: [] } });

test("la portada pública ofrece inicio de sesión, planes y carrusel controlable", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "¿Qué leer después?" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Imprimir presentación" }),
  ).toHaveCount(0);
  const carousel = page.getByRole("figure", { name: "Historias ilustradas" });
  await expect(
    carousel.getByRole("img", { name: /semilla brota/ }),
  ).toBeVisible();
  await expect(
    carousel.getByRole("button", { name: "Reproducir carrusel" }),
  ).toBeVisible();
  await carousel.getByRole("button", { name: "Imagen siguiente" }).click();
  await expect(carousel.getByRole("img", { name: /luciérnaga/ })).toBeVisible();
  await carousel.getByRole("button", { name: "Imagen anterior" }).click();
  await expect(
    carousel.getByRole("img", { name: /semilla brota/ }),
  ).toBeVisible();
  expect(
    (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze())
      .violations,
  ).toEqual([]);
  await page.getByRole("link", { name: "Comenzar", exact: true }).click();
  await expect(page).toHaveURL(/\/cuenta/);
  await expect(
    page.getByRole("button", { name: "Iniciar sesión" }),
  ).toBeVisible();
  await page.goto("/planes");
  await expect(
    page.getByRole("heading", { name: "Planes de lectura" }),
  ).toBeVisible();
});

test("el carrusel avanza cada dos segundos y respeta la pausa", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.clock.install();
  await page.goto("/");
  const carousel = page.getByRole("figure", { name: "Historias ilustradas" });
  const pause = carousel.getByRole("button", { name: "Pausar carrusel" });
  await expect(pause).toBeVisible();
  await page.clock.runFor(2400);
  await expect(carousel.getByRole("img", { name: /luciérnaga/ })).toBeVisible();
  await pause.click();
  await page.mouse.move(0, 0);
  await page.clock.runFor(4000);
  await expect(carousel.getByRole("img", { name: /luciérnaga/ })).toBeVisible();
});
