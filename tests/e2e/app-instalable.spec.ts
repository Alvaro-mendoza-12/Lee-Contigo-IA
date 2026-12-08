import { expect, test, type APIRequestContext } from "@playwright/test";

test("el manifiesto, los iconos y el service worker hacen instalable la app", async ({
  request,
}) => {
  const manifest = await request.get("/manifest.webmanifest");
  expect(manifest.status()).toBe(200);
  const data = await manifest.json();
  expect(data).toMatchObject({
    name: "LeeContigo IA",
    short_name: "LeeContigo",
    start_url: "/",
    display: "standalone",
    lang: "es",
  });
  expect(data.icons.map((icon: { purpose: string }) => icon.purpose)).toEqual(
    expect.arrayContaining(["any", "maskable"]),
  );
  for (const icon of data.icons) {
    const image = await request.get(icon.src);
    expect(image.status()).toBe(200);
    expect(image.headers()["content-type"]).toContain("image/png");
  }
  const worker = await request.get("/sw.js");
  expect(worker.status()).toBe(200);
  expect(worker.headers()["cache-control"]).toContain("no-store");
  expect(worker.headers()["content-type"]).toContain("javascript");
  const html = await (await request.get("/")).text();
  expect(html).toContain('rel="manifest"');
  expect(html).toContain('name="theme-color" content="#245b48"');
  expect(html).toContain('rel="apple-touch-icon"');
});

test.describe("sin conexión", () => {
  test.use({ serviceWorkers: "allow" });

  test("muestra una página amable y no guarda páginas ni datos privados", async ({
    page,
    context,
  }) => {
    await page.goto("/");
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
    await page.reload();
    await expect
      .poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller)))
      .toBe(true);
    await page.goto("/planes");
    const stored = await page.evaluate(async () => {
      const paths: string[] = [];
      for (const name of await caches.keys())
        for (const request of await (await caches.open(name)).keys())
          paths.push(new URL(request.url).pathname);
      return paths;
    });
    expect(stored).toContain("/offline.html");
    const publicAsset = /^\/(_next\/static|icons|images|characters)\//;
    expect(
      stored.filter((path) => path !== "/offline.html" && !publicAsset.test(path)),
    ).toEqual([]);

    // setOffline does not reach the worker's own fetches in Chromium; a
    // context route does, so the page request fails like a dropped connection.
    await context.route(
      (url) => url.pathname === "/biblioteca",
      (route) => route.abort("internetdisconnected"),
    );
    await context.setOffline(true);
    await page.goto("/biblioteca");
    await expect(page.getByRole("heading", { name: "Estás sin conexión" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Intentar de nuevo" })).toBeVisible();
    await context.setOffline(false);
  });
});

async function share(request: APIRequestContext, path: string) {
  const html = await (await request.get(path)).text();
  const property = (name: string) =>
    html.match(new RegExp(`<meta property="${name}" content="([^"]*)"`))?.[1];
  return {
    title: property("og:title"),
    image: property("og:image"),
    card: html.match(/<meta name="twitter:card" content="([^"]*)"/)?.[1],
  };
}

test("cada enlace compartido muestra su propia tarjeta, también cada cuento", async ({
  request,
}) => {
  const home = await share(request, "/");
  expect(home.title).toBe("LeeContigo IA · Un mundo en cada historia");
  expect(home.card).toBe("summary_large_image");
  const story = await share(request, "/leer/luz-del-bosque");
  expect(story.title).toBe("Una luz en el bosque");
  expect(story.image).toContain("/leer/luz-del-bosque/opengraph-image");
  const plans = await share(request, "/planes");
  expect(plans.title).toBe("Planes de lectura para familias y colegios");
  expect(plans.image).toContain("/planes/opengraph-image");
  for (const image of [home.image, story.image, plans.image]) {
    expect(image).toBeTruthy();
    const url = new URL(image!);
    const response = await request.get(url.pathname + url.search);
    expect(response.status()).toBe(200);
    expect(response.headers()["content-type"]).toContain("image/png");
  }
});

test("una dirección que no existe muestra el 404 de Luma con caminos para seguir", async ({
  page,
}) => {
  const response = await page.goto("/esta-pagina-no-existe");
  expect(response?.status()).toBe(404);
  await expect(page).toHaveTitle("Página no encontrada · LeeContigo IA");
  await expect(
    page.getByRole("heading", { name: /Luma buscó por todo el bosque/ }),
  ).toBeVisible();
  for (const name of ["Ir a los cuentos", "Volver al inicio", "Buscar ayuda"])
    await expect(page.getByRole("main").getByRole("link", { name })).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
  ).toBe(true);
});
