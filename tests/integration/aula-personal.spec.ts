import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { confirmAdultRegistration } from "./helpers/comercial";

test("mi aula personal guía la creación de un perfil y conserva la ruta al volver", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto("/cuenta?accion=alta&tipo=personal");
  await page
    .getByLabel("Correo de la persona adulta")
    .fill("perfil-" + randomUUID() + "@example.invalid");
  await page.getByLabel("Nueva contraseña").fill("frase personal de ejemplo");
  await confirmAdultRegistration(page);
  await page.getByRole("button", { name: "Crear mi cuenta" }).click();
  await expect(
    page.getByRole("heading", { name: "Mi lectura", exact: true }),
  ).toBeVisible();
  await expect(page.getByLabel("Alias del lector")).not.toBeVisible();
  await expect(
    page.getByRole("button", { name: "Actualizar avance y permisos" }),
  ).not.toBeVisible();
  await page.getByRole("link", { name: "Crear mi perfil ficticio" }).click();
  await expect(page.getByLabel("Alias del lector")).toBeFocused();
  await page.getByLabel("Alias del lector").fill("Lucero");
  await page.getByLabel(/Este lector es ficticio/).check();
  await page.getByRole("button", { name: "Guardar lector" }).click();
  const next = page.getByRole("link", { name: "Mi próxima lectura de Lucero" });
  await expect(next).toBeVisible();
  await expect(page).toHaveURL(/#lector-[a-f0-9]+$/);
  await page
    .getByRole("main")
    .screenshot({ path: test.info().outputPath("aula-personal-320.png") });
  await expect(page.getByRole("link", { name: "Añadir lector" })).toHaveCount(
    0,
  );
  await expect(page.getByLabel("Alias del lector")).toHaveCount(0);
  await next.click();
  await expect(
    page.getByRole("heading", { name: "La ruta de Lucero" }),
  ).toBeVisible();
  await page.getByRole("link", { name: /Perfil del lector/ }).click();
  await expect(
    page.getByRole("heading", { name: "Progreso de Lucero" }),
  ).toBeVisible();
  await page.getByText("Herramientas del espacio", { exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Actualizar avance y permisos" }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: /Descargar resumen/ }),
  ).toHaveAttribute("href", /\/aula\/informe\?espacio=/);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
  await page.getByRole("link", { name: "Revisar uso del plan" }).click();
  const payment = page.getByRole("region", { name: "Muestra de pago" });
  await expect(
    payment.getByText("Individual mensual", { exact: true }),
  ).toBeVisible();
  await expect(payment.getByRole("combobox")).toHaveCount(0);
  await expect(payment).toContainText(/12[.,]90/);
  await expect(payment).toContainText(/1 plaza/);
  await expect(
    payment.getByRole("button", { name: "Pagar · solo demostración" }),
  ).toBeDisabled();
});
