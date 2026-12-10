import { expect, test } from "@playwright/test";

test("dirección cotiza plazas, compara periodos y calcula una ampliación", async ({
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
  await expect(amount).toContainText(/1[,.\s]?125[.,]00/);
  await input.fill("12");
  await expect(amount).toContainText(
    "25 plazas de lector (mínimo por colegio; usarías 12)",
  );
  await input.fill("26");
  await expect(amount).toContainText("26 plazas de lector");
  await expect(amount).toContainText(/1[,.\s]?170[.,]00/);
  await page.getByRole("radio", { name: "Mensual" }).check();
  await expect(amount).toContainText(/127[.,]40 por mes/);
  const proposal = page.getByRole("link", {
    name: "Consultar esta propuesta con el equipo",
  });
  await expect(proposal).toHaveAttribute(
    "href",
    /^mailto:administracion@novvinapp\.com/,
  );
  const draft = new URL((await proposal.getAttribute("href"))!);
  expect(draft.searchParams.get("body")).toMatch(/26 lectores.*127[.,]40/s);
  await input.fill("2500");
  await expect(amount).toContainText(/2[,.\s]?500 plazas/);
  await input.fill("2501");
  await expect(input).toHaveAttribute("aria-invalid", "true");
  await expect(proposal).toHaveCount(0);

  await page
    .getByText("Calcular plazas adicionales para un plan anual", {
      exact: true,
    })
    .click();
  const expansion = page.locator("#expansion-result");
  const purchased = page.getByLabel("Plazas contratadas");
  await purchased.fill("100");
  await expect(expansion).toContainText(/29[.,]40.*101 plazas.*6 meses/);
  await page.getByLabel("Mes de alta").selectOption("4");
  await expect(expansion).toContainText(/40[.,]00.*101 plazas.*9 meses/);
  await page.getByLabel("Mes de alta").selectOption("12");
  await expect(expansion).toContainText(/4[.,]90.*101 plazas.*1 mes restante/);
  await purchased.fill("2500");
  await expect(page.getByLabel("Plazas adicionales")).toHaveAttribute(
    "aria-invalid",
    "true",
  );
  await expect(expansion).toContainText("Usa cantidades enteras");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});
