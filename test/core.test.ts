import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import {
  escapeData,
  getBooleanInput,
  getInput,
  getIntegerInput,
  getListInput,
  getNumberInput,
  setOutput,
} from "../src/core.js";
import { withEnv } from "./env.js";

test("inputs are read from INPUT_* like the runner passes them", () => {
  withEnv({ INPUT_README_PATH: "  docs/README.md  ", INPUT_EMPTY: "" }, () => {
    assert.equal(getInput("readme_path"), "docs/README.md");
    assert.equal(getInput("empty", { fallback: "x" }), "x");
    assert.throws(() => getInput("empty", { required: true }), /required/);
  });
});

test("booleans, numbers and lists are parsed strictly", () => {
  withEnv({ INPUT_A: "Yes", INPUT_B: "0,5", INPUT_C: "12", INPUT_D: "a, b\nc,,", INPUT_E: "1e400" }, () => {
    assert.equal(getBooleanInput("a", false), true);
    assert.equal(getNumberInput("b", 0), 0.5);
    assert.equal(getIntegerInput("c", 0, { min: 1, max: 40 }), 12);
    assert.deepEqual(getListInput("d"), ["a", "b", "c"]);
    assert.throws(() => getNumberInput("e", 0), /must be a number/);
    assert.throws(() => getIntegerInput("b", 0), /whole number/);
    assert.throws(() => getIntegerInput("c", 0, { max: 10 }), /between/);
  });
});

test("workflow command data is escaped, so a multi-line message stays one annotation", () => {
  assert.equal(escapeData("50% done\r\nnext"), "50%25 done%0D%0Anext");
});

test("outputs are written with a delimiter, so any value is safe", (t) => {
  const dir = mkdtempSync(path.join(tmpdir(), "readme-stats-output-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const file = path.join(dir, "output");
  withEnv({ GITHUB_OUTPUT: file }, () => setOutput("changed", "line 1\nline 2"));
  assert.match(readFileSync(file, "utf8"), /^changed<<(ghadelimiter_[\w-]+)\r?\nline 1\nline 2\r?\n\1\r?\n$/);
});
