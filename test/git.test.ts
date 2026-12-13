/**
 * Runs the commit/amend logic against real git repositories: a bare "remote"
 * and a shallow clone, like actions/checkout leaves it.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { BOT_EMAIL, commitAndPush, git } from "../src/git.js";
import { CommitMode } from "../src/types.js";

const MESSAGE = "chore(readme-stats): update stats";

function setup() {
  const root = mkdtempSync(path.join(tmpdir(), "readme-stats-"));
  const remote = path.join(root, "remote.git");
  const seed = path.join(root, "seed");
  git(["init", "-q", "--bare", "-b", "main", remote]);
  git(["init", "-q", "-b", "main", seed]);
  git(["config", "user.name", "Human"], { cwd: seed });
  git(["config", "user.email", "human@example.com"], { cwd: seed });
  writeFileSync(path.join(seed, "README.md"), "v0\n");
  git(["add", "."], { cwd: seed });
  git(["commit", "-q", "-m", "first"], { cwd: seed });
  writeFileSync(path.join(seed, "other.txt"), "x\n");
  git(["add", "."], { cwd: seed });
  git(["commit", "-q", "-m", "second"], { cwd: seed });
  git(["remote", "add", "origin", remote], { cwd: seed });
  git(["push", "-q", "origin", "main"], { cwd: seed });

  const fresh = () => {
    const dir = mkdtempSync(path.join(root, "clone-"));
    git(["clone", "-q", "--depth=1", `file://${remote.replace(/\\/g, "/")}`, dir]);
    return dir;
  };
  const log = () => git(["log", "--format=%ae|%s", "main"], { cwd: remote }).split("\n");
  return { root, seed, fresh, log };
}

function run(dir: string, content: string, mode: CommitMode = CommitMode.Amend) {
  writeFileSync(path.join(dir, "README.md"), content);
  return commitAndPush({ cwd: dir, file: "README.md", mode, message: MESSAGE });
}

test("amend mode keeps one stats commit on top of the history", (t) => {
  const repo = setup();
  t.after(() => rmSync(repo.root, { recursive: true, force: true }));
  const env = process.env.GITHUB_REF_NAME;
  delete process.env.GITHUB_REF_NAME;
  t.after(() => { if (env !== undefined) process.env.GITHUB_REF_NAME = env; });

  assert.equal(run(repo.fresh(), "v1\n"), "committed");
  assert.equal(run(repo.fresh(), "v2\n"), "amended");
  assert.equal(run(repo.fresh(), "v3\n"), "amended");
  assert.deepEqual(repo.log(), [`${BOT_EMAIL}|${MESSAGE}`, "human@example.com|second", "human@example.com|first"]);

  // A commit of the user's own goes on top: the next run starts a new stats commit.
  git(["pull", "-q", "--rebase=false", "origin", "main"], { cwd: repo.seed });
  writeFileSync(path.join(repo.seed, "other.txt"), "y\n");
  git(["commit", "-q", "-am", "human change"], { cwd: repo.seed });
  git(["push", "-q", "origin", "main"], { cwd: repo.seed });

  assert.equal(run(repo.fresh(), "v4\n"), "committed");
  assert.equal(run(repo.fresh(), "v5\n"), "amended");
  assert.deepEqual(repo.log().slice(0, 3), [`${BOT_EMAIL}|${MESSAGE}`, "human@example.com|human change", `${BOT_EMAIL}|${MESSAGE}`]);
  assert.equal(git(["show", "main:README.md"], { cwd: path.join(repo.root, "remote.git") }), "v5");
});

test("a stats commit that touched other files is never amended", (t) => {
  const repo = setup();
  t.after(() => rmSync(repo.root, { recursive: true, force: true }));
  delete process.env.GITHUB_REF_NAME;

  const dir = repo.fresh();
  writeFileSync(path.join(dir, "other.txt"), "changed by hand\n");
  git(["add", "other.txt"], { cwd: dir });
  assert.equal(run(dir, "v1\n"), "committed");
  assert.equal(run(repo.fresh(), "v2\n"), "committed");
  assert.equal(repo.log().length, 4);
});

test("new mode always adds a commit", (t) => {
  const repo = setup();
  t.after(() => rmSync(repo.root, { recursive: true, force: true }));
  delete process.env.GITHUB_REF_NAME;

  run(repo.fresh(), "v1\n", CommitMode.New);
  run(repo.fresh(), "v2\n", CommitMode.New);
  assert.equal(repo.log().length, 4);
});

test("the lease stops an amend from overwriting a commit pushed meanwhile", (t) => {
  const repo = setup();
  t.after(() => rmSync(repo.root, { recursive: true, force: true }));
  delete process.env.GITHUB_REF_NAME;

  run(repo.fresh(), "v1\n");
  const stale = repo.fresh(); // checked out before the user's push
  git(["pull", "-q", "--rebase=false", "origin", "main"], { cwd: repo.seed });
  writeFileSync(path.join(repo.seed, "other.txt"), "pushed meanwhile\n");
  git(["commit", "-q", "-am", "meanwhile"], { cwd: repo.seed });
  git(["push", "-q", "origin", "main"], { cwd: repo.seed });

  assert.throws(() => run(stale, "v2\n"), /push/);
  assert.equal(repo.log()[0], "human@example.com|meanwhile");
});
