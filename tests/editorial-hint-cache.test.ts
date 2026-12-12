import assert from "node:assert/strict";
import { test } from "node:test";
import { createEditorialHintCache } from "../lib/editorial-hint-cache.ts";

test("identical concurrent editorial requests share one generation", async () => {
  const cache = createEditorialHintCache<string>({ ttlMs: 100, maxEntries: 5 });
  const generated = Promise.withResolvers<string>();
  let calls = 0;
  const load = () => {
    calls++;
    return generated.promise;
  };
  const first = cache.load("cuento:pregunta:1", load);
  const second = cache.load("cuento:pregunta:1", load);
  assert.equal(first, second);
  assert.equal(cache.get("cuento:pregunta:1"), null);
  generated.resolve("Vuelve al cuento");
  assert.deepEqual(await Promise.all([first, second]), [
    "Vuelve al cuento",
    "Vuelve al cuento",
  ]);
  assert.equal(await cache.load("cuento:pregunta:1", load), "Vuelve al cuento");
  assert.equal(calls, 1);
});

test("expired and oldest entries can be loaded again, while failures are never saved", async () => {
  let now = 0;
  const cache = createEditorialHintCache<string>({
    ttlMs: 100,
    maxEntries: 2,
    now: () => now,
  });
  assert.equal(await cache.load("primera", async () => null), null);
  await assert.rejects(
    cache.load("primera", async () => {
      throw new Error("Proveedor ocupado");
    }),
  );
  assert.equal(await cache.load("primera", async () => "uno"), "uno");
  assert.equal(await cache.load("segunda", async () => "dos"), "dos");
  assert.equal(await cache.load("tercera", async () => "tres"), "tres");
  assert.equal(cache.get("primera"), null);
  assert.equal(cache.get("segunda"), "dos");
  now = 100;
  assert.equal(cache.get("segunda"), null);
  assert.equal(
    await cache.load("segunda", async () => "actualizada"),
    "actualizada",
  );
});
