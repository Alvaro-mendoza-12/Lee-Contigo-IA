import { test } from "node:test";
import assert from "node:assert/strict";
import {
  contextWordPassage,
  contextWords,
  isContextWordKey,
  type ContextWordKey,
} from "../lib/context-words.ts";

test("las prácticas usan pistas literales y nuevas frases en las tres etapas", () => {
  const stages = new Set<string>();
  for (const key of Object.keys(contextWords) as ContextWordKey[]) {
    const lesson = contextWords[key];
    const source = contextWordPassage(key);
    assert.ok(source, key);
    assert.equal(lesson.stage, source.level, key);
    assert.ok(source.passage.includes(lesson.clue), key);
    assert.ok(
      source.passage.toLocaleLowerCase("es").includes(lesson.word),
      key,
    );
    assert.equal(source.passage.includes(lesson.transfer.prompt), false, key);
    assert.ok(lesson.transfer.scene.length > 0, key);
    assert.equal(source.passage.includes(lesson.transfer.scene), false, key);
    assert.notEqual(source.question, lesson.meaning.prompt, key);
    for (const question of [lesson.meaning, lesson.transfer]) {
      assert.ok(question.choices[question.correct], key);
      assert.equal(
        new Set(question.choices).size,
        question.choices.length,
        key,
      );
    }
    stages.add(lesson.stage);
  }
  assert.deepEqual([...stages].sort(), [
    "fluidez",
    "inicial",
    "interpretacion",
  ]);
  for (const input of [null, undefined, "constructor", "__proto__", [], ""]) {
    assert.equal(isContextWordKey(input), false);
  }
});
