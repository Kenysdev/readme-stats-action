/** GitHub Action entry point. */
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import * as core from "./core.js";
import { readConfig } from "./config.js";
import { buildCard } from "./run.js";
import { updateReadme } from "./readme.js";
import { commitAndPush } from "./git.js";
import { CommitMode } from "./types.js";
async function main() {
    const config = readConfig();
    core.setSecret(config.token);
    const workspace = process.env.GITHUB_WORKSPACE || process.cwd();
    const readmeFile = path.resolve(workspace, config.readmePath);
    const relativeReadme = path.relative(workspace, readmeFile).split(path.sep).join("/");
    if (relativeReadme.startsWith(".."))
        throw new Error(`readme_path must be inside the repository: ${config.readmePath}`);
    const original = await readFile(readmeFile, "utf8").catch(() => {
        throw new Error(`README not found at ${relativeReadme}`);
    });
    const { stats, card } = await core.group(`Fetching stats for ${config.username}`, async () => {
        const result = await buildCard(config);
        core.info(JSON.stringify(result.stats.totals, null, 2));
        return result;
    });
    const { readme, changed } = updateReadme(original, card);
    core.setOutput("changed", String(changed));
    core.info(`Languages found: ${stats.languages.reduce((n, group) => n + group.items.length, 0)}`);
    if (config.dryRun) {
        await core.group("Card (dry run, nothing written)", () => core.info(card));
        core.setOutput("commit", "none");
        return;
    }
    if (!changed) {
        core.info("Stats did not change: nothing to commit.");
        core.setOutput("commit", "none");
        return;
    }
    await writeFile(readmeFile, readme, "utf8");
    core.info(`Updated ${relativeReadme}.`);
    if (config.commitMode === CommitMode.None) {
        core.setOutput("commit", "none");
        return;
    }
    const result = commitAndPush({ cwd: workspace, file: relativeReadme, mode: config.commitMode, message: config.commitMessage });
    core.info(result === "amended" ? "Amended the previous stats commit." : "Created a new stats commit.");
    core.setOutput("commit", result);
}
main().catch((err) => {
    core.error(err instanceof Error ? err.message : String(err));
    process.exitCode = 1;
});
