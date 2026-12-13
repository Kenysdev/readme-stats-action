/**
 * Local preview: builds the card without touching any README or git. Takes the
 * same options as the action, as --flags, plus:
 *
 *   --readme <path>  put the card into a copy of this README (between its markers)
 *   --out <path>     write the Markdown there instead of printing it
 *   --html <path>    write a page showing it as GitHub renders it, light and dark
 *
 *   node dist/cli.js --username octocat --readme ../octocat/README.md --html preview.html
 *
 * The token comes from --token, GITHUB_TOKEN or GH_TOKEN.
 */
import { readFile, writeFile } from "node:fs/promises";
import { applyInputs, parseArgs } from "./args.js";
import { readConfig } from "./config.js";
import * as core from "./core.js";
import { GitHubClient } from "./github/client.js";
import { previewPage, renderMarkdown } from "./preview.js";
import { updateReadme } from "./readme.js";
import { buildCard } from "./run.js";
try {
    const { local, inputs } = parseArgs(process.argv.slice(2), ["out", "readme", "html"]);
    applyInputs(inputs);
    const config = readConfig();
    const client = new GitHubClient({ token: config.token, onWarning: core.warning });
    const { card } = await buildCard(config, client);
    const markdown = local.readme ? updateReadme(await readFile(local.readme, "utf8"), card).readme : `${card}\n`;
    if (local.out) {
        await writeFile(local.out, markdown, "utf8");
        core.info(`Markdown written to ${local.out}`);
    }
    if (local.html) {
        const login = config.username;
        const html = await renderMarkdown(config.token, markdown, `${login}/${login}`);
        await writeFile(local.html, previewPage(html, { title: `${login} / README.md` }), "utf8");
        core.info(`Preview page written to ${local.html}: open it in your browser.`);
    }
    if (!local.out && !local.html)
        core.info(markdown);
}
catch (err) {
    core.error(err instanceof Error ? err.message : String(err));
    process.exitCode = 1;
}
