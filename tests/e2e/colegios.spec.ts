import { expect, test } from "@playwright/test";

test("una dirección escolar estima el piloto e imprime desde la guía adulta", async ({
  page,
}) => {
  await page.goto("/acompanar");
  await page
    .getByRole("link", { name: "Consultar el piloto para colegios" })
    .click();
  await expect(page).toHaveURL(/\/colegios$/);
  const amount = page.locator("#pilot-estimate");
  const input = page.getByRole("spinbutton", { name: "Número de aulas" });
  const print = page.getByRole("button", {
    name: "Imprimir o guardar propuesta",
  });
  await expect(amount).toContainText("120");
  await input.fill("3");
  await expect(amount).toContainText("360");
  await input.fill("");
  await expect(input).toHaveAttribute("aria-invalid", "true");
  await expect(print).toBeDisabled();
  await input.fill("2");
  await page.evaluate(() => {
    window.print = () =>
      document.body.setAttribute("data-print-requested", "yes");
  });
  await print.click();
  await expect(page.locator("body")).toHaveAttribute(
    "data-print-requested",
    "yes",
  );
  await page.emulateMedia({ media: "print" });
  await expect(amount).toContainText("240");
  await expect(print).toBeHidden();
});
