/** GitHub Action entry point. */
import { writeFile } from "node:fs/promises";
import { readConfig } from "./config.js";
import * as core from "./core.js";
import { readText, resolveReadme } from "./files.js";
import { commitAndPush, PushRejectedError } from "./git.js";
import { GitHubClient } from "./github/client.js";
import { updateReadme } from "./readme.js";
import { buildCard } from "./run.js";
import { CommitMode } from "./types.js";
async function run() {
    const config = readConfig();
    core.setSecret(config.token);
    const workspace = process.env.GITHUB_WORKSPACE || process.cwd();
    const readme = await resolveReadme(workspace, config.readmePath);
    const original = await readText(readme.absolute);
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
    if (config.commitMode === CommitMode.None)
        return { changed: true, commit: "none" };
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
    }
    catch (err) {
        if (!(err instanceof PushRejectedError))
            throw err;
        core.warning(`${err.message} The next run will update the stats.`);
        return { changed: true, commit: "none" };
    }
}
run()
    .then(({ changed, commit }) => {
    core.setOutput("changed", String(changed));
    core.setOutput("commit", commit);
})
    .catch((err) => {
    core.error(err instanceof Error ? err.message : String(err));
    process.exitCode = 1;
});
