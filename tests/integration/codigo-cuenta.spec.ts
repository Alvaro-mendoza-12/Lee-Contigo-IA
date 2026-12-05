import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { noticeMail } from "../../servidor-cuentas/mail-templates.mjs";

test("el correo de recuperación cabe a 320 px y muestra el código antes del botón", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 600 });
  await page.setContent(
    noticeMail("https://lectura.example.invalid", "recover", "0123456789").html,
  );
  const code = page.locator("code");
  const action = page.getByRole("link", { name: "Copiar código" });
  await expect(code).toHaveText("0123456789");
  await expect(action).toBeInViewport();
  await expect(action).toHaveAttribute(
    "href",
    "https://lectura.example.invalid/cuenta?accion=recuperar#codigo=0123456789",
  );
  expect((await code.boundingBox())!.y).toBeLessThan(
    (await action.boundingBox())!.y,
  );
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
  const audit = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa"])
    .analyze();
  expect(audit.violations).toEqual([]);
});

test("un correo de recuperación anterior puede abrir el formulario con su código", async ({
  page,
}) => {
  await page.goto("/cuenta/codigo#tipo=recuperar&codigo=0123456789");
  await page.getByRole("link", { name: "Usar este código" }).click();
  await expect(page.getByLabel("Código de recuperación")).toHaveValue(
    "0123456789",
  );
  await expect(page).toHaveURL(/\/cuenta\?accion=recuperar$/);
  await expect(page.getByRole("button", { name: "Copiar código" })).toBeFocused();
});

test("la recuperación selecciona el código si el navegador deniega el portapapeles", async ({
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
  await page.goto("/cuenta?accion=recuperar#codigo=0123456789");
  await page.getByRole("button", { name: "Copiar código" }).click();
  const field = page.getByLabel("Código de recuperación");
  await expect(field).toBeFocused();
  expect(
    await field.evaluate((input: HTMLInputElement) =>
      input.value.slice(input.selectionStart ?? 0, input.selectionEnd ?? 0),
    ),
  ).toBe("0123456789");
  await expect(page.getByRole("status")).toContainText("Código seleccionado");
});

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
