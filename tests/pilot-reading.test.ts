import { test } from "node:test";
import assert from "node:assert/strict";
import { pilotReading, pilotSkills } from "../lib/pilot-reading.ts";
import { pathwayCatalog } from "../servidor-cuentas/pathway-catalog.mjs";
import {
  literacyWorkshop,
  workshopTransfer,
} from "../lib/literacy-workshop.ts";

test("cada etapa tiene dos textos inéditos con la misma estructura y cinco criterios", () => {
  const existing = new Set([
    ...pathwayCatalog.map(({ passage }) => passage),
    ...Object.values(literacyWorkshop).map(({ passage }) => passage.join(" ")),
    ...Object.values(workshopTransfer).map(({ passage }) => passage.join(" ")),
  ]);
  for (const { a, b } of Object.values(pilotReading)) {
    assert.equal(a.genre, b.genre);
    assert.notEqual(a.title, b.title);
    assert.notEqual(a.passage.join(" "), b.passage.join(" "));
    for (const probe of [a, b]) {
      assert.equal(probe.passage.length, 2);
      assert.equal(existing.has(probe.passage.join(" ")), false, probe.title);
      assert.deepEqual(Object.keys(probe.tasks), Object.keys(pilotSkills));
      assert.ok(
        Object.values(probe.tasks).every(
          ({ prompt, evidence, cue }) => prompt && evidence && cue,
        ),
      );
    }
  }
});
