import assert from "node:assert/strict";
import { test } from "node:test";
import { readingGroupProgress, type LearningProfile } from "../lib/learning.ts";

test("school totals use only active, authorized readers from the selected group", () => {
  const student: LearningProfile = {
    id: "a",
    alias: "A",
    level: "fluidez",
    groupId: "bosque",
    archived: 0,
    assigned: 3,
    finished: 2,
    understood: 1,
    syntheticDeclaredAt: 1,
  };
  const profiles = [
    student,
    { ...student, id: "b", processingAllowed: true, assigned: 1, finished: 1 },
    { ...student, id: "c", archived: 1 },
    { ...student, id: "d", processingAllowed: false },
    { ...student, id: "e", syntheticDeclaredAt: null },
    { ...student, id: "f", groupId: "rio" },
  ];
  assert.deepEqual(readingGroupProgress(profiles, "bosque"), {
    readers: 2,
    assigned: 4,
    finished: 3,
    review: 1,
  });
  assert.deepEqual(readingGroupProgress(profiles, "vacio"), {
    readers: 0,
    assigned: 0,
    finished: 0,
    review: 0,
  });
});
