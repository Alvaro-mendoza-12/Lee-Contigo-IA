import { test, expect } from "@playwright/test";

test("clase local, actividad, seguimiento y separación del ejemplo", async ({
  page,
}) => {
  await page.goto("/aula");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await page.getByLabel("Apodo").fill("Cometa");
  await button("Agregar lector").click();
  await expect(page.getByText("Orientar a Cometa")).toBeVisible();
  await button("Materiales").click();
  await page
    .getByRole("button", { name: "Asignar", exact: true })
    .first()
    .click();
  await button("Mi camino").click();
  await page.getByRole("button", { name: /Asignada ·/ }).click();
  await page.locator(".passage button").first().click();
  await page.getByRole("textbox").fill("Mi pista");
  await button("Pedir una pista").click();
  await button("Sara").click();
  await button("Seguir mi camino →").click();
  await page.reload();
  await button("Informe").click();
  await expect(page.getByText("Mi pista", { exact: false })).toBeVisible();
  await button("Probar con ejemplos").click();
  await expect(page.getByText("Informe de Luna")).toBeVisible();
  await button("Volver a mis datos").click();
  await expect(page.getByText("Informe de Cometa")).toBeVisible();
  await button("Piloto").click();
  await button("Seguimiento").click();
  await expect(
    page.getByText("Comparar criterios entre docentes"),
  ).toBeVisible();
});

test("lectura de un material propio sin autenticación", async ({ page }) => {
  await page.goto("/aula");
  await page.getByRole("button", { name: "Materiales" }).click();
  await page.getByLabel("Título", { exact: true }).fill("La tarde azul");
  await page
    .getByLabel("Texto o fragmento")
    .fill("El gato de ojos azules observa la luna.");
  await page.getByRole("button", { name: "Guardar en materiales" }).click();
  await page
    .locator(".row")
    .filter({ hasText: "La tarde azul" })
    .getByText("Leer", { exact: true })
    .click();
  await page.getByRole("textbox").fill("El gato mira el cielo");
  await page.getByRole("button", { name: "Guardar reflexión" }).click();
  await expect(page.getByText("Lectura completada")).toBeVisible();
});
