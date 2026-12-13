/** Reads and checks every input once, so mistakes fail before any API call. */
import { getBooleanInput, getInput, getIntegerInput, getListInput, getNumberInput } from "./core.js";
import { parseCategoryOverrides } from "./languages.js";
import { LOCALES } from "./i18n.js";
import { CATEGORIES, CommitMode, LanguageSource, STAT_KEYS, type Category, type Config, type StatKey } from "./types.js";

function oneOf<T extends string>(name: string, value: string, allowed: readonly T[]): T {
  if (!(allowed as readonly string[]).includes(value)) {
    throw new Error(`Input "${name}" must be one of ${allowed.join(", ")}, got "${value}"`);
  }
  return value as T;
}

function subsetOf<T extends string>(name: string, values: string[], allowed: readonly T[]): T[] {
  const unknown = values.filter((value) => !(allowed as readonly string[]).includes(value));
  if (unknown.length) throw new Error(`Input "${name}": unknown ${unknown.join(", ")} (use ${allowed.join(", ")})`);
  return values as T[];
}

const lower = (values: string[]) => values.map((value) => value.toLowerCase());

export function readConfig(): Config {
  const repositoryOwner = (process.env.GITHUB_REPOSITORY || "").split("/")[0] ?? "";
  const show: StatKey[] =
    getInput("show_stats").toLowerCase() === "none"
      ? []
      : subsetOf("show_stats", lower(getListInput("show_stats", ["contributions", "commits", "prs", "contributed_to"])), STAT_KEYS);

  return {
    token: getInput("token", { required: true }),
    username: getInput("username", { fallback: repositoryOwner }),
    readmePath: getInput("readme_path", { fallback: "README.md" }),
    commitMode: oneOf("commit_mode", getInput("commit_mode", { fallback: "amend" }).toLowerCase(), Object.values(CommitMode)),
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
      locale: oneOf("locale", getInput("locale", { fallback: "en" }).toLowerCase(), LOCALES),
      title: getInput("title"),
      show,
      showLanguages: getBooleanInput("show_languages", true),
      hideCategories: subsetOf<Category>("hide_categories", lower(getListInput("hide_categories")), CATEGORIES),
      maxPerCategory: getIntegerInput("max_languages_per_category", 8, { min: 1, max: 50 }),
      minPercent: getNumberInput("min_language_percent", 0.5, { min: 0, max: 100 }),
      barWidth: getIntegerInput("bar_width", 12, { min: 0, max: 40 }),
      icons: getBooleanInput("icons", true),
      iconSize: getIntegerInput("icon_size", 16, { min: 8, max: 64 }),
      align: oneOf("align", getInput("align", { fallback: "center" }).toLowerCase(), ["center", "left"] as const),
      showFooter: getBooleanInput("show_footer", true),
      timeZone: getInput("timezone", { fallback: "UTC" }),
    },
  };
}
