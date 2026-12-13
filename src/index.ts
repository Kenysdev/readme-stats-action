/** GitHub Action entry point. */
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { readConfig } from "./config.js";
import * as core from "./core.js";
import { type CommitResult, commitAndPush, PushRejectedError } from "./git.js";
import { GitHubClient } from "./github/client.js";
import { updateReadme } from "./readme.js";
import { buildCard } from "./run.js";
import { CommitMode } from "./types.js";

/** The README's path inside the workspace, with forward slashes. */
function resolveReadme(workspace: string, readmePath: string): { absolute: string; relative: string } {
  const absolute = path.resolve(workspace, readmePath);
  const relative = path.relative(workspace, absolute).split(path.sep).join("/");
  if (relative.startsWith("..") || path.isAbsolute(relative)) {
    throw new Error(`readme_path must be inside the repository: ${readmePath}`);
  }
  return { absolute, relative };
}

interface Outcome {
  changed: boolean;
  commit: CommitResult | "none";
}

async function run(): Promise<Outcome> {
  const config = readConfig();
  core.setSecret(config.token);

  const workspace = process.env.GITHUB_WORKSPACE || process.cwd();
  const readme = resolveReadme(workspace, config.readmePath);
  const original = await readFile(readme.absolute, "utf8").catch((cause: unknown) => {
    throw new Error(`Could not read the README at ${readme.relative}`, { cause });
  });

  const client = new GitHubClient({ token: config.token, onWarning: core.warning });
  const { card } = await core.group(`Fetching stats for ${config.username}`, async () => {
    const result = await buildCard(config, client);
    core.info(JSON.stringify(result.stats.totals, null, 2));
    core.info(`Languages: ${result.stats.languages.reduce((n, group) => n + group.items.length, 0)}`);
    return result;
  });

  const updated = updateReadme(original, card);
  if (config.dryRun) {
    await core.group("Card (dry run, nothing written)", () => core.info(card));
    return { changed: updated.changed, commit: "none" };
  }
  if (!updated.changed) {
    core.info("The stats did not change: nothing to commit.");
    return { changed: false, commit: "none" };
  }

  await writeFile(readme.absolute, updated.readme, "utf8");
  core.info(`Updated ${readme.relative}.`);
  if (config.commitMode === CommitMode.None) return { changed: true, commit: "none" };

  try {
    const commit = commitAndPush({
      cwd: workspace,
      file: readme.relative,
      mode: config.commitMode,
      message: config.commitMessage,
      onWarning: core.warning,
    });
    core.info(commit === "amended" ? "Amended the previous stats commit." : "Created a new stats commit.");
    return { changed: true, commit };
  } catch (err) {
    if (!(err instanceof PushRejectedError)) throw err;
    core.warning(`${err.message} The next run will update the stats.`);
    return { changed: true, commit: "none" };
  }
}

run()
  .then(({ changed, commit }) => {
    core.setOutput("changed", String(changed));
    core.setOutput("commit", commit);
  })
  .catch((err: unknown) => {
    core.error(err instanceof Error ? err.message : String(err));
    process.exitCode = 1;
  });
