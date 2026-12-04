import { expect, test, type Locator, type Page } from "@playwright/test";

test.use({
  viewport: { width: 320, height: 740 },
  reducedMotion: "reduce",
});

// Avanza con el teclado real, sin enfocar el control por código.
async function tabTo(page: Page, control: Locator) {
  for (let i = 0; i < 36; i++) {
    await page.keyboard.press("Tab");
    if (await control.evaluate((el) => el === document.activeElement)) return;
  }
  await expect(control).toBeFocused({ timeout: 1000 });
}

test("en móvil el teclado permite entrar, recuperar la contraseña y abrir la invitación secundaria", async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem("tutorial-visto", "true"),
  );
  await page.goto("/cuenta");

  const main = page.getByRole("main");
  const email = main.getByLabel("Correo de la persona adulta");
  const password = main.getByLabel("Contraseña", { exact: true });
  const recovery = main.getByRole("link", { name: "Recuperar mi contraseña" });
  const submit = main.getByRole("button", {
    name: "Iniciar sesión",
    exact: true,
  });
  const invitation = main.getByRole("link", {
    name: "Crear una cuenta con mi invitación",
  });

  await expect(email).toBeVisible();
  await expect(password).toHaveAttribute("autocomplete", "current-password");
  await expect(
    main.getByRole("link", { name: "Entrar con un código de lector" }),
  ).toHaveAttribute("href", "/aprender");
  await expect(invitation).toBeHidden();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);

  await tabTo(page, email);
  const focus = await email.evaluate((el: HTMLInputElement) => {
    function hasRing(target: Element) {
      const style = getComputedStyle(target);
      return (
        (style.outlineStyle !== "none" && parseFloat(style.outlineWidth) > 0) ||
        style.boxShadow !== "none"
      );
    }
    return {
      input: el.matches(":focus-visible") && hasRing(el),
      labels: Array.from(el.labels ?? []).some(hasRing),
    };
  });
  expect(focus).toEqual({ input: true, labels: false });
  await tabTo(page, password);
  await tabTo(page, submit);
  await page.keyboard.press("Enter");
  await expect(email).toBeFocused(); // El navegador dirige al primer campo obligatorio.

  await tabTo(page, recovery);
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/cuenta\?accion=recuperar$/);
  await expect(main.getByLabel("Código de recuperación")).toBeVisible();

  await page.goto("/cuenta");
  const reveal = main
    .locator("summary")
    .filter({ hasText: "Tengo una invitación" });
  await tabTo(page, reveal);
  await page.keyboard.press("Enter");
  await expect(invitation).toBeVisible();
  await tabTo(page, invitation);
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/cuenta\?accion=invitacion$/);
  await expect(main.getByLabel("Código de invitación")).toBeVisible();
});
