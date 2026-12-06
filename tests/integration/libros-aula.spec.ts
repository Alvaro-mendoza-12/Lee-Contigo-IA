import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { addReader, getEntry, openMaterials } from "./helpers/aula";
import { grantPilot, openAccount } from "./helpers/comercial";
import { handoutPdf } from "./helpers/pdf";

test("el colegio importa un cuento y el lector lo termina como libro sin pregunta", async ({
  page,
  browser,
  baseURL,
}) => {
  const group = "Aula del bosque";
  const alias = "Brote de prueba";
  const title = "Luna y el puente";
  await openAccount(page, "libro-aula-" + randomUUID() + "@example.test");
  await page.getByLabel("Nombre del espacio").fill("Colegio de ensayo");
  await page.getByLabel("Tipo de espacio").selectOption("school");
  await page.getByRole("button", { name: "Crear espacio" }).click();
  await grantPilot(page, 3);
  await page.getByRole("link", { name: "Abrir el aula de lectura" }).click();
  await page.getByText("Crear grupo o curso", { exact: true }).click();
  await page.getByLabel("Nombre del grupo", { exact: true }).fill(group);
  await page.getByLabel("Curso", { exact: true }).fill("Comprensión");
  await page.getByRole("button", { name: "Guardar grupo" }).click();
  await expect(
    page.getByRole("link", { name: "Ver habilidades de " + group }),
  ).toBeVisible();
  await addReader(page, alias, "inicial");
  const room = page.url();
  await openMaterials(page);

  const editor = page.locator("#preparar");
  await editor.getByLabel("Material de partida").selectOption("book");
  await expect(editor.getByLabel("Pregunta sobre la lectura")).toHaveCount(0);
  await editor.getByLabel("Título del libro").fill(title);

  await editor.getByText("Importar un cuento en PDF", { exact: true }).click();
  await editor.getByLabel("Elegir PDF en este dispositivo").setInputFiles({
    name: "ensayo.pdf",
    mimeType: "application/pdf",
    buffer: handoutPdf(),
  });
  await editor
    .getByRole("button", { name: "Extraer el texto del cuento" })
    .click();
  await expect(editor.getByLabel("Texto extraído del cuento")).toHaveValue(
    "Luna descubre un puente de ramas.",
  );
  await editor
    .getByRole("button", { name: "Usar este texto en el libro" })
    .click();
  await expect(
    editor.getByRole("textbox", { name: "Texto del cuento", exact: true }),
  ).toHaveValue("Luna descubre un puente de ramas.");
  await expect(
    editor.getByText("El libro tiene 1 página de lectura."),
  ).toBeVisible();

  const prior = "La tortuga escucha el río. ".repeat(35).trim();
  const passage = prior + "\n\nAl final, una estrella alumbró el regreso.";
  await editor.getByLabel("Importar un archivo .txt").setInputFiles({
    name: "muy-largo.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("El río corre. ".repeat(800)),
  });
  await expect(editor.getByText(/páginas. Acórtalo a 15/)).toBeVisible();
  await expect(
    editor.getByRole("button", { name: "Guardar libro" }),
  ).toBeDisabled();
  await editor.getByLabel("Importar un archivo .txt").setInputFiles({
    name: "ensayo.txt",
    mimeType: "text/plain",
    buffer: Buffer.from(passage),
  });
  await expect(
    editor.getByRole("textbox", { name: "Texto del cuento", exact: true }),
  ).toHaveValue(passage);
  await expect(
    editor.getByText("El libro tiene 2 páginas de lectura."),
  ).toBeVisible();
  await editor.getByText("Vista previa del libro", { exact: true }).click();
  const preview = editor.getByRole("region", {
    name: "Libro de aula «" + title + "»",
  });
  await preview.getByRole("button", { name: "Página siguiente" }).click();
  await expect(
    preview.getByText(/Al final, una estrella alumbró el regreso/),
  ).toBeVisible();

  await editor
    .getByLabel("Para quién")
    .selectOption({ label: "Grupo completo · " + group });
  await editor
    .getByRole("checkbox", { name: /Es material de LeeContigo/ })
    .check();
  await editor.getByRole("button", { name: "Asignar libro" }).click();
  await expect(
    editor.getByText(
      "Libro asignado. Ya aparece en las lecturas de los destinatarios.",
    ),
  ).toBeVisible();
  await expect(
    page.locator("#materiales").getByRole("link", { name: title }),
  ).toBeVisible();

  const code = await getEntry(page, alias);
  const reader = await browser.newPage({
    baseURL,
    viewport: { width: 320, height: 720 },
  });
  try {
    await reader.goto("/aprender");
    await reader.getByLabel("Código de estudiante").fill(code);
    await reader.getByRole("button", { name: "Abrir mis lecturas" }).click();
    await expect(
      reader.getByRole("heading", { name: title, exact: true }),
    ).toBeVisible();
    await reader.getByRole("button", { name: "Libros de mi aula" }).click();
    await expect(
      reader.getByRole("link", { name: title, exact: true }),
    ).toBeVisible();
    const book = reader.getByRole("region", {
      name: "Libro de aula «" + title + "»",
    });
    await expect(
      book.getByRole("region", { name: "Página 1 de 2" }),
    ).toBeVisible();
    await expect(
      book.getByRole("button", { name: "Terminé de leer" }),
    ).toHaveCount(0);
    await book.getByRole("button", { name: "Página siguiente" }).click();
    await expect(
      book.getByText(/Al final, una estrella alumbró el regreso/),
    ).toBeVisible();
    await reader.reload();
    await expect(
      book.getByRole("region", { name: "Página 2 de 2" }),
    ).toBeVisible();
    await book
      .getByRole("button", { name: "Aumentar tamaño de letra" })
      .click();
    expect(
      await reader.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(320);
    await book.getByRole("button", { name: "Terminé de leer" }).click();
    await expect(
      reader.getByText("Lectura terminada", { exact: true }),
    ).toBeVisible();
    await expect(reader.getByText("1 de 1 lectura terminada.")).toBeVisible();
    await expect(reader.getByText("Tu avance quedó guardado.")).toBeVisible();
    await reader
      .getByRole("link", { name: "Ver mis lecturas terminadas" })
      .click();
    await expect(
      reader.getByRole("button", { name: "Terminadas", exact: true }),
    ).toHaveAttribute("aria-pressed", "true");
    const finished = reader
      .getByRole("listitem")
      .filter({ has: reader.getByRole("link", { name: title, exact: true }) });
    await expect(finished.getByText("Libro terminado")).toBeVisible();
    await finished.getByRole("link", { name: title }).click();
    await expect(
      book.getByRole("region", { name: "Página 2 de 2" }),
    ).toBeVisible();
    await expect(
      reader.getByRole("button", { name: "Comprobar mi respuesta" }),
    ).toHaveCount(0);
  } finally {
    await reader.close();
  }
  await page.goto(room);
  const groupProgress = page
    .getByRole("list", { name: "Avance por grupo" })
    .getByRole("listitem")
    .filter({ hasText: group });
  await expect(
    groupProgress.getByText("1 de 1", { exact: true }),
  ).toBeVisible();
  await expect(
    groupProgress
      .getByText("Actividades para conversar")
      .locator("..")
      .locator("dd"),
  ).toHaveText("0");
  await page.getByRole("link", { name: "Ver progreso de " + alias }).click();
  await expect(
    page.getByText("Libro terminado", { exact: true }),
  ).toBeVisible();
});
