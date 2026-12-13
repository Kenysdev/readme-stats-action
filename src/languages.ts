/**
 * Language categories and icons.
 *
 * GitHub's API gives a language's name and colour but not what kind of
 * language it is, so the grouping lives here. Anything not listed counts as
 * programming; users can move any language with `category_overrides`.
 */
import icons from "./data/icons.json" with { type: "json" };
import extensions from "./data/extensions.json" with { type: "json" };
import { CATEGORIES, type Category } from "./types.js";

export interface Icon {
  url: string;
  /** A grey Simple Icons logo standing in for a nearly black Devicon one. */
  neutral?: boolean;
}

const ICONS: Record<string, Icon> = icons;

const CATEGORY_OF: Record<Exclude<Category, "programming">, string[]> = {
  frontend: [
    "HTML", "CSS", "SCSS", "Sass", "Less", "Stylus", "PostCSS", "Vue", "Svelte", "Astro",
    "Handlebars", "Pug", "EJS", "Blade", "Twig", "Liquid", "Mustache", "Nunjucks", "MDX",
    "Marko", "Haml", "Slim", "Jinja", "Smarty", "Razor", "XSLT",
  ],
  devops: [
    "Shell", "PowerShell", "Batchfile", "Dockerfile", "Makefile", "CMake", "HCL", "Nix",
    "Starlark", "Awk", "Procfile", "Jsonnet", "Bicep", "Puppet", "Nushell", "Just",
    "Meson", "NSIS", "Inno Setup", "Vim Script", "Emacs Lisp", "AutoHotkey",
  ],
  data: [
    "Jupyter Notebook", "TSQL", "PLpgSQL", "PLSQL", "SQLPL", "GraphQL", "Stata", "SAS",
    "Cypher", "Mathematica", "Wolfram Language",
  ],
  docs: ["TeX", "Markdown", "Roff", "reStructuredText", "AsciiDoc", "Org", "BibTeX"],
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
    const category = entry.slice(separator + 1).trim().toLowerCase();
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

/** Folders and files GitHub's language stats also leave out (vendored or generated). */
const VENDORED = /(^|\/)(node_modules|vendor|vendors|third_party|dist|build|out|target|\.next|\.nuxt|coverage)\/|\.min\.(js|css)$|(^|\/)(package-lock\.json|yarn\.lock|pnpm-lock\.yaml|Cargo\.lock)$/i;

/**
 * Language of a file path, by file name and then by extension (longest first,
 * so "x.blade.php" is Blade before PHP). Undefined for files GitHub does not
 * count: data, prose, vendored or unknown.
 */
export function languageOfPath(path: string): string | undefined {
  if (VENDORED.test(path)) return undefined;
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

/** The language's icon, or undefined when there is none. */
export function iconOf(language: string): Icon | undefined {
  return ICONS[language];
}
