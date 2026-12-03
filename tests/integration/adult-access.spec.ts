import { expect, test } from "@playwright/test";

test("el acompañante entra con segundo factor, puede pedir un cuento y sale en el mismo navegador", async ({
  page,
  context,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem("tutorial-visto", "true"),
  );
  await page.goto("/cuenta");
  const requestStory = () =>
    page.request.post("/api/crear", {
      data: {
        idea: "Una ardilla ayuda a encontrar una semilla en el bosque",
        level: "paso",
        adultReviewed: true,
      },
    });
  expect((await requestStory()).status()).toBe(401);

  async function submit(code?: string) {
    await page
      .getByLabel("Correo de tu cuenta Novvin")
      .fill("prueba@example.test");
    await page
      .getByLabel("Contraseña", { exact: true })
      .fill("solo-para-pruebas");
    if (code) await page.getByLabel("Código de verificación").fill(code);
    await page.getByRole("checkbox", { name: /Soy mayor de edad/ }).check();
    await page.getByRole("button", { name: "Iniciar sesión" }).click();
  }
  await submit();
  await expect(page.locator("form").getByRole("alert")).toContainText(
    "requiere un segundo factor",
  );
  await submit("123456");
  await expect(
    page.getByRole("button", { name: "Cerrar sesión" }),
  ).toBeVisible();
  const cookies = await context.cookies();
  expect(
    cookies.find((cookie) => cookie.name === "leecontigo-adulto"),
  ).toMatchObject({ httpOnly: true, sameSite: "Lax" });
  expect(cookies.some((cookie) => cookie.name.includes("novvin"))).toBe(false);
  expect((await requestStory()).status()).toBe(503);
  await page.reload();
  await page.getByRole("button", { name: "Cerrar sesión" }).click();
  await expect(
    page.getByRole("button", { name: "Iniciar sesión" }),
  ).toBeVisible();
  expect((await requestStory()).status()).toBe(401);
});
