import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { readText, resolveReadme } from "../src/files.js";

function workspace(t: { after: (fn: () => void) => void }) {
  const root = mkdtempSync(path.join(tmpdir(), "readme-stats-files-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const repo = path.join(root, "repo");
  mkdirSync(path.join(repo, "docs"), { recursive: true });
  writeFileSync(path.join(repo, "README.md"), "# hi\n");
  writeFileSync(path.join(repo, "docs", "README.md"), "# docs\n");
  writeFileSync(path.join(root, "outside.md"), "# not yours\n");
  return { root, repo };
}

/** Links need extra rights on Windows; skip those checks where they cannot be made. */
function tryLink(target: string, link: string, type?: "dir"): boolean {
  try {
    symlinkSync(target, link, type);
    return true;
  } catch {
    return false;
  }
}

test("the README path resolves inside the repository, with git's slashes", async (t) => {
  const { repo } = workspace(t);
  assert.equal((await resolveReadme(repo, "README.md")).relative, "README.md");
  assert.equal((await resolveReadme(repo, path.join("docs", "README.md"))).relative, "docs/README.md");
});

test("paths that leave the repository are refused", async (t) => {
  const { repo } = workspace(t);
  for (const bad of ["../outside.md", path.join(repo, "..", "outside.md"), ".", "docs"]) {
    await assert.rejects(resolveReadme(repo, bad), /inside the repository|must be a file/);
  }
  await assert.rejects(resolveReadme(repo, "MISSING.md"), /Could not read the README/);
});

test("links are refused, so nothing outside the repository can be written", async (t) => {
  const { root, repo } = workspace(t);
  if (tryLink(path.join(root, "outside.md"), path.join(repo, "LINK.md"))) {
    await assert.rejects(resolveReadme(repo, "LINK.md"), /not a link/);
  }
  if (tryLink(root, path.join(repo, "up"), "dir")) {
    await assert.rejects(resolveReadme(repo, "up/outside.md"), /inside the repository/);
  }
});

test("only UTF-8 text is read, and a byte order mark is kept", async (t) => {
  const { root } = workspace(t);
  const bom = path.join(root, "bom.md");
  writeFileSync(bom, Buffer.from([0xef, 0xbb, 0xbf, ...Buffer.from("# hola ñ\n")]));
  assert.equal(await readText(bom), "﻿# hola ñ\n");

  const latin1 = path.join(root, "latin1.md");
  writeFileSync(latin1, Buffer.from("# hola \xf1\n", "latin1"));
  await assert.rejects(readText(latin1), /not UTF-8 text; it was left untouched/);
});
