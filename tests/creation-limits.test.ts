import { test } from "node:test";
import assert from "node:assert/strict";
import { createCreationLimiter } from "../lib/creation-limits.ts";

test("permite cinco creaciones por cuenta y bloquea la sexta en una ventana móvil", () => {
  const limiter = createCreationLimiter();
  const adult = "adulto-uno";
  for (let i = 0; i < 5; i++)
    assert.equal(limiter.reserve(adult, 1000 + i * 1000).allowed, true);
  assert.deepEqual(limiter.reserve(adult, 6000), {
    allowed: false,
    retryAfter: 55,
  });
  assert.equal(limiter.reserve("adulto-dos", 6000).allowed, true);
  // Exactly the oldest slot expires, rather than opening a new bucket of five.
  assert.equal(limiter.reserve(adult, 61_000).allowed, true);
  assert.deepEqual(limiter.reserve(adult, 61_000), {
    allowed: false,
    retryAfter: 1,
  });
  assert.equal(limiter.reserve(adult, 62_000).allowed, true);
});

test("un fallo libera su reserva una sola vez y no libera creaciones posteriores", () => {
  const limiter = createCreationLimiter();
  const adult = "adulto-uno";
  const attempt = limiter.reserve(adult, 0);
  assert.equal(attempt.allowed, true);
  if (!attempt.allowed) throw new Error("Expected reservation");
  attempt.release();
  attempt.release();
  for (let i = 0; i < 5; i++)
    assert.equal(limiter.reserve(adult, 500).allowed, true);
  assert.equal(limiter.reserve(adult, 500).allowed, false);
  for (let i = 0; i < 5; i++)
    assert.equal(limiter.reserve(adult, 60_500).allowed, true);
  attempt.release();
  assert.equal(limiter.reserve(adult, 60_500).allowed, false);
});
