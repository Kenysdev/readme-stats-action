import assert from "node:assert/strict";
import { test } from "node:test";
import { parseArgs } from "../src/args.js";

test("flags become action inputs, except the tool's own; a bare -- is skipped", () => {
  const { local, inputs } = parseArgs(
    ["--", "--username", "octocat", "--show-stats=commits, prs", "--title=a=b", "--html", "out.html"],
    ["html"],
  );
  assert.deepEqual(local, { html: "out.html" });
  assert.deepEqual(inputs, { username: "octocat", show_stats: "commits, prs", title: "a=b" });
});

test("malformed arguments are rejected", () => {
  assert.throws(() => parseArgs(["octocat"], []), /Unexpected argument "octocat"/);
  assert.throws(() => parseArgs(["--username"], []), /Missing value for --username/);
  assert.throws(() => parseArgs(["--=x"], []), /Unexpected argument/);
});
