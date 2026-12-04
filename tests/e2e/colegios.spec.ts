import { expect, test } from "@playwright/test";

test("dirección estima por lectores los bloques y el precio mensual y puede registrarse sin invitación", async ({
  page,
}) => {
  await page.goto("/colegios");
  await expect(
    page.getByRole("link", { name: "Registrar mi institución" }),
  ).toHaveAttribute("href", "/cuenta?accion=alta&tipo=institucion");
  const amount = page.locator("#pilot-estimate");
  const input = page.getByRole("spinbutton", {
    name: "Lectores que necesitan plaza",
  });
  await expect(amount).toContainText("120");
  await input.fill("26");
  await expect(amount).toContainText("2 bloques · 50 plazas");
  await expect(amount).toContainText("240");
  await expect(
    page.getByRole("link", { name: "Consultar esta capacidad con el equipo" }),
  ).toHaveAttribute("href", /^mailto:administracion@novvinapp\.com/);
  await input.fill("2500");
  await expect(amount).toContainText("100 bloques");
  await input.fill("2501");
  await expect(input).toHaveAttribute("aria-invalid", "true");
  await expect(
    page.getByRole("link", { name: "Consultar esta capacidad con el equipo" }),
  ).toHaveCount(0);
});
