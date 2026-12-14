/** Reads and checks every input once, so mistakes fail before any API call. */
import { getBooleanInput, getInput, getIntegerInput, getListInput, getNumberInput } from "./core.js";
import { LOCALES } from "./i18n.js";
import { parseCategoryOverrides } from "./languages.js";
import { DEFAULT_RENDER_OPTIONS } from "./render.js";
import { BarScale, CATEGORIES, CommitMode, type Config, LanguageSource, STAT_KEYS, type StatKey } from "./types.js";

function oneOf<T extends string>(name: string, value: string, allowed: readonly T[]): T {
  if (!(allowed as readonly string[]).includes(value)) {
    throw new Error(`Input "${name}" must be one of ${allowed.join(", ")}, got "${value}"`);
  }
  return value as T;
}

/** The listed values, lower-cased, checked and without repeats. */
function subsetOf<T extends string>(name: string, values: string[], allowed: readonly T[]): T[] {
  const lower = [...new Set(values.map((value) => value.toLowerCase()))];
  const unknown = lower.filter((value) => !(allowed as readonly string[]).includes(value));
  if (unknown.length) throw new Error(`Input "${name}": unknown ${unknown.join(", ")} (use ${allowed.join(", ")})`);
  return lower as T[];
}

function timeZoneInput(name: string): string {
  const timeZone = getInput(name, { fallback: "UTC" });
  try {
    new Intl.DateTimeFormat("en", { timeZone });
  } catch {
    throw new Error(`Input "${name}": unknown time zone "${timeZone}" (use an IANA name such as America/Mexico_City)`);
  }
  return timeZone;
}

function statsInput(name: string): StatKey[] {
  if (getInput(name).toLowerCase() === "none") return [];
  return subsetOf(name, getListInput(name, DEFAULT_RENDER_OPTIONS.show), STAT_KEYS);
}

export function readConfig(): Config {
  const repositoryOwner = (process.env.GITHUB_REPOSITORY ?? "").split("/")[0] ?? "";
  const defaults = DEFAULT_RENDER_OPTIONS;

  return {
    token: getInput("token", { required: true }),
    username: getInput("username", { fallback: repositoryOwner }),
    readmePath: getInput("readme_path", { fallback: "README.md" }),
    commitMode: oneOf(
      "commit_mode",
      getInput("commit_mode", { fallback: CommitMode.Amend }).toLowerCase(),
      Object.values(CommitMode),
    ),
    commitMessage: getInput("commit_message", { fallback: "chore(readme-stats): update stats" }),
    dryRun: getBooleanInput("dry_run", false),
    stats: {
      countPrivate: getBooleanInput("count_private", true),
      includeForks: getBooleanInput("include_forks", false),
      includeArchived: getBooleanInput("include_archived", true),
      languagesFrom: oneOf(
        "languages_from",
        getInput("languages_from", { fallback: LanguageSource.ReposAndPullRequests }).toLowerCase(),
        Object.values(LanguageSource),
      ),
      excludeRepos: getListInput("exclude_repos"),
      excludeLanguages: getListInput("exclude_languages"),
      categoryOverrides: parseCategoryOverrides(getListInput("category_overrides")),
    },
    render: {
      locale: oneOf("locale", getInput("locale", { fallback: defaults.locale }).toLowerCase(), LOCALES),
      title: getInput("title"),
      show: statsInput("show_stats"),
      showLanguages: getBooleanInput("show_languages", defaults.showLanguages),
      hideCategories: subsetOf("hide_categories", getListInput("hide_categories"), CATEGORIES),
      maxPerCategory: getIntegerInput("max_languages_per_category", defaults.maxPerCategory, { min: 1, max: 50 }),
      minPercent: getNumberInput("min_language_percent", defaults.minPercent, { min: 0, max: 100 }),
      barWidth: getIntegerInput("bar_width", defaults.barWidth, { min: 0, max: 40 }),
      barScale: oneOf(
        "bar_scale",
        getInput("bar_scale", { fallback: defaults.barScale }).toLowerCase(),
        Object.values(BarScale),
      ),
      icons: getBooleanInput("icons", defaults.icons),
      iconSize: getIntegerInput("icon_size", defaults.iconSize, { min: 8, max: 64 }),
      align: oneOf("align", getInput("align", { fallback: defaults.align }).toLowerCase(), ["center", "left"] as const),
      showFooter: getBooleanInput("show_footer", defaults.showFooter),
      timeZone: timeZoneInput("timezone"),
    },
  };
}
