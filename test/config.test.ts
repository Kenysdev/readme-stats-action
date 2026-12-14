import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { readConfig } from "../src/config.js";
import { DEFAULT_RENDER_OPTIONS } from "../src/render.js";
import { BarScale, CommitMode, LanguageSource } from "../src/types.js";
import { noInputs, withEnv } from "./env.js";

const config = (inputs: Record<string, string> = {}) =>
  withEnv({ ...noInputs(), GITHUB_REPOSITORY: "octocat/octocat", INPUT_TOKEN: "t", ...prefix(inputs) }, readConfig);

const prefix = (inputs: Record<string, string>) =>
  Object.fromEntries(Object.entries(inputs).map(([name, value]) => [`INPUT_${name.toUpperCase()}`, value]));

/** The `default:` of every input in action.yml (the token's is an expression, left out). */
function actionDefaults(): Record<string, string> {
  const yaml = readFileSync(new URL("../../action.yml", import.meta.url), "utf8");
  const defaults: Record<string, string> = {};
  let input: string | undefined;
  for (const line of yaml.split("\n")) {
    const name = /^ {2}(\w+):\s*$/.exec(line);
    if (name) input = name[1];
    const value = /^ {4}default:\s*"?(.*?)"?\s*$/.exec(line);
    if (input && value && !value[1]?.startsWith("${{")) defaults[input] = value[1] ?? "";
  }
  return defaults;
}

test("with no inputs, the defaults apply and the user is the repository owner", () => {
  const { username, readmePath, commitMode, dryRun, stats, render } = config();
  assert.equal(username, "octocat");
  assert.equal(readmePath, "README.md");
  assert.equal(commitMode, CommitMode.Amend);
  assert.equal(dryRun, false);
  assert.equal(stats.languagesFrom, LanguageSource.ReposAndPullRequests);
  assert.deepEqual(render, DEFAULT_RENDER_OPTIONS);
});

test("action.yml documents the same defaults the code applies", () => {
  const defaults = actionDefaults();
  assert.ok(Object.keys(defaults).length > 15, "the defaults were read from action.yml");
  assert.deepEqual(config(defaults), config());
});

test("inputs are read case-insensitively and without repeats", () => {
  const { render } = config({ show_stats: "Commits, PRS, commits", hide_categories: "DOCS", locale: "ES" });
  assert.deepEqual(render.show, ["commits", "prs"]);
  assert.deepEqual(render.hideCategories, ["docs"]);
  assert.equal(render.locale, "es");
  assert.deepEqual(config({ show_stats: "none" }).render.show, []);
  assert.equal(config({ bar_scale: "TOTAL" }).render.barScale, BarScale.Total);
});

test("mistakes are reported before any API call", () => {
  assert.throws(() => config({ show_stats: "commits, likes" }), /show_stats.*unknown likes/);
  assert.throws(() => config({ commit_mode: "squash" }), /commit_mode.*amend, new, none/);
  assert.throws(() => config({ timezone: "Mars/Olympus" }), /unknown time zone "Mars\/Olympus"/);
  assert.throws(() => config({ bar_width: "7.5" }), /bar_width.*whole number/);
  assert.throws(() => config({ bar_scale: "log" }), /bar_scale.*largest, total/);
  assert.throws(() => config({ max_languages_per_category: "0" }), /between 1 and 50/);
  assert.throws(() => config({ icons: "maybe" }), /icons.*true or false/);
  assert.throws(() => withEnv({ ...noInputs() }, readConfig), /token/);
});
