/**
 * Regenerates src/data/icons.json.
 *
 * For every language in LANGUAGE_TO_DEVICON it picks the best SVG variant that
 * exists in the pinned Devicon release, checks that the URL really answers, and
 * replaces icons that are almost black (they disappear on GitHub's dark theme)
 * with the Simple Icons logo in GitHub's muted grey, which reads on both
 * themes without depending on how the viewer's theme is detected.
 *
 * Usage: npm run icons  (Node runs this file directly, stripping the types)
 */
import { writeFile } from "node:fs/promises";

const DEVICON_VERSION = "2.18.0";
const DEVICON_BASE = `https://cdn.jsdelivr.net/gh/devicons/devicon@${DEVICON_VERSION}`;
const SIMPLE_ICONS_BASE = "https://cdn.simpleicons.org";
/** GitHub's muted text colour: readable on the light and the dark theme. */
const NEUTRAL = "8b949e";

/** GitHub Linguist language name -> Devicon icon name. */
const LANGUAGE_TO_DEVICON: Record<string, string> = {
  // Programming
  JavaScript: "javascript",
  TypeScript: "typescript",
  Python: "python",
  Java: "java",
  C: "c",
  "C++": "cplusplus",
  "C#": "csharp",
  Go: "go",
  Rust: "rust",
  Ruby: "ruby",
  PHP: "php",
  Swift: "swift",
  Kotlin: "kotlin",
  Dart: "dart",
  Scala: "scala",
  Elixir: "elixir",
  Erlang: "erlang",
  Haskell: "haskell",
  Clojure: "clojure",
  Lua: "lua",
  Luau: "luau",
  Perl: "perl",
  R: "r",
  Julia: "julia",
  MATLAB: "matlab",
  "Objective-C": "objectivec",
  "F#": "fsharp",
  OCaml: "ocaml",
  Groovy: "groovy",
  CoffeeScript: "coffeescript",
  Crystal: "crystal",
  Nim: "nim",
  Zig: "zig",
  V: "vlang",
  Gleam: "gleam",
  Elm: "elm",
  PureScript: "purescript",
  Racket: "racket",
  Fortran: "fortran",
  COBOL: "cobol",
  "Visual Basic .NET": "visualbasic",
  Solidity: "solidity",
  Vyper: "vyper",
  Prolog: "prolog",
  Haxe: "haxe",
  Odin: "odin",
  Ballerina: "ballerina",
  Apex: "apex",
  Processing: "processing",
  GDScript: "godot",
  Vala: "vala",
  Verilog: "verilog",
  SystemVerilog: "systemverilog",
  Cairo: "cairo",
  Assembly: "nasm",
  Arduino: "arduino",
  WebAssembly: "wasm",
  Gherkin: "cucumber",
  // Frontend & markup
  HTML: "html5",
  CSS: "css3",
  SCSS: "sass",
  Sass: "sass",
  Less: "less",
  Stylus: "stylus",
  Vue: "vuejs",
  Svelte: "svelte",
  Astro: "astro",
  Handlebars: "handlebars",
  Pug: "pug",
  Blade: "laravel",
  MDX: "markdown",
  // Scripting & DevOps
  Shell: "bash",
  PowerShell: "powershell",
  Dockerfile: "docker",
  CMake: "cmake",
  HCL: "terraform",
  Nix: "nixos",
  Starlark: "bazel",
  Awk: "awk",
  // Data & queries
  "Jupyter Notebook": "jupyter",
  TSQL: "microsoftsqlserver",
  PLpgSQL: "postgresql",
  PLSQL: "oracle",
  GraphQL: "graphql",
  // Docs
  TeX: "latex",
  Markdown: "markdown",
};

/** Simple Icons slug for the grey fallbacks, when it differs from the Devicon name. */
const SIMPLE_ICONS_SLUG: Record<string, string> = {
  bash: "gnubash",
  nasm: "assemblyscript",
  handlebars: "handlebarsdotjs",
  vlang: "v",
  latex: "latex",
  microsoftsqlserver: "microsoftsqlserver",
  cplusplus: "cplusplus",
  csharp: "csharp",
};

/** Icons the colour check misses: mostly dark with a little light detail. */
const ALWAYS_DARK = new Set(["bash"]);

const VARIANT_PREFERENCE = ["original", "plain", "original-wordmark", "plain-wordmark", "line"];

async function exists(url: string): Promise<string | null> {
  const res = await fetch(url, { method: "GET" });
  return res.ok ? await res.text() : null;
}

/** Relative luminance of #rgb / #rrggbb, 0 (black) .. 1 (white). */
function luminance(hex: string): number {
  let h = hex.replace("#", "");
  if (h.length === 3) h = [...h].map((c) => c + c).join("");
  const [r = 0, g = 0, b = 0] = [0, 2, 4].map((i) => {
    const c = Number.parseInt(h.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** True when an SVG has no visible colour other than near-black. */
function isDark(svg: string): boolean {
  const colors = [...svg.matchAll(/(?:fill|stop-color)\s*[:=]\s*["']?(#[0-9a-fA-F]{3,6})\b/g)]
    .map((m) => m[1] ?? "")
    .filter((c) => c.length === 4 || c.length === 7);
  if (colors.length === 0) return true; // default fill is black
  return colors.every((c) => luminance(c) < 0.08);
}

interface DeviconEntry {
  name: string;
  versions: { svg: string[] };
}

const index = (await (await fetch(`${DEVICON_BASE}/devicon.json`)).json()) as DeviconEntry[];
const byName = new Map(index.map((entry) => [entry.name, entry]));

const result: Record<string, { url: string; neutral?: boolean }> = {};
const problems: string[] = [];

for (const [language, iconName] of Object.entries(LANGUAGE_TO_DEVICON)) {
  const entry = byName.get(iconName);
  if (!entry) {
    problems.push(`${language}: "${iconName}" is not in Devicon ${DEVICON_VERSION}`);
    continue;
  }
  const variant = VARIANT_PREFERENCE.find((v) => entry.versions.svg.includes(v));
  if (!variant) {
    problems.push(`${language}: "${iconName}" has no usable SVG`);
    continue;
  }
  const light = `${DEVICON_BASE}/icons/${iconName}/${iconName}-${variant}.svg`;
  const svg = await exists(light);
  if (!svg) {
    problems.push(`${language}: ${light} does not answer`);
    continue;
  }

  if (ALWAYS_DARK.has(iconName) || isDark(svg)) {
    const slug = SIMPLE_ICONS_SLUG[iconName] ?? iconName;
    const neutral = `${SIMPLE_ICONS_BASE}/${slug}/${NEUTRAL}`;
    if (await exists(neutral)) result[language] = { url: neutral, neutral: true };
    else problems.push(`${language}: dark icon, and no Simple Icons fallback at ${neutral}`);
    continue;
  }
  result[language] = { url: light };
}

const sorted = Object.fromEntries(Object.entries(result).sort(([a], [b]) => a.localeCompare(b)));
await writeFile(new URL("../src/data/icons.json", import.meta.url), JSON.stringify(sorted, null, 2) + "\n");

console.log(`Wrote ${Object.keys(sorted).length} icons.`);
const neutral = Object.entries(sorted).filter(([, v]) => v.neutral).map(([k]) => k);
console.log(`Grey Simple Icons instead of a dark logo: ${neutral.join(", ") || "none"}`);
if (problems.length) {
  console.log(`\nSkipped (${problems.length}):\n  ${problems.join("\n  ")}`);
}
