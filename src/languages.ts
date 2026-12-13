/**
 * Language categories, icons and file-path detection.
 *
 * GitHub's API gives a language's name and colour but not what kind of
 * language it is, so the grouping lives here. Anything not listed counts as
 * programming; users can move any language with `category_overrides`.
 * The data files come from scripts/build-linguist.ts and scripts/build-icons.ts.
 */
import extensions from "./data/extensions.json" with { type: "json" };
import icons from "./data/icons.json" with { type: "json" };
import { CATEGORIES, type Category } from "./types.js";

export interface Icon {
  url: string;
  /** Drawn in GitHub's muted grey because the logo's own colour would not read on both themes. */
  neutral?: boolean;
}

const ICONS: Record<string, Icon> = icons;

/** For languages without a logo: a grey "</>" shipped with the action, so every row keeps its alignment. */
export const GENERIC_ICON: Icon = {
  url: "https://cdn.jsdelivr.net/gh/Kenysdev/readme-stats-action@v1/assets/code.svg",
  neutral: true,
};

/** Languages whose category is not "programming". Names are Linguist's (src/data/languages.json). */
export const CATEGORY_OF: Record<Exclude<Category, "programming">, string[]> = {
  frontend: [
    "HTML",
    "CSS",
    "SCSS",
    "Sass",
    "Less",
    "Stylus",
    "Vue",
    "Svelte",
    "Astro",
    "Handlebars",
    "Pug",
    "EJS",
    "Blade",
    "Twig",
    "Liquid",
    "Mustache",
    "Nunjucks",
    "MDX",
    "Marko",
    "Haml",
    "Slim",
    "Jinja",
    "Smarty",
    "XSLT",
  ],
  devops: [
    "Shell",
    "PowerShell",
    "Batchfile",
    "Dockerfile",
    "Makefile",
    "CMake",
    "HCL",
    "Nix",
    "Starlark",
    "Awk",
    "Procfile",
    "Jsonnet",
    "Bicep",
    "Puppet",
    "Nushell",
    "Just",
    "Meson",
    "NSIS",
    "Inno Setup",
    "Vim script",
    "Emacs Lisp",
    "AutoHotkey",
  ],
  data: ["Jupyter Notebook", "TSQL", "PLpgSQL", "PLSQL", "SQLPL", "Stata", "SAS", "Cypher", "Wolfram Language"],
  docs: ["TeX", "Roff"],
};

const DEFAULT_CATEGORY = new Map<string, Category>(
  Object.entries(CATEGORY_OF).flatMap(([category, names]) =>
    names.map((name) => [name.toLowerCase(), category as Category] as const),
  ),
);

const isCategory = (value: string): value is Category => (CATEGORIES as readonly string[]).includes(value);

/**
 * Parses "Vue:programming, Jupyter Notebook:data" into a Map keyed by
 * lower-case language name. Unknown categories are an error, not a silent typo.
 */
export function parseCategoryOverrides(entries: string[]): Map<string, Category> {
  const overrides = new Map<string, Category>();
  for (const entry of entries) {
    const separator = entry.lastIndexOf(":");
    const language = entry.slice(0, separator).trim();
    const category = entry
      .slice(separator + 1)
      .trim()
      .toLowerCase();
    if (separator <= 0 || !language) {
      throw new Error(`category_overrides: "${entry}" should look like "Language:category"`);
    }
    if (!isCategory(category)) {
      throw new Error(`category_overrides: unknown category "${category}" (use ${CATEGORIES.join(", ")})`);
    }
    overrides.set(language.toLowerCase(), category);
  }
  return overrides;
}

export function categoryOf(language: string, overrides: Map<string, Category> = new Map()): Category {
  const key = language.toLowerCase();
  return overrides.get(key) ?? DEFAULT_CATEGORY.get(key) ?? "programming";
}

const EXTENSIONS: Record<string, string> = extensions;

/**
 * Paths GitHub's language stats leave out: dependencies, build output,
 * documentation and minified files (after Linguist's vendor.yml and
 * documentation.yml).
 */
const EXCLUDED_PATHS: RegExp[] = [
  /(^|\/)(node_modules|bower_components|vendor|vendors|third[-_]party|Pods|Carthage)\//i,
  /(^|\/)(dist|build|out|target|coverage|\.next|\.nuxt|\.svelte-kit)\//i,
  /(^|\/)(docs?|documentation|examples?)\//i,
  /\.min\.(js|css)$/i,
];

/**
 * Language of a file path, by file name and then by extension (longest first,
 * so "x.blade.php" is Blade before PHP). Undefined for files GitHub does not
 * count: data, prose, excluded paths or unknown extensions.
 */
export function languageOfPath(path: string): string | undefined {
  if (EXCLUDED_PATHS.some((pattern) => pattern.test(path))) return undefined;
  const file = path.split("/").pop() ?? path;
  const byName = EXTENSIONS[file];
  if (byName) return byName;
  const lower = file.toLowerCase();
  for (let dot = lower.indexOf("."); dot !== -1; dot = lower.indexOf(".", dot + 1)) {
    const language = EXTENSIONS[lower.slice(dot)];
    if (language) return language;
  }
  return undefined;
}

/** The language's logo, or the generic icon when it has none. */
export function iconOf(language: string): Icon {
  return ICONS[language] ?? GENERIC_ICON;
}

/** Whether the language has a logo of its own. */
export const hasLogo = (language: string): boolean => language in ICONS;
