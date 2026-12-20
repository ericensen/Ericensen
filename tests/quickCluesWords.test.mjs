import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { quickCluesWords } from "../data/quickCluesWords.mjs";

const expectedCategories = ["food", "animals", "geography", "movies"];

assert.deepEqual(Object.keys(quickCluesWords).sort(), expectedCategories.sort());

for (const [category, words] of Object.entries(quickCluesWords)) {
  assert.ok(words.length >= 200, `${category} should contain at least 200 clues`);
  assert.ok(words.length <= 400, `${category} should contain no more than 400 clues`);
  assert.equal(
    new Set(words.map((word) => word.toLocaleLowerCase())).size,
    words.length,
    `${category} should not contain duplicate clues`
  );
  assert.ok(words.every((word) => word.trim().length > 0), `${category} should not contain blank clues`);
}

const celebrityData = JSON.parse(await readFile(new URL("../data/celebrities.json", import.meta.url), "utf8"));
assert.ok(celebrityData.celebrities.length >= 300, "famous people should contain at least 300 clues");

console.log("Quick Clues word tests passed.");
