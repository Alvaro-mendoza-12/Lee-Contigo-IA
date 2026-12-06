import AxeBuilder from "@axe-core/playwright";
import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { addReader, assignSample, getEntry, openReader } from "./helpers/aula";
import {
  confirmAdultRegistration,
  grantPilot,
  openAccount,
} from "./helpers/comercial";

test("el perfil separa la cuenta personal y el turno de lectura en el mismo equipo", async ({
  page,
}) => {
  const email = "perfil-personal-" + randomUUID() + "@example.invalid";
  await page.setViewportSize({ width: 320, height: 740 });
  await page.addInitScript(() =>
    localStorage.setItem("tutorial-visto", "true"),
  );
  await page.goto("/");
  const shortcut = page
    .getByRole("banner")
    .getByRole("link", { name: "Mi perfil", exact: true });
  await expect(shortcut).toHaveCount(0);
  await page.goto("/perfil");
  await expect(page).toHaveURL(/\/cuenta$/);
  await page.goto("/cuenta?accion=alta&tipo=personal");
  await page.getByLabel("Correo de la persona adulta").fill(email);
  await page.getByLabel("Nueva contraseña").fill("Ensayo personal del perfil");
  await confirmAdultRegistration(page);
  await page.getByRole("button", { name: "Crear mi cuenta" }).click();
  await expect(page).toHaveURL(/\/aula\?espacio=/);
  const classroom = page.url();
  const workspaceId = new URL(classroom).searchParams.get("espacio");
  await expect(shortcut).toHaveAttribute(
    "href",
    "/perfil?espacio=" + workspaceId,
  );
  await page.goto("/biblioteca");
  await shortcut.focus();
  await shortcut.press("Enter");
  await expect(page).toHaveURL(/\/perfil$/);
  await expect(shortcut).toHaveAttribute("aria-current", "page");
  await expect(
    page.getByRole("heading", { name: "Mi perfil", exact: true }),
  ).toBeVisible();
  await expect(page.getByText(email, { exact: true })).toBeVisible();
  const plan = page.getByRole("region", { name: "Mi espacio personal" });
  await expect(plan.getByText("Gratuito", { exact: true })).toBeVisible();
  await expect(
    plan.getByRole("meter", { name: "Plazas ocupadas" }),
  ).toHaveAttribute("max", "1");
  await expect(page).toHaveTitle(/^Mi perfil/);
  const adultAudit = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  expect(adultAudit.violations).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
  await expect(
    page.getByRole("link", { name: "Ajustes de cuenta", exact: true }),
  ).toHaveAttribute("href", "/cuenta");
  await page
    .getByRole("link", { name: "Ajustes de cuenta", exact: true })
    .click();
  await expect(page).toHaveURL(/\/cuenta$/);
  await expect(shortcut).toBeVisible();
  await shortcut.click();
  await plan.getByRole("link", { name: "Abrir el aula" }).click();
  await expect(page).toHaveURL(classroom);
  await addReader(page, "Ola", "inicial");
  await assignSample(page, "inicial", "Ola · Primeras palabras");
  const code = await getEntry(page, "Ola");
  await openReader(page, code, "Ola", "inicial");
  await shortcut.click();
  await expect(page.getByRole("heading", { name: "Hola, Ola" })).toBeVisible();
  await expect(
    page.getByRole("progressbar", { name: "Lecturas terminadas" }),
  ).toHaveAttribute("max", "1");
  await expect(page.getByText(email, { exact: true })).toHaveCount(0);
  await expect(
    page.getByText("Mi espacio personal", { exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("link", { name: "Acompañar", exact: true }),
  ).toHaveCount(0);
  expect((await page.request.get("/cuenta/datos")).status()).toBe(401);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
  await page.getByRole("link", { name: "Mi camino", exact: true }).click();
  await expect(page).toHaveURL(/\/aprender#mi-camino$/);
  await shortcut.click();
  await page.getByRole("button", { name: "Salir de mi espacio" }).click();
  await expect(page.getByLabel("Código de estudiante")).toBeVisible();
  await page.goto("/perfil");
  await expect(page).toHaveURL(/\/cuenta$/);
});

test("el titular cambia de espacio y el docente conserva el acceso al aula", async ({
  page,
  browser,
  baseURL,
}) => {
  const suffix = randomUUID();
  const teacher = "perfil-docente-" + suffix + "@example.invalid";
  await openAccount(page, "perfil-titular-" + suffix + "@example.invalid");
  await page.getByLabel("Nombre del espacio").fill("Colegio del mapa");
  await page.getByLabel("Tipo de espacio").selectOption("school");
  await page.getByRole("button", { name: "Crear espacio" }).click();
  const { workspaceId } = await grantPilot(page, 25);
  await page.getByLabel("Correo de la persona adulta").fill(teacher);
  await page.getByRole("button", { name: "Preparar invitación" }).click();
  const invite = await page.getByRole("status").locator("code").innerText();

  await page.getByLabel("Nombre del espacio").fill("Familia del mapa");
  await page.getByLabel("Tipo de espacio").selectOption("family");
  await page.getByRole("button", { name: "Crear espacio" }).click();
  await expect(
    page.getByRole("heading", { name: "Familia del mapa" }),
  ).toBeVisible();
  const familyId = new URL(page.url()).searchParams.get("espacio");
  await page.getByRole("link", { name: "Mi perfil", exact: true }).click();
  await expect(
    page.getByRole("region", { name: "Familia del mapa" }),
  ).toBeVisible();
  const spaces = page.getByRole("navigation", { name: "Mis espacios" });
  await spaces.getByRole("link", { name: /Colegio del mapa/ }).click();
  await expect(page).toHaveURL(/\/perfil\?espacio=/);
  await expect(
    spaces.getByRole("link", { name: /Colegio del mapa/ }),
  ).toHaveAttribute("aria-current", "page");
  const school = page.getByRole("region", { name: "Colegio del mapa" });
  await expect(school.getByText("Titular", { exact: true })).toBeVisible();
  await expect(
    school.getByRole("meter", { name: "Plazas ocupadas" }),
  ).toHaveAttribute("max", "25");
  await expect(
    school.getByRole("link", { name: "Gestionar licencia" }),
  ).toHaveAttribute("href", "/panel?espacio=" + workspaceId + "#licencias");
  await expect(
    school.getByRole("link", { name: "Gestionar equipo docente" }),
  ).toBeVisible();

  const instructor = await browser.newPage({ baseURL });
  try {
    await openAccount(instructor, teacher);
    await instructor.getByLabel("Código de espacio").fill(invite);
    await instructor
      .getByRole("button", { name: "Aceptar invitación" })
      .click();
    await expect(instructor).toHaveURL(/\/aula\?espacio=/);
    await instructor
      .getByRole("link", { name: "Mi perfil", exact: true })
      .click();
    await expect(instructor).toHaveURL(
      new RegExp("/perfil\\?espacio=" + workspaceId + "$"),
    );
    const teaching = instructor.getByRole("region", {
      name: "Colegio del mapa",
    });
    await expect(teaching.getByText("Docente", { exact: true })).toBeVisible();
    await expect(
      teaching.getByRole("link", { name: "Abrir el aula" }),
    ).toBeVisible();
    await expect(
      teaching.getByRole("link", { name: "Gestionar licencia" }),
    ).toHaveCount(0);
    await expect(
      teaching.getByRole("link", { name: "Gestionar equipo docente" }),
    ).toHaveCount(0);
    await expect(
      instructor.getByText("Familia del mapa", { exact: true }),
    ).toHaveCount(0);
    await instructor.goto("/perfil?espacio=" + familyId);
    await expect(
      instructor.getByText("Ese espacio no está disponible para tu cuenta."),
    ).toBeVisible();
    await expect(
      instructor.getByText("Familia del mapa", { exact: true }),
    ).toHaveCount(0);
    await instructor
      .getByRole("button", { name: "Cerrar sesión", exact: true })
      .click();
    await expect(
      instructor.getByRole("button", { name: "Iniciar sesión" }),
    ).toBeVisible();
    expect((await instructor.request.get("/cuenta/datos")).status()).toBe(401);
  } finally {
    await instructor.close();
  }
});
