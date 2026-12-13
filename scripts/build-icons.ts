/**
 * Regenerates src/data/icons.json: GitHub Linguist language -> icon URL.
 *
 * Sources, in order:
 * 1. Devicon (colour logos), pinned release, "original" or "plain" variants
 *    only: wordmarks are unreadable at 16 px.
 * 2. Simple Icons (one-colour logos), from the pinned data file, served by
 *    cdn.simpleicons.org in the brand colour.
 *
 * A logo that would not read on GitHub's light or dark theme (nearly black or
 * nearly white) is drawn in GitHub's muted grey instead, which reads on both
 * without depending on how the viewer's theme is detected. Every URL is
 * checked, and every language name is checked against Linguist's list
 * (src/data/languages.json, from npm run linguist), so a typo cannot ship. Languages with no icon get
 * the generic one from assets/ at render time.
 *
 * Usage: npm run icons  (Node runs this file directly, stripping the types)
 */
import { readFile, writeFile } from "node:fs/promises";

const DEVICON_VERSION = "2.18.0";
const DEVICON_BASE = `https://cdn.jsdelivr.net/gh/devicons/devicon@${DEVICON_VERSION}`;
const SIMPLE_ICONS_VERSION = "16.41.0";
const SIMPLE_ICONS_DATA = `https://cdn.jsdelivr.net/npm/simple-icons@${SIMPLE_ICONS_VERSION}/data/simple-icons.json`;
const SIMPLE_ICONS_CDN = "https://cdn.simpleicons.org";
/** GitHub's muted text colour: readable on the light and the dark theme. */
const NEUTRAL = "8b949e";
const LIGHT_BACKGROUND = "ffffff";
const DARK_BACKGROUND = "0d1117";
/** Least contrast a logo needs against both backgrounds to keep its own colour. */
const MIN_CONTRAST = 1.6;

/** Linguist language -> Devicon icon name. */
const DEVICON: Record<string, string> = {
  // Programming
  APL: "apl",
  Apex: "apex",
  Assembly: "nasm",
  Ballerina: "ballerina",
  C: "c",
  "C#": "csharp",
  "C++": "cplusplus",
  Cairo: "cairo",
  Ceylon: "ceylon",
  Clarity: "clarity",
  Clojure: "clojure",
  CoffeeScript: "coffeescript",
  Crystal: "crystal",
  Dart: "dart",
  Elixir: "elixir",
  Elm: "elm",
  Erlang: "erlang",
  "F#": "fsharp",
  Fortran: "fortran",
  GDScript: "godot",
  Gherkin: "cucumber",
  GLSL: "opengl",
  Gleam: "gleam",
  Go: "go",
  Groovy: "groovy",
  Haskell: "haskell",
  Haxe: "haxe",
  Idris: "idris",
  Java: "java",
  JavaScript: "javascript",
  Julia: "julia",
  Kotlin: "kotlin",
  LabVIEW: "labview",
  LLVM: "llvm",
  Lua: "lua",
  Luau: "luau",
  MATLAB: "matlab",
  Nim: "nim",
  "Objective-C": "objectivec",
  OCaml: "ocaml",
  Odin: "odin",
  Pascal: "delphi",
  Perl: "perl",
  PHP: "php",
  Processing: "processing",
  Prolog: "prolog",
  PureScript: "purescript",
  Python: "python",
  QML: "qt",
  R: "r",
  Racket: "racket",
  "Ren'Py": "renpy",
  REXX: "rexx",
  Ruby: "ruby",
  Rust: "rust",
  Scala: "scala",
  Solidity: "solidity",
  Swift: "swift",
  SystemVerilog: "systemverilog",
  TypeScript: "typescript",
  V: "vlang",
  Vala: "vala",
  Verilog: "verilog",
  "Visual Basic .NET": "visualbasic",
  Vyper: "vyper",
  WebAssembly: "wasm",
  "Wolfram Language": "wolfram",
  Zig: "zig",
  // Frontend & markup
  Astro: "astro",
  Blade: "laravel",
  CSS: "css3",
  Handlebars: "handlebars",
  HTML: "html5",
  Less: "less",
  MDX: "markdown",
  Pug: "pug",
  Sass: "sass",
  SCSS: "sass",
  Stylus: "stylus",
  Svelte: "svelte",
  Vue: "vuejs",
  // Scripting & DevOps
  Batchfile: "windows11",
  CMake: "cmake",
  Dockerfile: "docker",
  HCL: "terraform",
  Nix: "nixos",
  PowerShell: "powershell",
  Shell: "bash",
  Starlark: "bazel",
  "Vim script": "vim",
  // Data & queries
  "Jupyter Notebook": "jupyter",
  PLpgSQL: "postgresql",
  PLSQL: "oracle",
  TSQL: "microsoftsqlserver",
  // Docs
  TeX: "latex",
};

/**
 * Linguist language -> Simple Icons slug, for languages Devicon lacks and for
 * Devicon logos too dark to use. Languages not listed try their Devicon name.
 */
const SIMPLE_ICONS: Record<string, string> = {
  Ada: "ada",
  AutoHotkey: "autohotkey",
  AutoIt: "autoit",
  "Common Lisp": "commonlisp",
  "Common Workflow Language": "commonworkflowlanguage",
  Cuda: "nvidia",
  Cypher: "neo4j",
  D: "d",
  EJS: "ejs",
  "Emacs Lisp": "gnuemacs",
  Handlebars: "handlebarsdotjs",
  Jinja: "jinja",
  Just: "just",
  Liquid: "shopify",
  Makefile: "gnu",
  Marko: "marko",
  MDX: "mdx",
  Mermaid: "mermaid",
  Nextflow: "nextflow",
  NSIS: "nsis",
  Nunjucks: "nunjucks",
  Nushell: "nushell",
  OpenSCAD: "openscad",
  Puppet: "puppet",
  Reason: "reason",
  Red: "red",
  ReScript: "rescript",
  RobotFramework: "robotframework",
  Scilab: "scilab",
  Shell: "gnubash",
  Slint: "slint",
  TeX: "latex",
  Twig: "symfony",
  Typst: "typst",
};

/** Devicon logos the colour check misses: mostly dark with a little light detail. */
const ALWAYS_DARK = new Set(["bash"]);
const DEVICON_VARIANTS = ["original", "plain"];

interface Icon {
  url: string;
  neutral?: boolean;
}

interface DeviconEntry {
  name: string;
  versions: { svg: string[] };
}

interface SimpleIcon {
  slug: string;
  hex: string;
}

const getText = async (url: string): Promise<string | null> => {
  const res = await fetch(url);
  return res.ok ? res.text() : null;
};

/** WCAG relative luminance of a hex colour, 0 (black) to 1 (white). */
function luminance(hex: string): number {
  let h = hex.replace("#", "");
  if (h.length === 3) h = [...h].map((c) => c + c).join("");
  const [r = 0, g = 0, b = 0] = [0, 2, 4].map((i) => {
    const c = Number.parseInt(h.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
};

/** Whether a colour reads on both GitHub themes. */
const readsOnBothThemes = (hex: string) =>
  contrast(hex, LIGHT_BACKGROUND) >= MIN_CONTRAST && contrast(hex, DARK_BACKGROUND) >= MIN_CONTRAST;

/** True when an SVG has no visible colour other than near-black. */
function isDarkSvg(svg: string): boolean {
  const colors = [...svg.matchAll(/(?:fill|stop-color)\s*[:=]\s*["']?(#[0-9a-fA-F]{3,6})\b/g)]
    .map((m) => m[1] ?? "")
    .filter((c) => c.length === 4 || c.length === 7);
  if (colors.length === 0) return true; // the default fill is black
  return colors.every((c) => !readsOnBothThemes(c) && luminance(c) < 0.5);
}

const devicon = new Map(
  ((await (await fetch(`${DEVICON_BASE}/devicon.json`)).json()) as DeviconEntry[]).map((e) => [e.name, e]),
);
const simpleIcons = new Map(((await (await fetch(SIMPLE_ICONS_DATA)).json()) as SimpleIcon[]).map((i) => [i.slug, i]));
const linguist = new Set<string>(
  JSON.parse(await readFile(new URL("../src/data/languages.json", import.meta.url), "utf8")),
);

const problems: string[] = [];

async function fromDevicon(language: string, name: string): Promise<Icon | undefined> {
  const entry = devicon.get(name);
  if (!entry) return void problems.push(`${language}: "${name}" is not in Devicon ${DEVICON_VERSION}`);
  const variant = DEVICON_VARIANTS.find((v) => entry.versions.svg.includes(v));
  if (!variant) return undefined;
  const url = `${DEVICON_BASE}/icons/${name}/${name}-${variant}.svg`;
  const svg = await getText(url);
  if (!svg) return void problems.push(`${language}: ${url} does not answer`);
  return ALWAYS_DARK.has(name) || isDarkSvg(svg) ? undefined : { url };
}

async function fromSimpleIcons(language: string, slug: string): Promise<Icon | undefined> {
  const icon = simpleIcons.get(slug);
  if (!icon) return undefined;
  const neutral = !readsOnBothThemes(icon.hex);
  const url = `${SIMPLE_ICONS_CDN}/${slug}/${neutral ? NEUTRAL : icon.hex.toLowerCase()}`;
  if (!(await getText(url))) return void problems.push(`${language}: ${url} does not answer`);
  return neutral ? { url, neutral } : { url };
}

const result: Record<string, Icon> = {};
for (const language of new Set([...Object.keys(DEVICON), ...Object.keys(SIMPLE_ICONS)])) {
  if (!linguist.has(language)) problems.push(`${language}: not a language GitHub counts (check the spelling)`);
  const deviconName = DEVICON[language];
  const icon =
    (deviconName ? await fromDevicon(language, deviconName) : undefined) ??
    (await fromSimpleIcons(language, SIMPLE_ICONS[language] ?? deviconName ?? ""));
  if (icon) result[language] = icon;
  else problems.push(`${language}: no usable icon (it will get the generic one)`);
}

const sorted = Object.fromEntries(Object.entries(result).sort(([a], [b]) => a.localeCompare(b)));
await writeFile(new URL("../src/data/icons.json", import.meta.url), `${JSON.stringify(sorted, null, 2)}\n`);

const grey = Object.entries(sorted)
  .filter(([, icon]) => icon.neutral)
  .map(([language]) => language);
console.log(`Wrote ${Object.keys(sorted).length} icons (${grey.length} in grey: ${grey.join(", ") || "none"}).`);
if (problems.length) console.log(`\nNotes (${problems.length}):\n  ${problems.join("\n  ")}`);
