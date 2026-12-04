import { expect, test } from "@playwright/test";
import { CLAVE } from "../../lib/progreso";
import { readingPlaceKey } from "../../lib/reading-place";

test("la guía retoma la página real, conversa sobre ella y reconoce el cuento terminado", async ({
  page,
}) => {
  const posts: string[] = [];
  page.on("request", (request) => {
    if (
      request.method() === "POST" &&
      new URL(request.url()).pathname.startsWith("/api/")
    )
      posts.push(request.url());
  });
  const activity = page.getByRole("region", {
    name: "Una actividad para esta lectura",
  });
  await page.goto("/leer/puente-de-ardillas?nivel=paso");
  const next = page.getByRole("button", { name: "Página siguiente" });
  await next.click();
  await expect(page.getByText("Página 2 de 4", { exact: true })).toBeVisible();
  await next.click();
  await expect(page.getByText("Página 3 de 4", { exact: true })).toBeVisible();
  const before = await page.evaluate(() => JSON.stringify(localStorage));
  await page.goto("/acompanar");
  await expect(activity).toContainText(
    "El puente de las ardillas tiene un marcador",
  );
  expect(await page.evaluate(() => JSON.stringify(localStorage))).toBe(before);
  await activity
    .getByRole("link", { name: "Retomar el cuento juntos" })
    .click();
  await expect(page.getByText("Página 3 de 4", { exact: true })).toBeVisible();
  await expect(page.locator(".reading-companion-inline")).toContainText(
    "¿Qué usaron para sostener la rama?",
  );
  await next.click();
  await page.getByRole("link", { name: "Vamos a pensar" }).click();
  await expect(page).toHaveURL(/\/practicar\/puente-de-ardillas/);
  await page.goto("/acompanar");
  await expect(activity).toContainText(
    "El puente de las ardillas figura como terminado",
  );
  await expect(activity.getByRole("link")).toHaveAttribute(
    "href",
    "/leer/puente-de-ardillas?nivel=paso&juntos=1&objetivo=explicar",
  );
  expect(posts).toEqual([]);
});

test("la primera visita ofrece cuentos accesibles aunque haya marcas inválidas o de otros libros", async ({
  page,
}) => {
  await page.goto("/acompanar");
  await page.evaluate(
    ({ xpKey, placeKey }) => {
      const scope = document.querySelector<HTMLElement>(
        "[data-reading-workspace]",
      )?.dataset.readingWorkspace;
      if (!scope)
        throw new Error("El planificador de prueba necesita una sesión.");
      localStorage.removeItem(xpKey + ":" + scope);
      const base = {
        level: "paso",
        paragraph: 2,
        word: 0,
        updatedAt: Date.now(),
      };
      localStorage.setItem(
        placeKey + ":" + scope,
        JSON.stringify({
          version: 1,
          places: [
            { ...base, source: "catalogue", id: "tambor-lluvia" },
            { ...base, source: "created", id: "puente-de-ardillas" },
            {
              ...base,
              source: "catalogue",
              id: "luz-del-bosque",
              paragraph: 99,
            },
            { ...base, source: "catalogue", id: "nube-perdida", level: "reto" },
          ],
        }),
      );
    },
    { xpKey: CLAVE, placeKey: readingPlaceKey },
  );
  await page.reload();
  await expect(
    page.getByRole("radio", { name: "Un nuevo reto" }),
  ).toBeDisabled();
  await expect(
    page
      .getByLabel("¿Qué historia van a leer?")
      .locator('option[value="tambor-lluvia"]'),
  ).toHaveCount(0);
  await expect(
    page.getByRole("region", { name: "Una actividad para esta lectura" }),
  ).toHaveCount(0);
  await page.getByRole("link", { name: "Empezar lectura acompañada" }).click();
  await expect(page.locator(".reading-companion-inline")).toBeVisible();
});
