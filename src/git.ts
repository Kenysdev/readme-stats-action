/**
 * Commits the README. In "amend" mode the bot keeps a single commit on top of
 * your history: if the last commit is the bot's own stats commit (same author,
 * same message, touching only the README) it is amended and force-pushed with
 * a lease; otherwise, or when the branch refuses force pushes, a new commit
 * is made. So there is never more than one stats commit between two of yours,
 * unless the branch is protected against force pushes.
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

/** GitHub refused the push: branch protection or a ruleset, as git's "remote:" lines explain. */
export class PushDeclinedError extends GitError {
  override name = "PushDeclinedError";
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
    // "[remote rejected]": the server's rules refused it (GH006 branch protection, GH013 rulesets).
    if (/\[remote rejected\]|GH006|GH013/i.test(message)) {
      throw new PushDeclinedError(
        `${message}\nThe branch's protection rules declined the push; the "remote:" lines say why.`,
      );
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

export const FORCE_PUSH_BLOCKED =
  "This branch does not accept force pushes, so the stats went into a new commit instead of amending the last one. " +
  'Set "commit_mode: new" to skip the attempt, or allow force pushes on this branch.';

interface CommitOptions extends CommitTarget {
  mode: CommitMode;
  /** Reports a problem the commit worked around. */
  onWarning?: (message: string) => void;
}

/**
 * Commits the README and pushes it. When the branch refuses the force push of
 * an amend (branch protection or a ruleset), the update goes into a new commit
 * on top of the previous one instead, so the run still succeeds.
 * @throws {PushRejectedError} when the branch moved meanwhile; the next run catches up.
 * @throws {PushDeclinedError} when the branch's rules refuse even a regular push.
 */
export function commitAndPush({ cwd, file, message, mode, onWarning = () => {} }: CommitOptions): CommitResult {
  git(["config", "user.name", BOT_NAME], { cwd });
  git(["config", "user.email", BOT_EMAIL], { cwd });

  // actions/checkout fetches one commit by default. With no parent in the
  // clone an amend would turn the commit into a new root and rewrite history,
  // so fetch the parent first.
  if (git(["rev-parse", "--is-shallow-repository"], { cwd }) === "true") {
    git(["fetch", "--deepen=1", "--no-tags", "origin"], { cwd });
  }

  const branch = currentBranch(cwd);
  // "--only -- file" commits the README alone, even if an earlier step staged other files.
  git(["add", "--", file], { cwd });
  const onlyReadme = ["--only", "--", file];

  let forcePushBlocked = false;
  if (mode === CommitMode.Amend && isOwnStatsCommit({ cwd, file, message })) {
    const previous = git(["rev-parse", "HEAD"], { cwd });
    git(["commit", "--amend", "--no-edit", "--date=now", ...onlyReadme], { cwd });
    try {
      // The lease makes the push fail instead of overwriting anything pushed meanwhile.
      push(cwd, [`--force-with-lease=refs/heads/${branch}:${previous}`, "origin", `HEAD:refs/heads/${branch}`]);
      return "amended";
    } catch (err) {
      if (!(err instanceof PushDeclinedError)) throw err;
      // Undo the amend but keep the staged README, to commit it on top of the previous stats commit.
      git(["reset", "--soft", previous], { cwd });
      forcePushBlocked = true;
    }
  }

  git(["commit", "-m", message, ...onlyReadme], { cwd });
  push(cwd, ["origin", `HEAD:refs/heads/${branch}`]);
  if (forcePushBlocked) onWarning(FORCE_PUSH_BLOCKED);
  return "committed";
}
