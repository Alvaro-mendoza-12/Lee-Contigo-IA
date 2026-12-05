import { test } from "node:test";
import assert from "node:assert/strict";
import {
  compareObservedSupport,
  nextFollowUpPractice,
  observationFocus,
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

test("orienta por el apoyo observado y reconoce una observación incompleta", () => {
  assert.equal(observationFocus(null, null), "observar");
  assert.equal(observationFocus(null, "juntos"), "observar");
  assert.equal(observationFocus("independiente", null), "observar");
  assert.equal(observationFocus("juntos", null), "localizar");
  assert.equal(observationFocus("en_proceso", "independiente"), "localizar");
  assert.equal(observationFocus("independiente", "juntos"), "explicar");
  assert.equal(observationFocus("independiente", "independiente"), "aplicar");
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

test("propone un apoyo oral según cómo distinguió o juntó las sílabas", () => {
  assert.equal(nextFollowUpPractice(null, null, true), null);
  assert.match(nextFollowUpPractice("juntos", null, true)!, /palmada/);
  assert.match(
    nextFollowUpPractice("independiente", "juntos", true)!,
    /mismo orden/,
  );
  assert.match(
    nextFollowUpPractice("independiente", "independiente", true)!,
    /otra palabra/,
  );
});
