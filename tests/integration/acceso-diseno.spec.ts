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
  await password.fill("Clave ficticia");
  const revealPassword = main.getByRole("button", {
    name: "Mostrar contraseña",
  });
  await tabTo(page, revealPassword);
  await page.keyboard.press("Space");
  await expect(password).toHaveAttribute("type", "text");
  await expect(password).toHaveValue("Clave ficticia");
  await expect(
    main.getByRole("button", { name: "Ocultar contraseña" }),
  ).toBeFocused();
  await page.keyboard.press("Space");
  await expect(password).toHaveAttribute("type", "password");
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

test("en móvil se puede tocar la recuperación desde el inicio de sesión", async ({
  page,
}) => {
  await page.goto("/cuenta");
  await expect(
    page.getByRole("button", { name: "Iniciar sesión", exact: true }),
  ).toBeInViewport();
  const recover = page.getByRole("link", { name: "Recuperar mi contraseña" });
  await expect(recover).toBeInViewport();
  await recover.click();
  await expect(page).toHaveURL(/\/cuenta\?accion=recuperar$/);
  await expect(page.getByLabel("Correo de tu cuenta")).toBeVisible();
});

test("el registro muestra las tres cuentas y pide solo los datos de la opción elegida", async ({
  page,
}) => {
  await page.goto("/cuenta?accion=alta&tipo=personal");
  await expect(
    page.getByRole("heading", {
      level: 1,
      name: "Crear mi cuenta de LeeContigo",
    }),
  ).toBeVisible();
  const kinds = page.getByRole("group", { name: "Tipo de cuenta" });
  const personal = kinds.getByRole("radio", { name: "Personal", exact: true });
  const family = kinds.getByRole("radio", { name: "Familia", exact: true });
  const school = kinds.getByRole("radio", {
    name: "Institución educativa",
    exact: true,
  });
  await expect(personal).toBeChecked();
  await expect(page.locator("[name=workspaceName]")).toHaveCount(0);
  await tabTo(page, personal);
  await page.keyboard.press("ArrowDown");
  await expect(family).toBeChecked();
  await expect(page.getByLabel("Nombre de tu espacio familiar")).toBeVisible();
  await page.keyboard.press("ArrowDown");
  await expect(school).toBeChecked();
  await expect(page.getByLabel("Nombre de la institución")).toBeVisible();
  await expect(page.getByLabel("Tipo de institución")).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
});
