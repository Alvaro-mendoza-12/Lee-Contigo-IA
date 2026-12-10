import { expect, test, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { openAccount, grantPilot } from "./helpers/comercial";
import { addReader, getEntry, assignSample, answer } from "./helpers/aula";
import { samples, stages } from "../../lib/learning";

async function enter(page: Page, code: string, alias: string) {
  await page.goto("/aprender");
  await page.getByLabel("Código de estudiante").fill(code);
  await page.getByRole("button", { name: "Abrir mis lecturas" }).click();
  await expect(
    page.getByRole("heading", {
      name: `Las lecturas de ${alias}`,
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Mi camino de lectura" }),
  ).toBeVisible();
}
test("cada lector conserva su avatar, borrador, página del cuento y camino de actividades en su propio perfil", async ({
  page,
  browser,
  baseURL,
}) => {
  await openAccount(page, "taller-" + randomUUID() + "@example.invalid");
  await page.getByLabel("Nombre del espacio").fill("Club de papel");
  await page.getByLabel("Tipo de espacio").selectOption("family");
  await page.getByRole("button", { name: "Crear espacio" }).click();
  await grantPilot(page, 3);
  await page.getByRole("link", { name: "Abrir el aula de lectura" }).click();
  await expect(page).toHaveURL(/\/aula\?espacio=/);
  const aula = page.url();
  await addReader(page, "Nube", "fluidez");
  await addReader(page, "Pino", "inicial");
  await assignSample(page, "fluidez", "Nube · " + stages.fluidez.name);
  const a = await getEntry(page, "Nube");
  await page.goto(aula);
  const b = await getEntry(page, "Pino");
  const ctx = await browser.newContext({
    baseURL,
    viewport: { width: 375, height: 812 },
  });
  const child = await ctx.newPage();
  await child.addInitScript(() =>
    localStorage.setItem("tutorial-visto", "true"),
  );
  let generated = 0;
  const trail = child.getByRole("region", { name: "Mi camino de lectura" });
  child.on("request", (req) => {
    if (new URL(req.url()).pathname === "/api/crear") generated++;
  });
  try {
    await enter(child, a, "Nube");
    await child
      .getByRole("link", { name: "Taller de lectura y escritura" })
      .click();
    await expect(
      child.getByRole("heading", { name: "Agua para el huerto" }),
    ).toBeVisible();
    await expect(
      child.getByRole("heading", { name: "Qué observar al acompañar" }),
    ).toHaveCount(0);
    await child.goto("/aprender");
    await child.getByText("Elegir mi avatar", { exact: true }).click();
    await child.getByRole("button", { name: "Concha", exact: true }).click();
    await expect(
      trail.getByText("Avatar Concha", { exact: true }),
    ).toBeVisible();
    await child
      .getByRole("button", { name: "Terminadas", exact: true })
      .click();
    await expect(child.getByText(/Tu primera lectura terminada/)).toBeVisible();
    await child
      .getByRole("button", { name: "Pendientes", exact: true })
      .click();
    await expect(
      child.getByRole("link", { name: samples.fluidez.title, exact: true }),
    ).toBeVisible();
    await answer(child, samples.fluidez.choices[samples.fluidez.correct]);
    await expect(child.getByText("1 de 1 lectura terminada.")).toBeVisible();
    await child.getByRole("link", { name: /Escoger una portada/ }).click();
    const navigation = child.getByRole("navigation", {
      name: "Navegación principal",
    });
    await expect(
      navigation.getByRole("link", { name: "Mis lecturas" }),
    ).toBeVisible();
    await expect(
      navigation.getByRole("link", { name: "Acompañar" }),
    ).toHaveCount(0);
    await child.getByRole("button", { name: "Aventuras", exact: true }).click();
    await child.screenshot({
      path: test.info().outputPath("biblioteca-movil.png"),
      fullPage: true,
    });
    expect(
      await child.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(375);
    await expect(
      child.getByRole("region", { name: "Aventuras", exact: true }),
    ).toBeVisible();
    await child
      .getByRole("link", { name: "Inventar mi cuento con tres escenas" })
      .click();
    await child
      .getByRole("button", { name: "La tortuga", exact: true })
      .click();
    await child
      .getByRole("button", { name: "Elegir la siguiente escena" })
      .click();
    await child.getByRole("button", { name: "La carta", exact: true }).click();
    await child.getByRole("link", { name: "Mi espacio de lectura" }).click();
    await child.goto("/crear");
    await expect(
      child.getByRole("button", { name: "Nudo", exact: true }),
    ).toHaveAttribute("aria-pressed", "true");
    await expect(
      child.getByRole("button", { name: "La carta", exact: true }),
    ).toHaveAttribute("aria-pressed", "true");
    await expect(child.getByText("2 de 3 escenas elegidas.")).toBeVisible();
    await child
      .getByRole("button", { name: "Elegir la siguiente escena" })
      .click();
    await child.getByRole("button", { name: "Un jardín", exact: true }).click();
    await child.getByRole("button", { name: "Leer mi libro" }).click();
    await expect(child.getByText(/Una tortuga encontró/)).toBeVisible();
    await child.screenshot({
      path: test.info().outputPath("cuento-movil.png"),
      fullPage: true,
    });
    expect(
      await child.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(375);
    await child.getByRole("button", { name: "Página siguiente" }).click();
    await child.reload();
    await expect(
      child.getByText(/Junto al camino había una carta/),
    ).toBeVisible();
    await child.getByRole("button", { name: "Guardar mi libro" }).click();
    await expect(
      child.getByRole("status").filter({ hasText: "Guardaste tu libro" }),
    ).toBeVisible();
    await child.reload();
    await expect(
      child.getByRole("heading", { name: "El mapa de la estrella azul" }),
    ).toBeVisible();
    await expect(
      child.getByText(/Junto al camino había una carta/),
    ).toBeVisible();
    await child.getByRole("button", { name: "Editar mi cuento" }).click();
    await child.getByRole("button", { name: "El puente", exact: true }).click();
    await child.reload();
    await expect(
      child.getByRole("button", { name: "El puente", exact: true }),
    ).toHaveAttribute("aria-pressed", "true");
    await child.getByRole("button", { name: "Leer mi libro guardado" }).click();
    await expect(
      child.getByText(/Junto al camino había una carta/),
    ).toBeVisible();
    await child.getByRole("button", { name: "Retomar mi borrador" }).click();
    await expect(
      child.getByRole("button", { name: "El puente", exact: true }),
    ).toHaveAttribute("aria-pressed", "true");
    await child.getByText("Descartar borrador", { exact: true }).click();
    await child.getByRole("button", { name: "Confirmar descarte" }).click();
    await expect(
      child.getByText(/Junto al camino había una carta/),
    ).toBeVisible();
    const storyKey = await child.evaluate(() =>
      Object.keys(localStorage).find((name) =>
        name.startsWith("lee-contigo-mi-historia:"),
      ),
    );
    expect(storyKey).toBeTruthy();
    await child.evaluate((key) => {
      const { book } = JSON.parse(localStorage.getItem(key!)!);
      localStorage.setItem(
        key!,
        JSON.stringify({ picks: book.picks, until: book.until }),
      );
    }, storyKey);
    await child.reload();
    await expect(child.getByText(/Una tortuga encontró/)).toBeVisible();
    await child.evaluate(() => {
      const key = Object.keys(localStorage).find((name) =>
        name.startsWith("lee-contigo-mi-historia:"),
      );
      if (!key) throw new Error("Falta el cuento guardado");
      const record = JSON.parse(localStorage.getItem(key)!);
      localStorage.setItem(
        key,
        JSON.stringify({ ...record, until: Date.now() - 1000 }),
      );
    });
    await child.reload();
    await expect(
      child.getByText(/Tu libro anterior cumplió sus 7 días/),
    ).toBeVisible();
    await expect(
      child.getByRole("heading", { name: "Construye tu libro" }),
    ).toBeVisible();
    await child.reload();
    await expect(
      child.getByText(/Tu libro anterior cumplió sus 7 días/),
    ).toBeVisible();
    await child.goto("/aprender");
    await expect(
      child.getByRole("heading", { name: "Las lecturas de Nube", exact: true }),
    ).toBeVisible();
    await expect(
      trail.getByText("Avatar Concha", { exact: true }),
    ).toBeVisible();
    await child.getByRole("button", { name: "Salir de mi espacio" }).click();
    await enter(child, b, "Pino");
    await expect(
      trail.getByText("Avatar Brote", { exact: true }),
    ).toBeVisible();
    await child.goto("/crear");
    await expect(
      child.getByRole("heading", { name: "Construye tu libro" }),
    ).toBeVisible();
    await expect(child.getByText("0 de 3 escenas elegidas.")).toBeVisible();
    expect(generated).toBe(0);
  } finally {
    await ctx.close();
  }
});

test("la mesa visual adulta combina ideas, exige nueva revisión y explica el cupo sin generar gasto", async ({
  page,
}) => {
  await openAccount(page, "mesa-" + randomUUID() + "@example.invalid");
  await page.goto("/crear");
  await page
    .getByRole("button", { name: "La luciérnaga", exact: true })
    .click();
  await page.getByRole("button", { name: "Lugar", exact: true }).click();
  await page.getByRole("button", { name: "La playa", exact: true }).click();
  await page.getByRole("button", { name: "Aventura", exact: true }).click();
  await page
    .getByRole("button", { name: "Entregar una carta", exact: true })
    .click();
  await page.getByRole("button", { name: "Usar esta combinación" }).click();
  await page.screenshot({
    path: test.info().outputPath("taller-escritorio.png"),
    fullPage: true,
  });
  await expect(page.getByLabel("Mi idea", { exact: true })).toHaveValue(
    /luciérnaga pequeña llega a la playa.*carta/,
  );
  const reviewed = page.getByRole("checkbox", {
    name: /Un adulto revisó mi idea/,
  });
  await reviewed.check();
  await page
    .getByLabel("Mi idea", { exact: true })
    .fill("Una tortuga curiosa construye una cometa de papel con su amiga.");
  await expect(reviewed).not.toBeChecked();
  await page.route("**/api/crear", (r) =>
    r.fulfill({
      status: 429,
      json: {
        error: "Se alcanzó el cupo semanal.",
        quota: { used: 2, limit: 2, resetAt: Date.UTC(2027, 0, 4, 5) },
      },
    }),
  );
  await reviewed.check();
  await page
    .getByRole("button", { name: "Crear mi cuento", exact: true })
    .click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText(
    "cupo semanal",
  );
  await expect(page.getByText(/Se han usado 2 de 2 creaciones/)).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Gestionar uso con la cuenta adulta" }),
  ).toHaveAttribute("href", "/panel");
});
