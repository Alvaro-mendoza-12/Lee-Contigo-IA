import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { openMaterials } from "./helpers/aula";
import { openAccount, grantPilot } from "./helpers/comercial";

test("abrir el material recién guardado con un filtro activo, asignarlo y retirarlo de una pantalla infantil abierta", async ({
  page,
  browser,
}) => {
  const title = "Árbol del patio";
  await openAccount(page, "biblioteca-" + randomUUID() + "@example.test");
  await page.getByLabel("Nombre del espacio").fill("Familia del patio");
  await page.getByLabel("Tipo de espacio").selectOption("family");
  await page.getByRole("button", { name: "Crear espacio" }).click();
  await expect(page).toHaveURL(/[?&]espacio=/);
  await grantPilot(page, 3);
  await page.getByRole("link", { name: "Abrir el aula de lectura" }).click();
  await openMaterials(page);
  const editor = page.locator("#preparar");
  const library = page.locator("#materiales");
  await editor.getByLabel("Material de partida").selectOption("inicial");
  await editor.getByLabel("Título del material").fill("La nube del jardín");
  await editor
    .getByRole("checkbox", { name: /Es material de LeeContigo/ })
    .check();
  await editor.getByRole("button", { name: "Guardar material" }).click();
  const firstMaterial = library.getByRole("link", {
    name: "La nube del jardín",
  });
  await expect(firstMaterial).toBeVisible();
  const firstMaterialHref = (await firstMaterial.getAttribute("href")) ?? "";
  const savedMaterial = editor.getByRole("link", {
    name: "Abrir material guardado",
  });
  await expect(savedMaterial).toHaveAttribute("href", firstMaterialHref);
  await library.getByLabel("Buscar por título").fill("arbol");
  await library.getByLabel("Filtrar por etapa").selectOption("inicial");
  await editor.getByLabel("Material de partida").selectOption("fluidez");
  await editor.getByLabel("Título del material").fill(title);
  await editor
    .getByRole("checkbox", { name: /Es material de LeeContigo/ })
    .check();
  await editor.getByRole("button", { name: "Guardar material" }).click();
  await expect(
    editor.getByText("Material guardado en la biblioteca."),
  ).toBeVisible();
  await expect(savedMaterial).not.toHaveAttribute("href", firstMaterialHref);
  await expect(library.getByText("0 materiales disponibles")).toBeVisible();
  await savedMaterial.click();
  const material = page.locator("#material-elegido");
  await expect(material.getByRole("heading", { name: title })).toBeVisible();
  const materialUrl = page.url();
  await library.getByLabel("Buscar por título").fill("arbol");
  await library.getByLabel("Filtrar por etapa").selectOption("fluidez");
  await expect(library.getByRole("link", { name: title })).toBeVisible();
  await material.getByText("Revisar texto, pregunta y pista").click();
  await expect(
    material.getByText(/Un camino por donde pasar \(respuesta correcta\)/),
  ).toBeVisible();
  await page
    .getByRole("link", { name: "Crear el primer lector ficticio" })
    .click();
  await page.getByLabel("Alias del lector").fill("Tucán");
  await page.getByLabel(/Este lector es ficticio/).check();
  await page.getByRole("button", { name: "Guardar lector" }).click();
  await expect(
    material.getByLabel("Destinatario de esta asignación"),
  ).toBeVisible();
  await material.getByRole("checkbox", { name: /Tengo permiso/ }).check();
  await material.getByRole("button", { name: "Asignar este material" }).click();
  await expect(material.getByText("Lectura asignada.")).toBeVisible();
  await material.getByRole("checkbox", { name: /Tengo permiso/ }).check();
  await material.getByRole("button", { name: "Asignar este material" }).click();
  await expect(
    material.getByText("Los lectores elegidos ya tenían esta actividad."),
  ).toBeVisible();
  await page.getByRole("link", { name: "Ver progreso de Tucán" }).click();
  await page
    .getByRole("button", { name: "Crear código de estudiante" })
    .click();
  const code = await page
    .locator("strong")
    .filter({ hasText: /^[0-9A-F]{4}( [0-9A-F]{4}){3}$/ })
    .innerText();
  const studentContext = await browser.newContext();
  try {
    const child = await studentContext.newPage();
    await child.goto(new URL("/aprender", page.url()).href);
    await child.getByLabel("Código de estudiante").fill(code);
    await child.getByRole("button", { name: "Abrir mis lecturas" }).click();
    const activityLink = child.getByRole("link", { name: title, exact: true });
    await expect(activityLink).toHaveCount(1);
    await activityLink.click();
    await expect(child).toHaveURL(/[?&]actividad=/);
    const activityUrl = child.url();
    await expect(child.getByText(/^Al salir del huerto/)).toBeVisible();
    await page.goto(materialUrl);
    await material.getByText("Retirar material de circulación").click();
    await material
      .getByRole("checkbox", { name: /Quiero retirar este material/ })
      .check();
    await material.getByRole("button", { name: "Confirmar retirada" }).click();
    await expect(
      page.getByText("Ese material ya no está disponible para tu cuenta."),
    ).toBeVisible();
    await child.bringToFront();
    await expect(
      child.getByRole("heading", { name: "Esta lectura no está disponible" }),
    ).toBeVisible({ timeout: 25_000 });
    await child.goto(activityUrl);
    await expect(child.getByText(/^Al salir del huerto/)).toHaveCount(0);
    await child.getByRole("link", { name: "Volver a mis lecturas" }).click();
    const trail = child.getByRole("region", { name: "Mi camino de lectura" });
    await expect(
      trail.getByText(/Aquí aparecerá la primera actividad/),
    ).toBeVisible();
    await expect(
      trail.getByRole("link", { name: title, exact: true }),
    ).toHaveCount(0);
    await trail.getByRole("link", { name: "Herramientas de lectura" }).click();
    await expect(
      child.getByRole("heading", { name: "Tiempo para leer" }),
    ).toBeVisible();
    await expect(child.locator('[data-reading-kind="student"]')).toBeVisible();
    await child.getByRole("link", { name: "Empezar", exact: true }).click();
    await expect(
      child.getByRole("heading", { name: "Elige un cuento" }),
    ).toBeVisible();
    await expect(child.getByRole("timer")).toHaveCount(0);
    await child.getByRole("link", { name: /^Leer / }).first().click();
    await expect(child.getByRole("timer")).toBeVisible();
    await expect(child.locator('[data-reading-kind="student"]')).toBeVisible();
  } finally {
    await studentContext.close();
  }
});
