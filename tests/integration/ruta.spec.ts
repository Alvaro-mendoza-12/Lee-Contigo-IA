import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { openAccount, grantPilot } from "./helpers/comercial";
import { addReader, getEntry, answer } from "./helpers/aula";
import { pathwayCatalog } from "../../servidor-cuentas/pathway-catalog.mjs";

test("la muestra protegida explica muestra inicial, refuerzo y desafío tras identificarse", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto("/muestra/ruta");
  await expect(page).toHaveURL(/\/cuenta(?:\?|$)/);
  await openAccount(page, "muestra-ruta-" + randomUUID() + "@example.invalid");
  await page.goto("/muestra/ruta");
  const next = page
    .locator("section")
    .filter({ has: page.getByRole("heading", { name: "Próxima práctica" }) });
  await expect(
    next.getByText(/Todavía no hay respuestas recientes/),
  ).toBeVisible();
  await page.getByRole("link", { name: "Dos lecturas con apoyo" }).click();
  await expect(
    next.getByRole("heading", { name: "Una línea en la tierra" }),
  ).toBeVisible();
  await expect(next.getByText("Qué observar en otro texto")).toBeVisible();
  await page.getByText("Ver preguntas y resultados", { exact: true }).click();
  await expect(
    page.getByText("¿Qué otra cosa haría un sensor parecido?", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText(/En dos días, con textos del mismo tipo/),
  ).toHaveCount(0);
  await page
    .getByRole("link", { name: "Dos respuestas al primer intento" })
    .click();
  await expect(
    next.getByRole("heading", { name: "El aviso de la puerta" }),
  ).toBeVisible();
  await page
    .getByRole("link", { name: "La misma habilidad en dos días" })
    .click();
  await expect(page.getByText(/Con pista → Al primer intento/)).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
  await page.goto("/aula/ruta?espacio=ficticio&perfil=ficticio");
  await expect(page.getByText(/Elige un lector a tu cargo/)).toBeVisible();
});

test("la familia ajusta su ruta, supervisa dos asignaciones y observa un desafío basado en las respuestas del estudiante", async ({
  page,
  browser,
  baseURL,
}) => {
  await openAccount(page, "ruta-" + randomUUID() + "@example.invalid");
  await page.getByLabel("Nombre del espacio").fill("Familia de ejemplo");
  await page.getByLabel("Tipo de espacio").selectOption("family");
  await page.getByRole("button", { name: "Crear espacio" }).click();
  await grantPilot(page, 3);
  await page.getByRole("link", { name: "Abrir el aula de lectura" }).click();
  await addReader(page, "Nube ejemplo", "fluidez");
  const code = await getEntry(page, "Nube ejemplo");
  await page
    .getByRole("link", { name: "Ruta individual y próxima lectura" })
    .click();
  await expect(
    page.getByRole("heading", { name: "La ruta de Nube ejemplo" }),
  ).toBeVisible();
  await page
    .getByText("Cambiar interés, objetivo y edad orientativa", { exact: true })
    .click();
  await page
    .getByLabel("Tema que despierta curiosidad")
    .selectOption("Tecnología");
  await page.getByLabel("Objetivo acordado").selectOption("vocabulario");
  await page.getByRole("button", { name: "Guardar preferencias" }).click();
  await expect(page.getByText(/Interés elegido: Tecnología/)).toBeVisible();
  await page
    .getByText("Anotar minutos de lectura compartida", { exact: true })
    .click();
  await page.getByLabel("Total observado").fill("15");
  await page.getByRole("button", { name: "Guardar tiempo observado" }).click();
  await expect(page.getByText("15 min", { exact: true })).toBeVisible();
  const next = page
    .locator("section")
    .filter({ has: page.getByRole("heading", { name: "Próxima práctica" }) });
  const history = page.locator("section").filter({
    has: page.getByRole("heading", { name: "Historial del lector" }),
  });
  const child = await browser.newPage({ baseURL });
  try {
    await child.goto("/aprender");
    await child.getByLabel("Código de estudiante").fill(code);
    await child.getByRole("button", { name: "Abrir mis lecturas" }).click();
    await expect(
      child.getByRole("heading", { name: "Las lecturas de Nube ejemplo" }),
    ).toBeVisible();
    for (const key of ["tinta-grabado", "papel-con-tiza"]) {
      const item = pathwayCatalog.find((a) => a.key === key)!;
      await next
        .getByText("Revisar «" + item.title + "»", { exact: true })
        .click();
      await next
        .getByRole("checkbox", { name: /He revisado la lectura original/ })
        .check();
      await next.getByRole("button", { name: "Confirmar asignación" }).click();
      await expect(
        history.getByText(item.title, { exact: true }),
      ).toBeVisible();
      await child.reload();
      await child
        .getByRole("link", { name: new RegExp(item.title) })
        .first()
        .click();
      await expect(
        child.getByRole("heading", { name: item.title, exact: true }),
      ).toBeVisible();
      await expect(child.getByText(item.word, { exact: true })).toHaveCount(0);
      await child.getByRole("button", { name: "Letra grande" }).click();
      await expect(
        child.getByRole("button", { name: "Letra grande" }),
      ).toHaveAttribute("aria-pressed", "true");
      await answer(child, item.choices[item.correct]);
      await expect(
        child.getByRole("heading", { name: "Ahora te toca crear" }),
      ).toBeVisible();
      const notebook = child.locator("details").filter({
        hasText: "Palabras que descubrí",
      });
      await expect(notebook.getByText(item.word, { exact: true })).toHaveCount(
        1,
      );
      await notebook
        .getByText("Palabras que descubrí", { exact: true })
        .click();
      await expect(
        notebook.getByText(item.word, { exact: true }),
      ).toBeVisible();
      await expect(
        notebook.getByText(item.meaning, { exact: true }),
      ).toBeVisible();
      await notebook
        .getByText("Palabras que descubrí", { exact: true })
        .click();
      await child.getByText("Una palabra para llevar · " + item.word).click();
      await expect(
        child
          .getByRole("complementary")
          .getByText(item.meaning, { exact: true }),
      ).toBeVisible();
      await page.reload();
    }
    await expect(
      next.getByRole("heading", { name: "El aviso de la puerta" }),
    ).toBeVisible();
    await expect(
      next.getByText(/Resolvió al primer intento las dos últimas/),
    ).toBeVisible();
    const recorded = history
      .getByRole("listitem")
      .filter({ hasText: "La huella de la hoja" });
    await recorded.getByText("Revisar respuestas", { exact: true }).click();
    await expect(
      recorded
        .locator("dl div")
        .filter({ hasText: "Primer intento" })
        .locator("dd"),
    ).toHaveText("Una huella que queda en el papel");
    // No external provider is enabled in this suite. The failure keeps the editorial collection available.
    await page
      .getByText("Preparar un borrador de actividad con IA", { exact: true })
      .click();
    await expect(
      page.getByRole("button", { name: "Generar borrador" }),
    ).toBeDisabled();
    await page.getByLabel("He revisado la idea que se enviará").check();
    await page.getByRole("button", { name: "Generar borrador" }).click();
    await expect(
      page.getByText(/No se pudo obtener un borrador revisado/),
    ).toBeVisible();
    const paragraph =
      "En el taller del barrio, dos amigas encontraron un mapa del huerto. Siguieron juntas la línea verde hasta la fuente.";
    const q = {
      prompt: "¿Qué siguieron las amigas para encontrar la fuente?",
      options: ["Una línea verde", "Un hilo rojo", "Una pared azul"],
      correctIndex: 0,
      evidenceParagraph: 0,
      evidenceQuote: "Siguieron juntas la línea verde hasta la fuente.",
      explanation:
        "El texto explica qué línea conecta el huerto con la fuente.",
      hints: [
        "Vuelve a leer la segunda frase del párrafo.",
        "Busca una palabra que indique un color.",
      ],
    };
    await page.route("**/api/crear", (route) => {
      const params = route.request().postDataJSON();
      expect(Object.keys(params).sort()).toEqual([
        "adultReviewed",
        "idea",
        "level",
      ]);
      expect(params.idea).not.toContain("Nube");
      return route.fulfill({
        json: {
          story: {
            title: "El mapa del huerto",
            subtitle: "Un paseo para encontrar la fuente",
            paragraphs: Array(6).fill(paragraph),
            artDescription:
              "Una fuente rodeada de piedras blancas en un huerto verde.",
            questions: [
              { ...q, skill: "localizar" },
              {
                ...q,
                prompt: "¿Por qué les sirvió el mapa del barrio?",
                skill: "inferir",
              },
              {
                ...q,
                prompt: "¿Qué idea resume mejor su paseo juntas?",
                skill: "idea_principal",
              },
            ],
          },
        },
      });
    });
    await page.getByRole("button", { name: "Generar borrador" }).click();
    await expect(page.getByLabel("Título revisado")).toHaveValue(
      "El mapa del huerto",
    );
    await page.getByLabel("Título revisado").fill("La ruta de la fuente");
    await page.getByLabel("He comprobado el contenido").check();
    await page
      .getByRole("button", { name: "Asignar borrador revisado" })
      .click();
    await expect(
      page.getByText("Lectura asignada.", { exact: true }),
    ).toBeVisible();
    await child.reload();
    await child
      .getByRole("link", { name: /La ruta de la fuente/ })
      .first()
      .click();
    await expect(
      child.getByRole("heading", { name: "La ruta de la fuente", exact: true }),
    ).toBeVisible();
    await page.getByLabel("Etapa del catálogo").selectOption("inicial");
    await page.getByLabel("Género o formato").selectOption("Debate");
    await page.getByRole("button", { name: "Filtrar actividades" }).click();
    await expect(
      page.getByText(/No hay lecturas con estos filtros/),
    ).toBeVisible();
  } finally {
    await child.close();
  }
});
