/** The generated data files and the hand-written lists agree with Linguist's names. */
import assert from "node:assert/strict";
import { test } from "node:test";
import extensions from "../src/data/extensions.json" with { type: "json" };
import icons from "../src/data/icons.json" with { type: "json" };
import languages from "../src/data/languages.json" with { type: "json" };
import { CATEGORY_OF } from "../src/languages.js";

const known = new Set<string>(languages);
const unknown = (names: Iterable<string>) => [...names].filter((name) => !known.has(name));

test("every language in a category is one GitHub counts", () => {
  assert.deepEqual(unknown(Object.values(CATEGORY_OF).flat()), []);
});

test("every icon and every file extension belongs to a known language", () => {
  assert.deepEqual(unknown(Object.keys(icons)), []);
  assert.deepEqual(unknown(new Set(Object.values(extensions))), []);
});

test("icons are pinned https URLs", () => {
  for (const [language, { url }] of Object.entries(icons)) {
    assert.match(url, /^https:\/\/cdn\.(jsdelivr\.net\/gh\/devicons\/devicon@[\d.]+\/|simpleicons\.org\/)/, language);
  }
});
