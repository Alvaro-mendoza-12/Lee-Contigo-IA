import { test } from "node:test";
import assert from "node:assert/strict";
import {
  compareObservedSupport,
  nextFollowUpPractice,
} from "../lib/follow-up-observation.ts";

test("compara únicamente dos observaciones del mismo criterio", () => {
  assert.equal(
    compareObservedSupport("juntos", "independiente"),
    "Necesitó menos apoyo",
  );
  assert.equal(
    compareObservedSupport("independiente", "en_proceso"),
    "Necesitó más apoyo",
  );
  assert.equal(
    compareObservedSupport("en_proceso", "en_proceso"),
    "Mismo nivel de apoyo",
  );
  assert.equal(compareObservedSupport(undefined, "independiente"), null);
  assert.equal(compareObservedSupport("independiente", null), null);
});

test("propone el siguiente apoyo que corresponde a la evidencia observada", () => {
  assert.equal(nextFollowUpPractice(null, null), null);
  assert.match(
    nextFollowUpPractice(null, "independiente")!,
    /si la encuentra por su cuenta/,
  );
  assert.match(
    nextFollowUpPractice("juntos", "juntos")!,
    /qué frase aporta un dato/,
  );
  assert.match(
    nextFollowUpPractice("independiente", "juntos")!,
    /apoya mi respuesta porque/,
  );
  assert.match(
    nextFollowUpPractice("independiente", "independiente")!,
    /otro texto/,
  );
});
