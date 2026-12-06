import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { answer, addReader, getEntry } from "./helpers/aula";
import { grantPilot, openAccount } from "./helpers/comercial";

test("un lector nuevo entiende el contexto y encuentra el siguiente paso en las herramientas", async ({
  page,
  browser,
  baseURL,
}) => {
  const alias = "Lector Sauce";
  await openAccount(page, `herramientas-${randomUUID()}@example.invalid`);
  await page.getByLabel("Nombre del espacio").fill("Familia de ensayo");
  await page.getByLabel("Tipo de espacio").selectOption("family");
  await page.getByRole("button", { name: "Crear espacio" }).click();
  await grantPilot(page, 3);
  await page.getByRole("link", { name: "Abrir el aula de lectura" }).click();
  await addReader(page, alias, "inicial");
  const code = await getEntry(page, alias);

  const context = await browser.newContext({
    baseURL,
    viewport: { width: 320, height: 720 },
  });
  try {
    const child = await context.newPage();
    await child.goto("/aprender");
    await child.getByLabel("Código de estudiante").fill(code);
    await child.getByRole("button", { name: "Abrir mis lecturas" }).click();
    await expect(child.getByRole("heading", { name: `Las lecturas de ${alias}` })).toBeVisible();
    const navigation = child.getByRole("navigation", {
      name: "Navegación principal",
    });
    await expect(navigation.getByRole("link")).toHaveText([
      "Mis lecturas",
      "Cuentos",
      "Crear",
      "Herramientas",
    ]);
    await expect(
      child.getByRole("banner").getByRole("link", { name: "Mi perfil" }),
    ).toBeVisible();
    const tools = navigation.getByRole("link", {
      name: "Herramientas",
      exact: true,
    });
    await tools.click();
    await expect(tools).toHaveAttribute("aria-current", "page");

    const conversation = child.getByRole("region", { name: "Hablemos del cuento" });
    await expect(conversation.getByText(/La portada muestra una planta/)).toBeVisible();
    await conversation.getByRole("button", { name: "Pasar a Durante" }).click();
    await expect(conversation.getByText(/Pasaron varios días/)).toBeVisible();
    await expect(conversation.getByText("¿Qué detalle te ayuda a entender lo que pasó?")).toBeFocused();
    await conversation.getByRole("button", { name: "Pasar a Después" }).click();
    await expect(conversation.getByText(/Al principio… Luego… Al final…/)).toBeVisible();
    await expect(conversation.getByRole("link", { name: "Elegir otro cuento" }))
      .toHaveAttribute("href", "/biblioteca#cuentos");
    await conversation.getByRole("link", { name: "Leer el cuento del ejemplo" }).click();
    await expect(child.getByRole("heading", { name: "La semilla viajera" })).toBeVisible();
    await child.getByRole("link", { name: "Volver a conversar" }).click();
    await expect(conversation.getByRole("button", { name: "Después", exact: true }))
      .toHaveAttribute("aria-pressed", "true");

    await child.getByRole("link", { name: "Palabras con pistas" }).click();
    await expect(child.getByText(/Sara alza su sombrero/).first()).toBeVisible();
    await child.getByRole("link", { name: "Ir a la pregunta" }).click();
    await expect(child.getByRole("heading", { name: "Encuentra la pista" })).toBeFocused();
    await answer(child, "Se pone a dormir.");
    await expect(child.getByText(/Fíjate en lo que hace con el sombrero/)).toBeVisible();
    await answer(child, "Dice hola con un gesto.");
    await child.getByRole("button", { name: "Probar en otra frase" }).click();
    await expect(child.getByText("Al llegar, Ivo levanta la mano y sonríe a Luz.")).toBeVisible();
    await answer(child, "Saludó a Luz.");
    await child.getByRole("button", { name: "Terminar práctica" }).click();
    await child.getByRole("link", { name: "Volver a herramientas" }).click();

    await child.getByRole("link", { name: "Palabras que suenan igual" }).click();
    await expect(child.getByText(/Vera acaba de llegar a la playa/)).toBeVisible();
    await child.getByRole("button", { name: "hola", exact: true }).click();
    await child.getByRole("button", { name: "Comprobar" }).click();
    await child.getByRole("button", { name: "Siguiente frase" }).click();
    await child.getByRole("button", { name: "ola", exact: true }).click();
    await child.getByRole("button", { name: "Comprobar" }).click();
    await child.getByRole("button", { name: "Escribir mi propia frase" }).click();
    await child.getByRole("link", { name: "Siguiente escena · La bandera" }).click();
    await expect(child.getByText(/Hoy izaron la bandera/)).toBeVisible();
    await child.getByRole("link", { name: "Herramientas de lectura" }).click();

    await child.getByRole("link", { name: "Taller de lectura y escritura" }).click();
    await expect(child.getByText(/Ana lleva seis semillas al patio/)).toBeVisible();
    await child.getByRole("link", { name: "Ir a la actividad" }).click();
    await child.getByRole("link", { name: "Volver al texto" }).click();
    await expect(child.locator("#texto-taller")).toBeFocused();
    await answer(child, "Trajo dos vasos.");
    await child.getByRole("button", { name: "Siguiente actividad" }).click();
    await answer(child, "Sol");
    await child.getByRole("button", { name: "Siguiente actividad" }).click();
    await child.getByText("Dibujar los datos", { exact: true }).click();
    for (let index = 1; index <= 4; index += 1) {
      await child.getByRole("button", { name: `Semilla ${index}` }).click();
    }
    await child.getByRole("button", { name: "Revisar las marcas" }).click();
    await expect(child.getByText(/Tu dibujo coincide con el texto/)).toBeVisible();
    await answer(child, "Dos vasos.");
    await child.getByRole("button", { name: "Ir a escribir" }).click();
    await child.getByRole("button", { name: "Empezar a escribir" }).click();
    await child.getByRole("button", { name: "Revisar mi texto" }).click();
    await child.getByRole("button", { name: "Terminar práctica" }).click();
    await expect(child.getByRole("heading", { name: "Práctica terminada" })).toBeFocused();
    await child.getByRole("link", { name: "Leer el siguiente texto" }).click();
    await expect(child).toHaveURL(/texto=nuevo$/);
    await expect(child.locator('[data-reading-kind="student"]')).toBeVisible();
    expect(await child.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  } finally {
    await context.close();
  }
});
