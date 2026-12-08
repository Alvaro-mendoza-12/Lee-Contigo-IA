import { expect, test } from "@playwright/test";

test("«Letras más separadas» se aplica al cuento, se recuerda y no desborda en móvil", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await page.goto("/leer/luz-del-bosque?nivel=paso");
  const text = page
    .locator(".book-page-text, .book-full-text p")
    .filter({ visible: true })
    .first();
  await expect(text).toBeVisible();
  const spacing = () =>
    text.evaluate((element) => parseFloat(getComputedStyle(element).letterSpacing) || 0);
  expect(await spacing()).toBeLessThan(1);

  await page.getByRole("button", { name: "Ajustes", exact: true }).click();
  await page.getByLabel("Letras más separadas").check();
  await page.getByRole("button", { name: "Cerrar ajustes" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-reading-spacing", "amplio");
  expect(await spacing()).toBeGreaterThan(2);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);

  // The choice belongs to the device and survives a reload.
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-reading-spacing", "amplio");
  await page.getByRole("button", { name: "Ajustes", exact: true }).click();
  await expect(page.getByLabel("Letras más separadas")).toBeChecked();
  await page.getByLabel("Letras más separadas").uncheck();
  await expect(page.locator("html")).not.toHaveAttribute("data-reading-spacing", /.+/);
});
