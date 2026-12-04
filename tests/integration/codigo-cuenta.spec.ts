import { expect, test } from "@playwright/test";

test("el enlace breve limpia el fragmento, copia los dígitos y abre la verificación", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      value: {
        async writeText(value: string) {
          sessionStorage.setItem("codigo-ficticio-copiado", value);
        },
      },
    });
  });
  await page.goto("/cuenta/codigo#tipo=verificar&codigo=0123456789");
  await expect(
    page.getByRole("heading", { name: "Verifica tu correo" }),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/cuenta\/codigo$/);
  await expect(page.getByLabel("Tu código")).toHaveValue("01234 56789");
  await page.getByRole("button", { name: "Copiar código" }).click();
  await expect(page.getByRole("status")).toHaveText("Código copiado.");
  expect(
    await page.evaluate(() =>
      sessionStorage.getItem("codigo-ficticio-copiado"),
    ),
  ).toBe("0123456789");
  await page.getByRole("link", { name: "Ir a verificar mi correo" }).click();
  await expect(page).toHaveURL(/\/cuenta\?destino=verificar$/);
  await expect(
    page.getByText("Inicia sesión con la cuenta cuyo correo vas a verificar."),
  ).toBeVisible();
});

test("la invitación larga se puede seleccionar a mano y el enlace no acepta códigos breves de alta", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      value: {
        async writeText() {
          throw new Error("Permiso ficticio denegado");
        },
      },
    });
  });
  const code = "abcd_-EFGH".repeat(4) + "z09";
  await page.goto("/cuenta/codigo#tipo=espacio&codigo=" + code);
  const field = page.getByLabel("Tu código");
  await expect(field).toHaveValue(code);
  await expect(page).toHaveURL(/\/cuenta\/codigo$/);
  await page.getByRole("button", { name: "Copiar código" }).click();
  await expect(page.getByRole("status")).toContainText(
    "Seleccionamos el código",
  );
  await expect(field).toBeFocused();
  expect(
    await field.evaluate((area: HTMLTextAreaElement) =>
      area.value.slice(area.selectionStart, area.selectionEnd),
    ),
  ).toBe(code);
  await page.getByRole("link", { name: "Ir a unirme al espacio" }).click();
  await expect(page).toHaveURL(/\/cuenta\?destino=espacio$/);

  await page.goto("/cuenta/codigo#tipo=alta&codigo=0123456789");
  await expect(page).toHaveURL(/\/cuenta\/codigo$/);
  await expect(page.getByLabel("Tu código")).toHaveCount(0);
  await expect(
    page.getByRole("link", { name: "Abrir mi cuenta" }),
  ).toBeVisible();
});
