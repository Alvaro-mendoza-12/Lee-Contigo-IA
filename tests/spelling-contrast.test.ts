import { test } from "node:test";
import assert from "node:assert/strict";
import {
  isSpellingContrastKey,
  normalizeSpelling,
  spellingContrasts,
} from "../lib/spelling-contrast.ts";

test("cada contraste presenta una escena, un caso para cada grafía y una práctica escrita", () => {
  const contrasts = Object.values(spellingContrasts);
  assert.equal(contrasts.length, 6);
  for (const stage of ["inicial", "fluidez", "interpretacion"]) {
    assert.equal(
      contrasts.filter((example) => example.stage === stage).length,
      2,
    );
  }
  for (const contrast of contrasts) {
    assert.deepEqual(
      new Set(contrast.sentences.map(({ answer }) => answer)),
      new Set(contrast.words),
    );
    assert.ok(contrast.context.length > 0);
    assert.ok(contrast.write);
    assert.ok(contrast.sentences.every(({ hint, explain }) => hint && explain));
  }
});

test("acepta variaciones de teclado sin confundir formas ni unir palabras", () => {
  assert.equal(normalizeSpelling(" TUBO "), "tubo");
  assert.equal(normalizeSpelling(" a   ver "), "a ver");
  for (const [wrong, correct] of [
    ["aver", "a ver"],
    ["tuvo", "tubo"],
    ["ola", "hola"],
  ]) {
    assert.notEqual(normalizeSpelling(wrong), correct);
  }
  assert.equal(isSpellingContrastKey("refugio"), true);
  assert.equal(isSpellingContrastKey("toString"), false);
  assert.equal(isSpellingContrastKey(["refugio"]), false);
});
