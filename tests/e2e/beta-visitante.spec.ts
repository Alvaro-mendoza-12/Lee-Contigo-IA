import { expect, test } from "@playwright/test";
test.use({ storageState: { cookies: [], origins: [] } });

test("una visita debe iniciar sesión para acceder a herramientas de lectura", async ({
  request,
}) => {
  const story = { storyId: "luz-del-bosque", level: "paso" };
  const anonymous = await request.storageState();
  expect(anonymous.cookies).toHaveLength(0);
  const tutor = await request.post("/api/tutor", {
    data: { ...story, questionId: "q1", tier: 0 },
  });
  expect(tutor.status()).toBe(401);

  const help = await request.post("/api/lectura/ayuda", {
    data: {
      ...story,
      source: "catalogue",
      paragraph: 0,
      mode: "paragraph",
      stage: 0,
    },
  });
  expect(help.status()).toBe(401);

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
