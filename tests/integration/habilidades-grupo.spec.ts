import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { randomUUID } from "node:crypto";
import { addReader, answer, getEntry } from "./helpers/aula";
import { grantPilot, openAccount } from "./helpers/comercial";
import { workshopTransfer } from "../../lib/literacy-workshop";

test("el grupo muestra la necesidad de refuerzo y recibe ejercicios según la etapa", async ({
  page,
  browser,
  baseURL,
}) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await openAccount(page, "habilidades-" + randomUUID() + "@example.invalid");
  await page.getByLabel("Nombre del espacio").fill("Escuela ficticia");
  await page.getByLabel("Tipo de espacio").selectOption("school");
  await page.getByRole("button", { name: "Crear espacio" }).click();
  await grantPilot(page, 25);
  await page.getByRole("link", { name: "Abrir el aula de lectura" }).click();
  await page.getByText("Crear grupo o curso", { exact: true }).click();
  await page.getByLabel("Nombre del grupo", { exact: true }).fill("Bosque");
  await page.getByLabel("Curso", { exact: true }).fill("Lectura");
  await page.getByRole("button", { name: "Guardar grupo" }).click();
  await addReader(page, "Nube ejemplo", "fluidez");
  await addReader(page, "Pino ejemplo", "inicial");
  const code = await getEntry(page, "Nube ejemplo");
  const route = await page
    .getByRole("link", { name: "Ruta individual y próxima lectura" })
    .getAttribute("href");
  expect(route).toBeTruthy();
  const group = page.getByRole("link", { name: "Ver habilidades de Bosque" });
  await group.click();
  await expect(
    page.getByRole("heading", { name: "Habilidades de Bosque" }),
  ).toBeVisible();
  const groupPage = page.url();
  const stage = page.getByRole("region", { name: "Leer con fluidez" });
  const vocab = stage.getByRole("article", { name: "Vocabulario en contexto" });
  await expect(
    vocab.locator("dl div").filter({ hasText: "Por observar" }),
  ).toContainText("1");
  const learner = await browser.newContext({
    baseURL,
    viewport: { width: 320, height: 720 },
  });
  try {
    const child = await learner.newPage();
    await child.goto("/aprender");
    await child.getByLabel("Código de estudiante").fill(code);
    await child.getByRole("button", { name: "Abrir mis lecturas" }).click();
    await expect(
      child.getByRole("heading", { name: "Las lecturas de Nube ejemplo" }),
    ).toBeVisible();
    await vocab
      .getByText("Elegir ejercicio de vocabulario en contexto", { exact: true })
      .click();
    const readings = [
      [
        "La huella de la hoja",
        "Una hoja que crece de nuevo",
        "Una huella que queda en el papel",
      ],
      [
        "El dibujo debajo del papel",
        "El color de la tiza",
        "Las partes que sobresalen",
      ],
    ];
    for (const [title] of readings) {
      const preview = vocab
        .locator("details")
        .filter({ has: page.getByText(`Revisar «${title}»`, { exact: true }) })
        .last();
      await preview.locator("summary").click();
      await expect(
        preview.getByText("1 lector de esta etapa recibirá el ejercicio."),
      ).toBeVisible();
      await preview
        .getByRole("checkbox", { name: "Revisé el ejercicio para este grupo." })
        .check();
      await preview.getByRole("button", { name: "Asignar al grupo" }).click();
      await expect(preview.getByRole("status")).toHaveText(
        "Ejercicio asignado a un lector.",
      );
    }
    await child.reload();
    const firstOpened = await child.locator("#titulo-actividad").innerText();
    const ordered = [...readings].sort(
      ([first], [second]) =>
        Number(second === firstOpened) - Number(first === firstOpened),
    );
    for (const [index, [title, wrong, correct]] of ordered.entries()) {
      if (index > 0)
        await child
          .getByRole("link", { name: `Leer «${title}»`, exact: true })
          .click();
      await expect(
        child.getByRole("heading", { name: title, exact: true }),
      ).toBeVisible();
      await answer(child, wrong);
      await expect(child.getByText(/Una pista para ti/)).toBeVisible();
      await expect(
        child.getByRole("heading", { name: "Volvamos al texto" }),
      ).toHaveCount(0);
      await answer(child, correct);
      await expect(child.getByText("¡Lo descubriste!")).toBeVisible();
      await expect(
        child.getByRole("heading", { name: title, exact: true }),
      ).toBeVisible();
      await expect(child).toHaveURL(
        /\/aprender\?actividad=.*#titulo-actividad$/,
      );
      const review = child.getByRole("complementary", {
        name: "Volvamos al texto",
      });
      await expect(review.getByText(correct, { exact: true })).toBeHidden();
      if (index === 0) {
        const posts: string[] = [];
        const watchPost = (request: import("@playwright/test").Request) => {
          if (request.method() === "POST") posts.push(request.url());
        };
        child.on("request", watchPost);
        await review
          .getByRole("button", { name: "Marcar una pista en el texto" })
          .click();
        const marks = child.getByRole("region", {
          name: "Elige una o dos frases",
        });
        const sentences = marks.getByRole("button");
        await expect(sentences.first()).toBeFocused();
        const excerpt = await sentences.first().innerText();
        await sentences.first().press("Enter");
        await sentences.nth(1).click();
        await expect(marks.getByRole("button", { pressed: true })).toHaveCount(
          2,
        );
        await expect(sentences.nth(2)).toBeDisabled();
        await sentences.nth(1).click();
        await expect(sentences.nth(2)).toBeEnabled();
        await marks
          .getByRole("link", { name: "Ir a explicar mi pista" })
          .click();
        await expect(review.getByRole("heading")).toBeFocused();
        await expect(review.getByLabel("Mis pistas")).toContainText(excerpt);
        await review.getByText("Escribir mi razón", { exact: true }).click();
        const draft = review.getByRole("textbox", { name: "Mi explicación" });
        await draft.fill("La frase me sirve para explicar la idea.");
        await expect(draft).toHaveValue(
          "La frase me sirve para explicar la idea.",
        );
        expect(posts).toEqual([]);
        child.off("request", watchPost);
        await child.reload();
        await expect(review.getByLabel("Mis pistas")).toHaveCount(0);
        await review.getByText("Escribir mi razón", { exact: true }).click();
        await expect(draft).toHaveValue("");
        expect(
          await child.evaluate(() => document.documentElement.scrollWidth),
        ).toBeLessThanOrEqual(320);
        expect(
          (await new AxeBuilder({ page: child }).analyze()).violations,
        ).toEqual([]);
      }
      await review
        .getByText("Ver un ejemplo de explicación", { exact: true })
        .click();
      await expect(review.getByText(correct, { exact: true })).toBeVisible();
    }
    await page.reload();
    await expect(
      vocab.locator("dl div").filter({ hasText: "Necesitaron apoyo" }),
    ).toContainText("1");
    await expect(
      vocab.getByText(/Relean la frase con la palabra/),
    ).toBeVisible();
    await stage
      .getByText("Escritura, ortografía y resolución de problemas", {
        exact: true,
      })
      .click();
    const workshop = stage
      .locator("details")
      .filter({
        has: page.getByText("Revisar «Los carteles de la feria»", {
          exact: true,
        }),
      })
      .last();
    await workshop.locator("summary").click();
    await workshop
      .getByRole("checkbox", { name: "Revisé el ejercicio para este grupo." })
      .check();
    await workshop.getByRole("button", { name: "Asignar al grupo" }).click();
    await expect(workshop.getByRole("status")).toHaveText(
      "Ejercicio asignado a un lector.",
    );
    await child.reload();
    await expect(
      child.getByRole("link", { name: /Los carteles de la feria/ }),
    ).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(320);
    const { violations } = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
      .analyze();
    expect(violations.map(({ id }) => id)).toEqual([]);
    await page.goto(route!);
    await expect(
      page.getByText("Lo que se repitió en 2 lecturas."),
    ).toBeVisible();
    await expect(
      page.getByText(/Tapen la palabra y lean lo que hay alrededor/),
    ).toBeVisible();
    const history = page.locator("section").filter({
      has: page.getByRole("heading", { name: "Historial del lector" }),
    });
    const row = history
      .getByRole("listitem")
      .filter({ hasText: "El dibujo debajo del papel" });
    await row.getByText("Revisar respuestas", { exact: true }).click();
    await expect(
      row.getByText("El color de la tiza", { exact: true }),
    ).toBeVisible();
    await expect(
      row.getByText("Después de la pista", { exact: true }),
    ).toBeVisible();
    await expect(row.getByText(/¿Cuáles se veían en el papel\?/)).toBeVisible();

    await page.goto(groupPage);
    await page.getByRole("link", { name: /Volver al aula/ }).click();
    await addReader(page, "Viento ejemplo", "fluidez");
    const secondCode = await getEntry(page, "Viento ejemplo");
    await group.click();
    await vocab
      .getByRole("link", {
        name: "Preparar un refuerzo de vocabulario en contexto",
      })
      .click();
    const focus = page.getByRole("region", {
      name: "Refuerzo de vocabulario en contexto",
    });
    await focus.getByText("Ver lectores y su evidencia").click();
    await expect(
      focus.getByRole("listitem").filter({ hasText: "Ruta de Nube ejemplo" }),
    ).toContainText("Necesitó apoyo en dos lecturas");
    await expect(
      focus.getByRole("listitem").filter({ hasText: "Ruta de Viento ejemplo" }),
    ).toContainText("Por observar");
    await expect(
      focus.getByRole("link", { name: "Ruta de Pino ejemplo" }),
    ).toHaveCount(0);
    await focus.getByRole("link", { name: /Una línea en la tierra/ }).click();
    await focus.getByText("Revisar «Una línea en la tierra»").click();
    const send = focus.getByRole("button", { name: "Asignar a la selección" });
    const confirmed = focus.getByRole("checkbox", {
      name: /Revisé el ejercicio/,
    });
    await confirmed.check();
    await send.click();
    await expect(focus.getByRole("status")).toHaveText(
      "Marca al menos un lector para enviar la lectura.",
    );
    await focus.getByRole("checkbox", { name: /Nube ejemplo/ }).check();
    await confirmed.check();
    await send.click();
    await expect(focus.getByRole("status")).toHaveText(
      "Ejercicio asignado a un lector.",
    );
    await expect(
      focus.getByRole("checkbox", { name: /Nube ejemplo/ }),
    ).toHaveCount(0);
    await expect(
      focus.getByRole("checkbox", { name: /Viento ejemplo/ }),
    ).not.toBeChecked();
    await child.reload();
    await child
      .getByRole("link", { name: "Leer «Una línea en la tierra»", exact: true })
      .click();
    await expect(
      child.getByRole("heading", { name: "Una línea en la tierra" }),
    ).toBeVisible();
    const vocabulary = child.getByRole("link", { name: "Practicar «surco»" });
    await expect(vocabulary).toHaveCount(0);
    await answer(child, "Una abertura alargada en la tierra");
    await vocabulary.click();
    await expect(
      child.getByRole("heading", { name: "Palabras con pistas" }),
    ).toBeVisible();
    await expect(child.getByText(/Busca cómo entender «surco»/)).toBeVisible();
    await answer(child, "La abertura es larga y estrecha.");
    await child.getByRole("button", { name: "Probar en otra frase" }).click();
    await answer(child, "Una línea hundida en la tierra.");
    await child.getByRole("button", { name: "Terminar práctica" }).click();
    const summary = child.getByRole("region", {
      name: "Una palabra para recordar",
    });
    await summary.getByRole("link", { name: "Volver a mi lectura" }).click();
    await expect(child).toHaveURL(/\/aprender\?actividad=.*#titulo-actividad$/);
    await expect(
      child.getByRole("heading", { name: "Una línea en la tierra" }),
    ).toBeVisible();

    const second = await browser.newPage({ baseURL });
    try {
      await second.goto("/aprender");
      await second.getByLabel("Código de estudiante").fill(secondCode);
      await second.getByRole("button", { name: "Abrir mis lecturas" }).click();
      await expect(
        second.getByRole("heading", { name: "Las lecturas de Viento ejemplo" }),
      ).toBeVisible();
      await expect(second.getByText("Una línea en la tierra")).toHaveCount(0);
    } finally {
      await second.close();
    }
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(320);
    const focusedA11y = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
      .analyze();
    expect(focusedA11y.violations.map(({ id }) => id)).toEqual([]);

    await child.getByRole("link", { name: /Los carteles de la feria/ }).click();
    for (const [
      index,
      question,
    ] of workshopTransfer.fluidez.questions.entries()) {
      await answer(child, question.choices[question.correct]);
      await child
        .getByRole("button", {
          name: index === 2 ? "Ir a escribir" : "Siguiente actividad",
        })
        .click();
    }
    await child.getByRole("button", { name: "Empezar a escribir" }).click();
    await child.getByRole("button", { name: "Revisar mi texto" }).click();
    await child.getByRole("button", { name: "Terminar práctica" }).click();
    await expect(
      child.getByRole("heading", { name: "Práctica terminada" }),
    ).toBeVisible();

    const week = new URL(route!, baseURL);
    week.pathname = "/aula/semana";
    await page.goto(week.href);
    await page.getByText(/^Registrar apoyo/).click();
    await page.getByLabel("Ortografía", { exact: true }).selectOption("juntos");
    await page.getByRole("button", { name: "Guardar observaciones" }).click();
    await expect(
      page.getByText("Observaciones de la práctica guardadas."),
    ).toBeVisible();
    await page.goto(groupPage);
    await stage
      .getByText("Escritura, ortografía y resolución de problemas", {
        exact: true,
      })
      .click();
    await workshop.locator("summary").first().click();
    await workshop.getByText("Ver apoyo observado en este texto").click();
    const spelling = workshop
      .getByRole("heading", { name: "Ortografía", exact: true })
      .locator("..");
    await expect(
      spelling.getByText("Con ayuda", { exact: true }).locator(".."),
    ).toContainText("1");
    await expect(
      spelling.getByText("Sin observar", { exact: true }).locator(".."),
    ).toContainText("0");
    await spelling
      .getByRole("link", { name: "Preparar refuerzo de ortografía" })
      .click();
    const workshopFocus = page.getByRole("region", {
      name: "Refuerzo de ortografía",
    });
    await expect(
      workshopFocus.getByRole("heading", { name: /Agua para el huerto/ }),
    ).toBeVisible();
    await expect(
      workshopFocus.getByRole("checkbox", { name: /Pino ejemplo/ }),
    ).toHaveCount(0);
    await expect(
      workshopFocus.getByRole("checkbox", {
        name: /Nube ejemplo.*Lo hizo con ayuda/,
      }),
    ).toBeVisible();
    await expect(
      workshopFocus.getByRole("checkbox", { name: /Viento ejemplo/ }),
    ).not.toBeChecked();
    await workshopFocus.getByRole("checkbox", { name: /Nube ejemplo/ }).check();
    await workshopFocus
      .getByRole("checkbox", { name: /Revisé el ejercicio/ })
      .check();
    await workshopFocus
      .getByRole("button", { name: "Asignar a la selección" })
      .click();
    await expect(workshopFocus.getByRole("status")).toHaveText(
      "Ejercicio asignado a un lector.",
    );
    await expect(
      workshopFocus.getByRole("checkbox", { name: /Nube ejemplo/ }),
    ).toHaveCount(0);
    await child.getByRole("link", { name: "Volver a mis lecturas" }).click();
    await expect(
      child.getByRole("link", { name: /Agua para el huerto/ }),
    ).toBeVisible();
    const noWorkshop = await browser.newPage({ baseURL });
    try {
      const adult = await page.context().newPage();
      await adult.goto(directoryForGroup(groupPage));
      const freshCode = await getEntry(adult, "Viento ejemplo");
      await adult.close();
      await noWorkshop.goto("/aprender");
      await noWorkshop.getByLabel("Código de estudiante").fill(freshCode);
      await noWorkshop
        .getByRole("button", { name: "Abrir mis lecturas" })
        .click();
      await expect(
        noWorkshop.getByRole("heading", {
          name: "Las lecturas de Viento ejemplo",
        }),
      ).toBeVisible();
      await expect(
        noWorkshop.getByRole("link", { name: /Agua para el huerto/ }),
      ).toHaveCount(0);

      await workshopFocus
        .getByRole("checkbox", { name: /Viento ejemplo/ })
        .check();
      await workshopFocus
        .getByRole("checkbox", { name: /Revisé el ejercicio/ })
        .check();
      const assignFinal = workshopFocus.getByRole("button", {
        name: "Asignar a la selección",
      });
      await assignFinal.click();
      await expect(assignFinal).toHaveCount(0);
      await expect(workshopFocus.getByRole("status")).toHaveText(
        "Ejercicio asignado a un lector.",
      );
      const completed = workshopFocus.getByText(
        "Todos los lectores de esta etapa ya tienen «Agua para el huerto».",
      );
      await expect(completed).toBeVisible();
      await noWorkshop.reload();
      await expect(
        noWorkshop.getByRole("link", { name: /Agua para el huerto/ }),
      ).toBeVisible();

      await page.reload();
      await expect(completed).toBeVisible();
      await workshopFocus
        .getByText("Consultar la evidencia de cada lector")
        .click();
      for (const alias of ["Nube ejemplo", "Viento ejemplo"]) {
        await expect(
          workshopFocus
            .getByRole("listitem")
            .filter({ hasText: `Plan de ${alias}` }),
        ).toContainText("Ya tiene «Agua para el huerto»");
      }
      await workshopFocus
        .getByRole("link", { name: "Plan de Viento ejemplo" })
        .click();
      await expect(page).toHaveURL(/\/aula\/semana\?[^#]+#practicas-taller$/);
      await expect(
        page.getByRole("heading", { name: "Prácticas del taller" }),
      ).toBeVisible();
      await expect(
        page
          .getByRole("region", { name: "Prácticas del taller" })
          .getByRole("listitem")
          .filter({ hasText: "Agua para el huerto" }),
      ).toContainText("Pendiente");
      await page.goBack();
      await expect(completed).toBeVisible();
    } finally {
      await noWorkshop.close();
    }
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(320);
    expect(
      (await new AxeBuilder({ page }).include("#refuerzo-taller").analyze())
        .violations,
    ).toEqual([]);
    await page
      .getByRole("link", { name: "Fichas para observar el aprendizaje" })
      .click();
    await expect(
      page.getByRole("heading", { name: "Observar el aprendizaje lector" }),
    ).toBeVisible();
    await page.getByRole("link", { name: "Volver al aula" }).click();
    await expect(
      page.getByRole("heading", { name: "Habilidades de Bosque" }),
    ).toBeVisible();
    await child.goto("/aula/piloto");
    await expect(child).toHaveURL(/\/aprender$/);
  } finally {
    await learner.close();
  }
});

function directoryForGroup(groupPage: string) {
  const url = new URL(groupPage);
  url.pathname = "/aula";
  return url.href;
}
