import { test } from "node:test";
import assert from "node:assert/strict";
import {
  literacyWorkshop,
  workshopTransfer,
} from "../lib/literacy-workshop.ts";
import { workshopProblemCheck } from "../lib/workshop-problems.ts";

test("la comprobación respeta los datos de los seis problemas", () => {
  const results = [
    [literacyWorkshop.inicial, "4 + 2 = 6 semillas"],
    [workshopTransfer.inicial, "5 + 3 = 8 semillas"],
    [literacyWorkshop.fluidez, "2 + 3 + 3 = 8 litros"],
    [workshopTransfer.fluidez, "2 + 4 + 4 = 10 fundas"],
    [literacyWorkshop.interpretacion, "80 + 30 = 110 cm"],
    [workshopTransfer.interpretacion, "9 + 4 = 13 minutos"],
  ] as const;

  for (const [lesson, expected] of results) {
    const questions = lesson.questions.filter(
      (question) => question.problemModel,
    );
    assert.equal(questions.length, 1, lesson.title);
    const model = questions[0]?.problemModel;
    assert.ok(model);
    const check = workshopProblemCheck(model);
    assert.equal(check.expression, expected);
    assert.ok(check.expression.includes("= " + check.value + " "));
    assert.ok(questions[0].representation);
    assert.ok(questions[0].reflection);
  }
});
