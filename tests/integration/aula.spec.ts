import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { openAccount, operator } from "./helpers/comercial";

test("la familia asigna un fragmento de cuaderno, el lector practica con pista y el adulto revisa su avance", async ({
  page,
}) => {
  const suffix = randomUUID();
  const email = "familia-" + suffix + "@example.test";
  await openAccount(page, email);
  await page.getByLabel("Nombre del espacio").fill("Familia Nido");
  await page.getByLabel("Tipo de espacio").selectOption("family");
  await page.getByRole("button", { name: "Crear espacio" }).click();
  await page.getByRole("button", { name: "Registrar pedido" }).click();
  await expect(page.getByText(/Pendiente de pago/)).toBeVisible();
  const orderId = await page.locator("li code").first().innerText();
  operator(
    "billing",
    "settle",
    JSON.stringify({
      orderId,
      reference: "PRUEBA-" + suffix,
      currency: "PEN",
      amountMinor: 1990,
      operator: "qa-local",
    }),
  );
  await page.reload();
  await page.getByRole("link", { name: "Abrir el aula de lectura" }).click();
  await page.getByText("Añadir lector", { exact: true }).click();
  await page.getByLabel("Alias del lector").fill("Colibrí");
  await page.getByRole("button", { name: "Guardar lector" }).click();
  await expect(
    page.getByRole("heading", { name: "Preparar una actividad" }),
  ).toBeVisible();
  await page.getByLabel("Título del material").fill("El puente del cuaderno");
  await page.getByLabel("O adjunta un fragmento .txt").setInputFiles({
    name: "lectura.txt",
    mimeType: "text/plain",
    buffer: Buffer.from(
      "La ardilla puso una rama sobre el arroyo. El conejo cruzó el puente hasta su casa.",
    ),
  });
  await page
    .getByLabel("Pregunta sobre la lectura")
    .fill("¿Con qué hizo el puente?");
  for (const [i, option] of ["Una rama", "Una flor", "Una nube"].entries())
    await page.getByLabel("Opción " + (i + 1), { exact: true }).fill(option);
  await page
    .getByLabel("Pista para volver al texto")
    .fill("Busca el objeto que puso la ardilla sobre el arroyo.");
  await page
    .getByRole("checkbox", { name: /Es material de LeeContigo/ })
    .check();
  await page.getByRole("button", { name: "Asignar lectura" }).click();
  await expect(
    page.getByText("Lectura asignada.", { exact: true }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Ver progreso de Colibrí" }).click();
  await expect(
    page.getByRole("heading", { name: "Progreso de Colibrí" }),
  ).toBeVisible();
  await expect(page).toHaveURL(/[?&]perfil=/);
  const reportUrl = page.url();
  await page
    .getByRole("button", { name: "Crear código de estudiante" })
    .click();
  const code = await page
    .locator("strong")
    .filter({ hasText: /^[0-9A-F]{4}( [0-9A-F]{4}){3}$/ })
    .innerText();
  await page.goto("/aprender");
  await page.getByLabel("Código de estudiante").fill(code);
  await page.getByRole("button", { name: "Abrir mis lecturas" }).click();
  await expect(
    page.getByRole("heading", { name: "Las lecturas de Colibrí" }),
  ).toBeVisible();
  expect(
    (await page.context().cookies()).find(
      (c) => c.name === "leecontigo-adulto",
    ),
  ).toBeUndefined();
  const exportUrl = new URL(reportUrl);
  exportUrl.pathname = "/aula/informe";
  expect((await page.request.get(exportUrl.href)).status()).toBe(401);
  await page.getByRole("radio", { name: "Una flor" }).check();
  await page.getByRole("button", { name: "Comprobar mi respuesta" }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "Una pista para ti" }),
  ).toContainText("Busca el objeto");
  await page.getByRole("radio", { name: "Una rama" }).check();
  await page.getByRole("button", { name: "Comprobar mi respuesta" }).click();
  await expect(
    page.getByText("¡Lo descubriste!", { exact: true }),
  ).toBeVisible();
  await page.goto(reportUrl);
  await expect(
    page.getByRole("heading", { name: "Entra con tu cuenta de adulto" }),
  ).toBeVisible();
  await page.goto("/cuenta");
  await page.getByLabel("Correo de la persona adulta").fill(email);
  await page
    .getByLabel("Contraseña", { exact: true })
    .fill("frase de prueba solo local");
  await page.getByRole("button", { name: "Iniciar sesión" }).click();
  await expect(
    page.getByRole("button", { name: "Cerrar sesión" }),
  ).toBeVisible();
  await page.goto(reportUrl);
  await expect(
    page.getByText("Resolvió la pregunta con pista", { exact: true }),
  ).toBeVisible();
  const csv = await page.request.get(exportUrl.href);
  expect(csv.status()).toBe(200);
  expect(csv.headers()["cache-control"]).toContain("no-store");
  expect(await csv.text()).toContain('"Colibrí","El puente del cuaderno"');
  expect(
    (await page.context().cookies()).find(
      (c) => c.name === "leecontigo-estudiante",
    ),
  ).toBeUndefined();
});
