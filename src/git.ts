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

export function git(args: string[], { cwd }: { cwd?: string } = {}): string {
  try {
    return execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
  } catch (err) {
    const failure = err as { stderr?: Buffer | string; message?: string };
    const detail = (failure.stderr || failure.message || "").toString().trim();
    throw new Error(`git ${args.join(" ")} failed: ${detail}`);
  }
}

function currentBranch(cwd: string): string {
  const fromEnv = process.env.GITHUB_REF_TYPE !== "tag" ? process.env.GITHUB_REF_NAME : undefined;
  const branch = fromEnv || git(["rev-parse", "--abbrev-ref", "HEAD"], { cwd });
  if (!branch || branch === "HEAD") throw new Error("Cannot commit from a detached HEAD: run the workflow on a branch.");
  return branch;
}

interface CommitTarget {
  cwd: string;
  /** README path relative to the repository root. */
  file: string;
  message: string;
}

/** Whether HEAD is a previous stats commit made by this action. */
export function isOwnStatsCommit({ cwd, file, message }: CommitTarget): boolean {
  const [email, subject, parents] = git(["log", "-1", "--format=%ae%n%s%n%P"], { cwd }).split("\n");
  if (email !== BOT_EMAIL || subject !== message) return false;
  // A root commit or a merge is never amended.
  if (!parents || parents.trim().split(" ").length !== 1) return false;
  const touched = git(["diff-tree", "--no-commit-id", "--name-only", "-r", "HEAD"], { cwd }).split("\n").filter(Boolean);
  return touched.length === 1 && touched[0] === file.replace(/\\/g, "/");
}

export type CommitResult = "amended" | "committed";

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
    git(["push", `--force-with-lease=refs/heads/${branch}:${previous}`, "origin", `HEAD:refs/heads/${branch}`], { cwd });
    return "amended";
  }

  git(["commit", "-m", message], { cwd });
  git(["push", "origin", `HEAD:refs/heads/${branch}`], { cwd });
  return "committed";
}
