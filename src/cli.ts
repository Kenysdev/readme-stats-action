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
 * The token comes from GITHUB_TOKEN or GH_TOKEN.
 */
import { readFile, writeFile } from "node:fs/promises";
import { readConfig } from "./config.js";
import { buildCard } from "./run.js";
import { updateReadme } from "./readme.js";
import { previewPage, renderMarkdown } from "./preview.js";

const LOCAL_FLAGS = ["out", "readme", "html"] as const;
type LocalFlags = Partial<Record<(typeof LOCAL_FLAGS)[number], string>>;

function parseArgs(args: string[]): LocalFlags {
  const local: LocalFlags = {};
  for (let i = 0; i < args.length; i++) {
    const flag = args[i] ?? "";
    if (!flag.startsWith("--")) throw new Error(`Unexpected argument "${flag}"`);
    const [name = "", inline] = flag.slice(2).split("=", 2);
    const value = inline ?? args[++i];
    if (value === undefined) throw new Error(`Missing value for --${name}`);
    if ((LOCAL_FLAGS as readonly string[]).includes(name)) local[name as keyof LocalFlags] = value;
    else process.env[`INPUT_${name.replace(/-/g, "_").toUpperCase()}`] = value;
  }
  return local;
}

try {
  const flags = parseArgs(process.argv.slice(2));
  process.env.INPUT_TOKEN ||= process.env.GITHUB_TOKEN || process.env.GH_TOKEN || "";
  const config = readConfig();
  const { card } = await buildCard(config);

  const markdown = flags.readme ? updateReadme(await readFile(flags.readme, "utf8"), card).readme : `${card}\n`;

  if (flags.out) {
    await writeFile(flags.out, markdown, "utf8");
    console.log(`Markdown written to ${flags.out}`);
  }
  if (flags.html) {
    const login = config.username;
    const html = await renderMarkdown(config.token, markdown, `${login}/${login}`);
    await writeFile(flags.html, previewPage(html, { title: `${login} / README.md` }), "utf8");
    console.log(`Preview page written to ${flags.html}: open it in your browser.`);
  }
  if (!flags.out && !flags.html) console.log(markdown);
} catch (err) {
  console.error(`Error: ${err instanceof Error ? err.message : String(err)}`);
  process.exitCode = 1;
}
