import { test, expect, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { registrationPolicies } from "../../servidor-cuentas/registration-policies.mjs";
import { confirmAdultRegistration, operator } from "./helpers/comercial";

const password = "Contraseña local para pruebas de alta";
async function signup(
  page: Page,
  kind: "familia" | "institucion",
  email: string,
) {
  await page.addInitScript(() =>
    localStorage.setItem("tutorial-visto", "true"),
  );
  await page.goto("/cuenta?accion=alta&tipo=" + kind);
  await expect(
    page.getByRole("link", { name: "aviso de privacidad", exact: true }),
  ).toHaveAttribute("href", "/privacidad");
  await expect(
    page.getByRole("link", { name: "condiciones de la beta", exact: true }),
  ).toHaveAttribute("href", "/condiciones");
  if (kind === "institucion") {
    await page.getByLabel("Tipo de institución").selectOption("academy");
    await page
      .getByLabel("Nombre de la institución")
      .fill("Academia del taller");
  } else
    await page
      .getByLabel(/Nombre de tu espacio familiar/)
      .fill("Lecturas compartidas");
  await page.getByLabel("Correo de la persona adulta").fill(email);
  await page.getByLabel("Nueva contraseña").fill(password);
  await confirmAdultRegistration(page);
  await expect(page.getByLabel("Código de invitación")).toHaveCount(0);
  await page.getByRole("button", { name: "Crear mi cuenta" }).click();
}

test("el alta académica directa crea una prueba propia; la familiar abre su aula y permite confirmar el correo", async ({
  page,
  browser,
  baseURL,
}) => {
  const email = "doc-" + randomUUID() + "@example.invalid";
  await signup(page, "institucion", email);
  await expect(page).toHaveURL(/\/panel\?espacio=/);
  await expect(
    page.getByRole("heading", { name: "Academia del taller" }),
  ).toBeVisible();
  await page.goto("/cuenta");
  await expect(page.getByText("Academia", { exact: true })).toBeVisible();
  await page
    .getByText("Verificar mi correo para recibir o enviar invitaciones", {
      exact: true,
    })
    .click();
  const copy = await page.request.post("/cuenta/clave", {
    headers: { origin: String(baseURL) },
    maxRedirects: 0,
  });
  expect(copy.status()).toBe(200);
  expect(copy.headers()["cache-control"]).toContain("no-store");
  expect(copy.headers()["content-disposition"]).toContain("attachment");
  await page
    .getByLabel("Código de verificación de correo")
    .fill(operator("admin", "verify-mailbox", email + "\n"));
  await page.getByRole("button", { name: "Confirmar mi correo" }).click();
  await expect(page.getByText("Tu correo ya está verificado.")).toBeVisible();
  const family = await browser.newPage({ baseURL });
  try {
    const familyEmail = "hogar-" + randomUUID() + "@example.invalid";
    await signup(family, "familia", familyEmail);
    await expect(family).toHaveURL(/\/aula\?espacio=/);
    await family.goto("/biblioteca");
    await expect(family.locator("[data-reading-workspace]")).toHaveAttribute(
      "data-reading-workspace",
      /^[0-9a-f]{64}$/,
    );
    expect((await family.request.get("/operacion/informe")).status()).toBe(403);
    await family.goto("/panel");
    await expect(family.getByRole("button", { name: "Preparar invitación" })).toHaveCount(0);
    await expect(family.getByLabel("Código de espacio")).toHaveCount(0);
    await family.getByRole("link", { name: "Verificar correo para unirme" }).click();
    await family.getByLabel("Código de verificación de correo").fill(operator("admin", "verify-mailbox", familyEmail + "\n"));
    await family.getByRole("button", { name: "Confirmar mi correo" }).click();
    await expect(family.getByText("Tu correo ya está verificado.")).toBeVisible();
    await family.goto("/panel");
    await expect(family.getByRole("button", { name: "Preparar invitación" })).toBeVisible();
    await expect(family.getByLabel("Código de espacio")).toBeVisible();
  } finally {
    await family.close();
  }
});

test("Comenzar lleva a cuentos después del acceso y Mi espacio conserva el panel escolar", async ({
  page,
}) => {
  const email = "comenzar-" + randomUUID() + "@example.invalid";
  await signup(page, "institucion", email);
  await expect(page).toHaveURL(/\/panel\?espacio=/);
  const schoolPanel = page.url();
  await page.goto("/cuenta");
  await page
    .getByRole("button", { name: "Cerrar sesión", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Iniciar sesión" }),
  ).toBeVisible();

  await page.goto("/");
  await page.getByRole("link", { name: "Comenzar", exact: true }).click();
  await expect(page).toHaveURL(/\/cuenta\?aviso=lectura&destino=biblioteca$/);
  const libraryHeading = page.getByRole("heading", {
    name: /Qué cuento leemos hoy/,
  });
  await expect(libraryHeading).toHaveCount(0);
  await page.getByLabel("Correo de la persona adulta").fill(email);
  await page.getByLabel("Contraseña", { exact: true }).fill(password);
  await page
    .getByRole("button", { name: "Iniciar sesión", exact: true })
    .click();
  await expect(page).toHaveURL(/\/biblioteca$/);
  await expect(libraryHeading).toBeVisible();

  await page.goto("/");
  await page.getByRole("link", { name: "Comenzar", exact: true }).click();
  await expect(page).toHaveURL(/\/biblioteca$/);
  await expect(libraryHeading).toBeVisible();
  await page
    .getByRole("main")
    .getByRole("link", { name: "Mi espacio", exact: true })
    .click();
  await expect(page).toHaveURL(schoolPanel);
  await expect(
    page.getByRole("heading", { name: "Administración del colegio" }),
  ).toBeVisible();

  await page.goto("/cuenta");
  await page
    .getByRole("button", { name: "Cerrar sesión", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Iniciar sesión" }),
  ).toBeVisible();
  await page.goto("/cuenta?destino=https%3A%2F%2Fexample.invalid%2F");
  await page.getByLabel("Correo de la persona adulta").fill(email);
  await page.getByLabel("Contraseña", { exact: true }).fill(password);
  await page
    .getByRole("button", { name: "Iniciar sesión", exact: true })
    .click();
  await expect(page).toHaveURL(schoolPanel);
});

test("una persona adulta se registra sin nombrar un hogar y vuelve a entrar con ocho caracteres", async ({
  page,
}) => {
  const email = "personal-" + randomUUID() + "@example.invalid";
  const password = "ocho1234";
  await page.addInitScript(() =>
    localStorage.setItem("tutorial-visto", "true"),
  );
  await page.goto("/cuenta?accion=alta&tipo=personal");
  await expect(page.locator("input[name=workspaceName]")).toHaveCount(0);
  await expect(page.locator("[name=institutionType]")).toHaveCount(0);
  await page.getByLabel("Correo de la persona adulta").fill(email);
  const secret = page.getByLabel("Nueva contraseña");
  await secret.fill(password.slice(0, 7));
  const privacy = page.getByRole("checkbox", { name: /He leído el aviso de privacidad/ });
  const terms = page.getByRole("checkbox", { name: /Acepto las condiciones de la beta/ });
  await expect(privacy).not.toBeChecked();
  await expect(terms).not.toBeChecked();
  await confirmAdultRegistration(page);
  await page.getByRole("button", { name: "Crear mi cuenta" }).click();
  await expect(secret).toBeFocused();
  expect(
    await secret.evaluate((input: HTMLInputElement) => input.validity.tooShort),
  ).toBe(true);
  await secret.fill(password);
  await terms.uncheck();
  await page.getByRole("button", { name: "Crear mi cuenta" }).click();
  await expect(terms).toBeFocused();
  await expect(page).toHaveURL(/\/cuenta\?accion=alta&tipo=personal$/);
  await terms.check();
  await page.getByRole("button", { name: "Crear mi cuenta" }).click();
  await expect(page).toHaveURL(/\/aula\?espacio=/);
  await expect(
    page.getByRole("heading", { level: 1, name: "Mi lectura", exact: true }),
  ).toBeVisible();
  const response = await page.request.get("/cuenta/datos");
  expect(response.status()).toBe(200);
  const exported = await response.json();
  expect(exported.policyAcceptance).toEqual({ ...registrationPolicies, acceptedAt: expect.any(Number) });
  expect(exported.memberships).toEqual([
    {
      name: "Mi espacio personal",
      kind: "family",
      role: "owner",
      personal: true,
    },
  ]);
  await page.goto("/cuenta");
  await page
    .getByRole("button", { name: "Cerrar sesión", exact: true })
    .click();
  await page.getByLabel("Correo de la persona adulta").fill(email);
  await page.getByLabel("Contraseña", { exact: true }).fill(password);
  await page
    .getByRole("button", { name: "Iniciar sesión", exact: true })
    .click();
  await expect(page).toHaveURL(/\/aula\?espacio=/);
});

test("un visitante no obtiene cuentos, actividades ni respuestas de API con HTML, Flight o una cookie inventada", async ({
  page,
  baseURL,
}) => {
  await page.context().addCookies([
    {
      name: "leecontigo-adulto",
      value: "a".repeat(43),
      url: String(baseURL),
    },
  ]);
  const story = "/leer/luz-del-bosque?nivel=paso";
  for (const route of [
    "/biblioteca",
    story,
    "/practicar/luz-del-bosque",
    "/crear",
    "/muestra",
    "/muestra/ruta",
  ]) {
    await page.goto(route);
    await expect(page).toHaveURL(/\/cuenta(?:\?|$)/);
    await expect(
      page.getByRole("button", { name: "Iniciar sesión", exact: true }),
    ).toBeVisible();
    const flight = await page.request.get(route, {
      headers: { RSC: "1" },
      maxRedirects: 0,
    });
    const payload = await flight.text();
    expect(payload).not.toContain("Lina era una luciérnaga pequeña.");
    expect(payload).not.toContain("¿Por qué Tomás no podía cruzar el río?");
    expect(
      [301, 302, 303, 307, 308].includes(flight.status()) ||
        payload.includes("/cuenta"),
    ).toBe(true);
  }
  for (const api of ["/api/tutor", "/api/lectura/ayuda"])
    expect((await page.request.post(api, { data: {} })).status()).toBe(401);
  expect((await page.request.get("/planes")).status()).toBe(200);
});
