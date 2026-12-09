import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { openMaterials } from "./helpers/aula";
import { handoutPdf } from "./helpers/pdf";
import { openAccount, grantPilot } from "./helpers/comercial";

test("la familia asigna un fragmento de cuaderno, el lector practica con pista y el adulto revisa su avance", async ({
  page,
}) => {
  const suffix = randomUUID();
  const email = "familia-" + suffix + "@example.test";
  await openAccount(page, email);
  await page.getByLabel("Nombre del espacio").fill("Familia Nido");
  await page.getByLabel("Tipo de espacio").selectOption("family");
  await page.getByRole("button", { name: "Crear espacio" }).click();
  await grantPilot(page, 3);
  await page.getByRole("link", { name: "Abrir el aula de lectura" }).click();
  await expect(page.getByLabel("Alias del lector")).not.toBeVisible();
  await expect(page.getByLabel("Título del material")).not.toBeVisible();
  await page
    .getByRole("link", { name: "Crear el primer lector ficticio" })
    .click();
  await expect(page.getByLabel("Alias del lector")).toBeFocused();
  await page.getByLabel("Alias del lector").fill("Colibrí");
  await page.getByLabel(/Este lector es ficticio/).check();
  await page.getByRole("button", { name: "Guardar lector" }).click();
  await expect(
    page.getByRole("link", { name: "Próxima lectura de Colibrí" }),
  ).toHaveAttribute("href", /\/aula\/ruta\?espacio=.+&perfil=.+/);
  await openMaterials(page);
  await expect(
    page.getByRole("heading", { name: "Preparar una actividad" }),
  ).toBeVisible();
  await page.getByText("Extraer texto de un libro o cuaderno PDF").click();
  const uploads: string[] = [];
  page.on("request", (req) => {
    if (req.postDataBuffer()?.includes(Buffer.from("%PDF-")))
      uploads.push(req.url());
  });
  await page.getByLabel("Elegir PDF en este dispositivo").setInputFiles({
    name: "cuaderno.pdf",
    mimeType: "application/pdf",
    buffer: handoutPdf(),
  });
  await page.getByRole("button", { name: "Extraer esta página" }).click();
  await expect(page.getByLabel("Fragmento extraído para revisar")).toHaveValue(
    /Luna descubre un puente/,
  );
  await page.getByRole("button", { name: "Añadir fragmento al texto" }).click();
  await expect(
    page.getByLabel("Texto de lectura", { exact: true }),
  ).toHaveValue(/Luna descubre un puente/);
  await page.getByLabel("Texto de lectura", { exact: true }).fill("");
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
  const viewport = page.viewportSize();
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/aprender");
  const input = page.getByLabel("Código de estudiante");
  const start = page.getByRole("button", { name: "Abrir mis lecturas" });
  await expect(input).toHaveAccessibleDescription(/cuatro grupos completos/);
  // Username and password come first. The code remains below as a second option.
  await expect(
    page.getByRole("button", { name: "Entrar a mis lecturas" }),
  ).toBeInViewport();
  await start.scrollIntoViewIfNeeded();
  await expect(start).toBeInViewport();
  const error = page.getByRole("main").getByRole("alert");
  await input.fill("ab-12");
  await start.click();
  await expect(error).toHaveText(
    "Revisa que tu código tenga cuatro grupos de cuatro letras o números.",
  );
  await expect(input).toHaveAttribute("aria-invalid", "true");
  await expect(input).toHaveAccessibleDescription(/Revisa que tu código/);
  await expect(input).toHaveValue("AB12");
  expect(
    (await page.context().cookies()).some(
      (cookie) => cookie.name === "leecontigo-adulto",
    ),
  ).toBe(true);
  await input.fill(code.toLowerCase().replaceAll(" ", "–"));
  await expect(error).toHaveCount(0);
  await start.click();
  await expect(
    page.getByRole("heading", { name: "Las lecturas de Colibrí" }),
  ).toBeVisible();
  if (viewport) await page.setViewportSize(viewport);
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
  await expect(page).toHaveURL(/\/cuenta$/);
  await page.getByLabel("Correo de la persona adulta").fill(email);
  await page
    .getByLabel("Contraseña", { exact: true })
    .fill("frase de prueba solo local");
  await page.getByRole("button", { name: "Iniciar sesión" }).click();
  await expect(page).toHaveURL(/\/aula\?espacio=/);
  await page.goto(reportUrl);
  await expect(
    page.getByText("Resolvió la pregunta con pista", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText(/Solo hay una actividad terminada en la última semana/),
  ).toBeVisible();
  await page.getByRole("link", { name: "Plan y avance semanal" }).click();
  await expect(
    page.getByText("Terminó una actividad esta semana.", { exact: false }),
  ).toBeVisible();
  await page.getByText("Elegir una meta semanal").click();
  await page.getByLabel("Actividades para esta semana").selectOption("2");
  await page.getByRole("button", { name: "Guardar meta" }).click();
  await expect(page.getByText("Meta actualizada.")).toBeVisible();
  await page.getByText("Registrar lo observado al leer juntos").click();
  await page
    .locator("summary")
    .filter({ hasText: "Justificar una idea con el texto" })
    .click();
  await page
    .getByLabel("Qué observaste")
    .filter({ visible: true })
    .selectOption("independiente");
  await page
    .getByRole("button", { name: "Guardar observación" })
    .filter({ visible: true })
    .click();
  await expect(page.getByText("Observación actualizada.")).toBeVisible();
  await page.reload();
  await expect(
    page.getByText(/La meta acordada es 2 actividades/),
  ).toBeVisible();
  await expect(page.getByText(/Propongan otra interpretación/)).toBeVisible();
  await expect(
    page.getByRole("heading", {
      name: "A partir de la observación del adulto",
    }),
  ).toBeVisible();
  await expect(
    page.getByText(/Solo hay una actividad terminada en la última semana/),
  ).toBeVisible();
  for (const [skill, support, message] of [
    ["Escribir una explicación", "juntos", "Lo hizo con ayuda"],
    ["Revisar la ortografía", "en_proceso", "Sigue practicando"],
    ["Resolver y explicar un problema", "independiente", "Lo hizo por su cuenta"],
  ]) {
    const observation = page.getByRole("article", { name: skill, exact: true });
    await observation.getByText("Registrar esta semana").click();
    await observation.getByLabel("Qué observaste").selectOption(support);
    await observation.getByRole("button", { name: "Guardar observación" }).click();
    await expect(observation.locator("dd")).toHaveText(message);
  }
  await page.reload();
  await expect(
    page.getByRole("article", { name: "Resolver y explicar un problema" }).locator("dd"),
  ).toHaveText("Lo hizo por su cuenta");
  expect(uploads).toEqual([]);
  const csv = await page.request.get(exportUrl.href);
  expect(csv.status()).toBe(200);
  expect(csv.headers()["cache-control"]).toContain("no-store");
  expect(await csv.text()).toContain('"Colibrí","El puente del cuaderno"');
  await page.goto(reportUrl);
  await page
    .getByText("Privacidad y corrección del perfil", { exact: true })
    .click();
  await page.getByLabel("Alias corregido").fill("Copito");
  await page.getByRole("button", { name: "Guardar alias corregido" }).click();
  await expect(
    page.getByRole("heading", { name: "Progreso de Copito" }),
  ).toBeVisible();
  const recordUrl = await page
    .getByRole("link", { name: /Descargar expediente/ })
    .getAttribute("href");
  expect(recordUrl).toBeTruthy();
  const record = await page.request.get(recordUrl!);
  expect(record.status()).toBe(200);
  expect(record.headers()["cache-control"]).toContain("no-store");
  const data = await record.json();
  expect(data.profile.alias).toBe("Copito");
  expect(data.goals[0].target).toBe(2);
  expect(data.observations).toEqual(expect.arrayContaining([
    expect.objectContaining({ skill: "evidencia", support: "independiente" }),
    expect.objectContaining({ skill: "escritura", support: "juntos" }),
    expect.objectContaining({ skill: "ortografia", support: "en_proceso" }),
    expect.objectContaining({ skill: "problemas", support: "independiente" }),
  ]));
  await page.getByText("Gestionar perfil", { exact: true }).click();
  await page.getByRole("button", { name: "Archivar lector" }).click();
  await expect(
    page.getByRole("button", { name: "Reactivar lector" }),
  ).toBeVisible();
  await page.getByLabel(/Confirmo que quiero eliminar/).check();
  await page
    .getByRole("button", { name: "Eliminar perfil y progreso" })
    .click();
  await expect(
    page.getByRole("heading", { name: "Progreso de Copito" }),
  ).toHaveCount(0);
  expect((await page.request.get(recordUrl!)).status()).toBe(404);
  expect(
    (await page.context().cookies()).find(
      (c) => c.name === "leecontigo-estudiante",
    ),
  ).toBeUndefined();
});
