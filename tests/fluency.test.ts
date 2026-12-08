import assert from "node:assert/strict";
import { test } from "node:test";
import {
  accuracy,
  appendHistory,
  correctPerMinute,
  passageWords,
  progressMessage,
  readHistory,
  type FluencyAttempt,
} from "../lib/fluency.ts";

const attempt = (over: Partial<FluencyAttempt> = {}): FluencyAttempt => ({
  at: 1,
  storyId: "luz-del-bosque",
  level: "paso",
  attempt: 1,
  seconds: 60,
  words: 64,
  errors: 4,
  ...over,
});

test("las palabras correctas por minuto descuentan errores y escalan el tiempo", () => {
  assert.equal(correctPerMinute(attempt()), 60);
  assert.equal(correctPerMinute(attempt({ seconds: 120 })), 30);
  assert.equal(correctPerMinute(attempt({ seconds: 45 })), 80);
  // More marked errors than words never gives a negative rate.
  assert.equal(correctPerMinute(attempt({ errors: 90 })), 0);
  assert.equal(correctPerMinute(attempt({ seconds: 0 })), 0);
});

test("la precisión es el porcentaje de palabras bien leídas", () => {
  assert.equal(accuracy(attempt()), 94);
  assert.equal(accuracy(attempt({ errors: 0 })), 100);
  assert.equal(accuracy(attempt({ errors: 200 })), 0);
});

test("el progreso compara al lector consigo mismo y nunca lo etiqueta", () => {
  assert.equal(progressMessage([attempt()]), null);
  assert.match(
    progressMessage([attempt(), attempt({ attempt: 2, seconds: 48, errors: 1 })])!,
    /^Leíste 19 palabras correctas más por minuto/,
  );
  assert.match(progressMessage([attempt(), attempt({ attempt: 2 })])!, /Mantuviste el ritmo/);
  assert.match(
    progressMessage([attempt(), attempt({ attempt: 2, seconds: 90 })])!,
    /más despacio, y está bien/,
  );
});

test("el historial local descarta datos inválidos y conserva los 60 más recientes", () => {
  assert.deepEqual(readHistory(null), []);
  assert.deepEqual(readHistory("{no es json"), []);
  assert.deepEqual(readHistory(JSON.stringify([{ ...attempt(), level: "otro" }])), []);
  let history: FluencyAttempt[] = [];
  for (let i = 0; i < 65; i++) history = appendHistory(history, attempt({ at: i }));
  assert.equal(history.length, 60);
  assert.equal(history[0].at, 5);
  assert.deepEqual(readHistory(JSON.stringify(history)), history);
  assert.deepEqual(passageWords("  Lina   era\nuna luciérnaga. "), ["Lina", "era", "una", "luciérnaga."]);
});
