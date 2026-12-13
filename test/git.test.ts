/**
 * Runs the commit/amend logic against real git repositories: a bare "remote"
 * and a shallow clone, like actions/checkout leaves it.
 */

import assert from "node:assert/strict";
import { chmodSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import {
  BOT_EMAIL,
  BOT_NAME,
  commitAndPush,
  FORCE_PUSH_BLOCKED,
  GitError,
  git,
  isOwnStatsCommit,
  PushDeclinedError,
  PushRejectedError,
} from "../src/git.js";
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
  return { root, remote, seed, fresh, log };
}

/**
 * Makes the remote refuse pushes the way GitHub's branch protection does:
 * "force" refuses force pushes only, "all" refuses every push.
 */
function protect(remote: string, rule: "force" | "all") {
  const hook = path.join(remote, "hooks", "pre-receive");
  const check =
    rule === "all"
      ? "true"
      : '[ "$old" != 0000000000000000000000000000000000000000 ] && ! git merge-base --is-ancestor "$old" "$new"';
  writeFileSync(
    hook,
    [
      "#!/bin/sh",
      "while read old new ref; do",
      `  if ${check}; then`,
      '    echo "error: GH006: Protected branch update failed for $ref." >&2',
      "    exit 1",
      "  fi",
      "done",
      "",
    ].join("\n"),
  );
  chmodSync(hook, 0o755);
}

function run(dir: string, content: string, mode: CommitMode = CommitMode.Amend, warnings: string[] = []) {
  writeFileSync(path.join(dir, "README.md"), content);
  return commitAndPush({
    cwd: dir,
    file: "README.md",
    mode,
    message: MESSAGE,
    onWarning: (message) => warnings.push(message),
  });
}

test("amend mode keeps one stats commit on top of the history", (t) => {
  const repo = setup();
  t.after(() => rmSync(repo.root, { recursive: true, force: true }));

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
  assert.deepEqual(repo.log().slice(0, 3), [
    `${BOT_EMAIL}|${MESSAGE}`,
    "human@example.com|human change",
    `${BOT_EMAIL}|${MESSAGE}`,
  ]);
  assert.equal(git(["show", "main:README.md"], { cwd: repo.remote }), "v5");
});

test("a stats commit that touched other files is never amended", (t) => {
  const repo = setup();
  t.after(() => rmSync(repo.root, { recursive: true, force: true }));

  // A commit with the bot's name and message that also changed another file, made by hand.
  const dir = repo.fresh();
  git(["config", "user.name", BOT_NAME], { cwd: dir });
  git(["config", "user.email", BOT_EMAIL], { cwd: dir });
  writeFileSync(path.join(dir, "README.md"), "v1\n");
  writeFileSync(path.join(dir, "other.txt"), "changed by hand\n");
  git(["commit", "-q", "-am", MESSAGE], { cwd: dir });
  git(["push", "-q", "origin", "HEAD:refs/heads/main"], { cwd: dir });

  assert.equal(run(repo.fresh(), "v2\n"), "committed");
  assert.equal(repo.log().length, 4);
  assert.equal(git(["show", "main:other.txt"], { cwd: repo.remote }), "changed by hand");
});

test("new mode always adds a commit", (t) => {
  const repo = setup();
  t.after(() => rmSync(repo.root, { recursive: true, force: true }));

  run(repo.fresh(), "v1\n", CommitMode.New);
  run(repo.fresh(), "v2\n", CommitMode.New);
  assert.equal(repo.log().length, 4);
});

test("the lease stops an amend from overwriting a commit pushed meanwhile", (t) => {
  const repo = setup();
  t.after(() => rmSync(repo.root, { recursive: true, force: true }));

  run(repo.fresh(), "v1\n");
  const stale = repo.fresh(); // checked out before the user's push
  git(["pull", "-q", "--rebase=false", "origin", "main"], { cwd: repo.seed });
  writeFileSync(path.join(repo.seed, "other.txt"), "pushed meanwhile\n");
  git(["commit", "-q", "-am", "meanwhile"], { cwd: repo.seed });
  git(["push", "-q", "origin", "main"], { cwd: repo.seed });

  assert.throws(() => run(stale, "v2\n"), PushRejectedError);
  assert.equal(repo.log()[0], "human@example.com|meanwhile");
});

test("only the README is committed, even when other files were staged", (t) => {
  const repo = setup();
  t.after(() => rmSync(repo.root, { recursive: true, force: true }));

  const touched = (dir: string) => git(["diff-tree", "--no-commit-id", "--name-only", "-r", "HEAD"], { cwd: dir });
  for (const [content, result] of [
    ["v1\n", "committed"],
    ["v2\n", "amended"],
  ] as const) {
    const dir = repo.fresh();
    writeFileSync(path.join(dir, "secret.env"), "TOKEN=x\n");
    git(["add", "secret.env"], { cwd: dir });
    assert.equal(run(dir, content), result);
    assert.equal(touched(dir), "README.md");
    assert.equal(git(["diff", "--cached", "--name-only"], { cwd: dir }), "secret.env");
  }
  assert.throws(() => git(["show", "main:secret.env"], { cwd: repo.remote }), GitError);
});

test("when force pushes are blocked, an amend becomes a new commit with a warning", (t) => {
  const repo = setup();
  t.after(() => rmSync(repo.root, { recursive: true, force: true }));

  assert.equal(run(repo.fresh(), "v1\n"), "committed");
  protect(repo.remote, "force");
  const warnings: string[] = [];
  assert.equal(run(repo.fresh(), "v2\n", CommitMode.Amend, warnings), "committed");
  assert.deepEqual(warnings, [FORCE_PUSH_BLOCKED]);
  assert.deepEqual(repo.log(), [
    `${BOT_EMAIL}|${MESSAGE}`,
    `${BOT_EMAIL}|${MESSAGE}`,
    "human@example.com|second",
    "human@example.com|first",
  ]);
  assert.equal(git(["show", "main:README.md"], { cwd: repo.remote }), "v2");
});

test("a push the branch's rules refuse fails with the reason", (t) => {
  const repo = setup();
  t.after(() => rmSync(repo.root, { recursive: true, force: true }));

  protect(repo.remote, "all");
  assert.throws(
    () => run(repo.fresh(), "v1\n"),
    (err: unknown) => err instanceof PushDeclinedError && /GH006/.test(err.message),
  );
  assert.equal(repo.log().length, 2);
});

test("a detached checkout (pull request or tag run) is refused with a clear message", (t) => {
  const repo = setup();
  t.after(() => rmSync(repo.root, { recursive: true, force: true }));

  const dir = repo.fresh();
  git(["checkout", "-q", "--detach"], { cwd: dir });
  assert.throws(
    () => run(dir, "v1\n"),
    (err: unknown) => err instanceof GitError && /detached/.test(err.message),
  );
});

test("a root commit is never amended, even when it is a stats commit", (t) => {
  const dir = mkdtempSync(path.join(tmpdir(), "readme-stats-root-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  git(["init", "-q", "-b", "main", dir]);
  git(["config", "user.name", BOT_NAME], { cwd: dir });
  git(["config", "user.email", BOT_EMAIL], { cwd: dir });
  writeFileSync(path.join(dir, "README.md"), "v0\n");
  git(["add", "."], { cwd: dir });
  git(["commit", "-q", "-m", MESSAGE], { cwd: dir });
  assert.equal(isOwnStatsCommit({ cwd: dir, file: "README.md", message: MESSAGE }), false);
});
