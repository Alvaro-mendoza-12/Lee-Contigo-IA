import { test } from "node:test";
import assert from "node:assert/strict";
import { readingSentences } from "../lib/reading-evidence.ts";

test("conserva las frases, los signos y los párrafos que ve el lector", () => {
  assert.deepEqual(
    readingSentences(
      "  ¿Dónde estaba el mapa? ¡En la caja!\r\n\r\nLuego salieron juntas.  ",
    ),
    ["¿Dónde estaba el mapa?", "¡En la caja!", "Luego salieron juntas."],
  );
  assert.deepEqual(
    readingSentences("Primera frase sin punto\n\nSegunda frase sin punto"),
    ["Primera frase sin punto", "Segunda frase sin punto"],
  );
  assert.deepEqual(readingSentences("   "), []);
});
