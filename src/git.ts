/**
 * Commits the README. In "amend" mode the bot keeps a single commit on top of
 * your history: if the last commit is the bot's own stats commit (same author,
 * same message, touching only the README) it is amended and force-pushed with
 * a lease; otherwise a new commit is made. So there is never more than one
 * stats commit between two of yours.
 */
import { execFileSync } from "node:child_process";
import { CommitMode } from "./types.js";

export const BOT_NAME = "github-actions[bot]";
export const BOT_EMAIL = "41898282+github-actions[bot]@users.noreply.github.com";

export class GitError extends Error {
  override name = "GitError";
}

/** The branch moved on the remote while the action ran: nothing was overwritten. */
export class PushRejectedError extends GitError {
  override name = "PushRejectedError";
}

export function git(args: string[], { cwd }: { cwd?: string } = {}): string {
  try {
    return execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
  } catch (err) {
    const failure = err as { stderr?: Buffer | string; message?: string };
    const detail = (failure.stderr || failure.message || "").toString().trim();
    throw new GitError(`git ${args.join(" ")} failed: ${detail}`);
  }
}

/**
 * The checked-out branch. Pull request and tag runs check out a detached
 * commit, which has no branch to push to.
 */
function currentBranch(cwd: string): string {
  try {
    return git(["symbolic-ref", "--quiet", "--short", "HEAD"], { cwd });
  } catch {
    throw new GitError(
      "The workflow checked out a detached commit (a pull request or tag run), so there is no branch to push to. " +
        "Run it on a schedule, on workflow_dispatch or on push.",
    );
  }
}

function push(cwd: string, args: string[]): void {
  try {
    git(["push", ...args], { cwd });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    if (/\[rejected\]|stale info|fetch first|non-fast-forward/i.test(message)) {
      throw new PushRejectedError("The branch changed while the stats were being built; nothing was overwritten.");
    }
    if (/permission|denied|403/i.test(message)) {
      throw new GitError(`${message}\nGive the workflow write access: "permissions: contents: write".`);
    }
    throw err;
  }
}

interface CommitTarget {
  cwd: string;
  /** README path relative to the repository root, with forward slashes. */
  file: string;
  message: string;
}

/** Whether HEAD is a previous stats commit made by this action. */
export function isOwnStatsCommit({ cwd, file, message }: CommitTarget): boolean {
  const [email, subject, parents] = git(["log", "-1", "--format=%ae%n%s%n%P"], { cwd }).split("\n");
  if (email !== BOT_EMAIL || subject !== message) return false;
  // A root commit (no parent) or a merge (several) is never amended.
  const parentCount = parents?.trim() ? parents.trim().split(" ").length : 0;
  if (parentCount !== 1) return false;
  const touched = git(["diff-tree", "--no-commit-id", "--name-only", "-r", "HEAD"], { cwd })
    .split("\n")
    .filter(Boolean);
  return touched.length === 1 && touched[0] === file;
}

export type CommitResult = "amended" | "committed";

/**
 * Commits the README and pushes it.
 * @throws {PushRejectedError} when the branch moved meanwhile; the next run catches up.
 */
export function commitAndPush({ cwd, file, message, mode }: CommitTarget & { mode: CommitMode }): CommitResult {
  git(["config", "user.name", BOT_NAME], { cwd });
  git(["config", "user.email", BOT_EMAIL], { cwd });

  // actions/checkout fetches one commit by default. With no parent in the
  // clone an amend would turn the commit into a new root and rewrite history,
  // so fetch the parent first.
  if (git(["rev-parse", "--is-shallow-repository"], { cwd }) === "true") {
    git(["fetch", "--deepen=1", "--no-tags", "origin"], { cwd });
  }

  const branch = currentBranch(cwd);
  git(["add", "--", file], { cwd });

  if (mode === CommitMode.Amend && isOwnStatsCommit({ cwd, file, message })) {
    const previous = git(["rev-parse", "HEAD"], { cwd });
    git(["commit", "--amend", "--no-edit", "--date=now"], { cwd });
    // The lease makes the push fail instead of overwriting anything pushed meanwhile.
    push(cwd, [`--force-with-lease=refs/heads/${branch}:${previous}`, "origin", `HEAD:refs/heads/${branch}`]);
    return "amended";
  }

  git(["commit", "-m", message], { cwd });
  push(cwd, ["origin", `HEAD:refs/heads/${branch}`]);
  return "committed";
}
