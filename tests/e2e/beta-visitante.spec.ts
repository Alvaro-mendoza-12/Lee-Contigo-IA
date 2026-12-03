import { expect, test } from "@playwright/test";

test("una visita lee con pistas editoriales y necesita un adulto para activar proveedores", async ({
  request,
}) => {
  const story = { storyId: "luz-del-bosque", level: "paso" };
  const tutor = await request.post("/api/tutor", {
    data: { ...story, questionId: "q1", tier: 0 },
  });
  expect(tutor.ok()).toBe(true);
  expect(await tutor.json()).toMatchObject({
    source: "prepared",
    reason: "guest",
  });

  const help = await request.post("/api/lectura/ayuda", {
    data: {
      ...story,
      source: "catalogue",
      paragraph: 0,
      mode: "paragraph",
      stage: 0,
    },
  });
  const prepared = await help.json();
  expect(help.ok()).toBe(true);
  expect(prepared).toMatchObject({ source: "prepared", reason: "guest" });
  expect(prepared).not.toHaveProperty("audioAuthorization");

  const narration = await request.post("/api/narrar", {
    data: { ...story, source: "catalogue", paragraph: 0, start: 0, end: 5 },
  });
  expect(narration.status()).toBe(401);

  const create = await request.post("/api/crear", {
    data: {
      idea: "Una tortuga busca un faro",
      level: "paso",
      adultReviewed: true,
    },
  });
  expect(create.status()).toBe(401);
  const cover = await request.post("/api/crear/portada", {
    data: {
      artDescription: "Una tortuga verde frente a un faro azul.",
      adultReviewed: true,
    },
  });
  expect(cover.status()).toBe(401);
});
