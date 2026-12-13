/**
 * Turns raw API data into the numbers the card shows. No network here, so it
 * is easy to test.
 */
import { categoryOf, languageOfPath } from "./languages.js";
import {
  CATEGORIES,
  LanguageSource,
  type Category,
  type LanguageGroup,
  type Profile,
  type PullRequestFiles,
  type Repository,
  type Stats,
  type StatsOptions,
  type Totals,
  type YearContributions,
} from "./types.js";

export const DEFAULT_STATS_OPTIONS: StatsOptions = {
  countPrivate: true,
  includeForks: false,
  includeArchived: true,
  languagesFrom: LanguageSource.ReposAndPullRequests,
  excludeRepos: [],
  excludeLanguages: [],
  categoryOverrides: new Map(),
};

/**
 * Pull requests report lines added, repositories report bytes. A line of code
 * averages roughly this many bytes, which puts both on the same scale.
 */
export const BYTES_PER_LINE = 40;

const BY_REPOSITORY = [
  "commitContributionsByRepository",
  "pullRequestContributionsByRepository",
  "issueContributionsByRepository",
  "pullRequestReviewContributionsByRepository",
] as const;

export function computeTotals(profile: Profile, contributions: YearContributions[], countPrivate: boolean): Totals {
  const sum = (pick: (year: YearContributions) => number) => contributions.reduce((total, year) => total + pick(year), 0);

  const contributedTo = new Set<string>();
  for (const year of contributions) {
    for (const field of BY_REPOSITORY) {
      for (const item of year[field]) contributedTo.add(item.repository.nameWithOwner.toLowerCase());
    }
  }

  return {
    commits: sum((y) => y.totalCommitContributions) + (countPrivate ? sum((y) => y.restrictedContributionsCount) : 0),
    contributions: sum((y) => y.contributionCalendar.totalContributions),
    prs: profile.pullRequests,
    issues: profile.issues,
    reviews: sum((y) => y.totalPullRequestReviewContributions),
    contributed_to: contributedTo.size,
    stars: profile.repositories.reduce((total, repo) => total + repo.stargazerCount, 0),
    repos: profile.repositories.length,
    followers: profile.followers,
  };
}

/** Some amount of code in one language, and where it came from. */
export interface LanguageSample {
  repository: string;
  language: string;
  color: string | null;
  /** Bytes. */
  weight: number;
}

/** Bytes per language in the repositories you own. */
export function samplesFromRepositories(repositories: Repository[], includeArchived: boolean): LanguageSample[] {
  return repositories
    .filter((repo) => includeArchived || !repo.isArchived)
    .flatMap((repo) =>
      repo.languages.edges.map(({ size, node }) => ({
        repository: repo.nameWithOwner,
        language: node.name,
        color: node.color,
        weight: size,
      })),
    );
}

/**
 * Lines you added in pull requests, by each file's language. Pull requests to
 * your own (non-fork) repositories are skipped: that code is already counted
 * in their bytes.
 */
export function samplesFromPullRequests(pullRequests: PullRequestFiles[], login: string): LanguageSample[] {
  const self = login.toLowerCase();
  return pullRequests
    .filter(({ repository }) => repository.isFork || repository.owner.login.toLowerCase() !== self)
    .flatMap(({ repository, files }) =>
      files.flatMap(({ path, additions }) => {
        const language = languageOfPath(path);
        return language && additions > 0
          ? [{ repository: repository.nameWithOwner, language, color: null, weight: additions * BYTES_PER_LINE }]
          : [];
      }),
    );
}

/**
 * Adds the samples up per language and groups them by category. Percentages
 * are of the overall total, so they add up to 100 across all groups.
 */
export function computeLanguages(
  samples: LanguageSample[],
  { excludeRepos = [], excludeLanguages = [], categoryOverrides = new Map() }: Partial<StatsOptions> = {},
): LanguageGroup[] {
  const skipRepo = new Set(excludeRepos.map((name) => name.toLowerCase()));
  const skipLanguage = new Set(excludeLanguages.map((name) => name.toLowerCase()));

  const scores = new Map<string, { name: string; color: string | null; weight: number }>();
  for (const sample of samples) {
    const full = sample.repository.toLowerCase();
    const short = full.split("/").pop() ?? full;
    if (skipRepo.has(full) || skipRepo.has(short) || skipLanguage.has(sample.language.toLowerCase())) continue;
    const entry = scores.get(sample.language) ?? { name: sample.language, color: sample.color, weight: 0 };
    entry.weight += sample.weight;
    entry.color ??= sample.color;
    scores.set(sample.language, entry);
  }

  const total = [...scores.values()].reduce((acc, language) => acc + language.weight, 0);
  const groups = new Map<Category, LanguageGroup["items"]>(CATEGORIES.map((category) => [category, []]));

  for (const language of scores.values()) {
    const percent = total ? (language.weight / total) * 100 : 0;
    groups.get(categoryOf(language.name, categoryOverrides))?.push({ ...language, percent });
  }

  return CATEGORIES.map((category) => {
    const items = (groups.get(category) ?? []).sort((a, b) => b.weight - a.weight);
    return { category, percent: items.reduce((acc, item) => acc + item.percent, 0), items };
  }).filter((group) => group.items.length > 0);
}

export function computeStats(
  profile: Profile,
  contributions: YearContributions[],
  pullRequests: PullRequestFiles[],
  options: Partial<StatsOptions> = {},
): Stats {
  const settings = { ...DEFAULT_STATS_OPTIONS, ...options };
  const samples = samplesFromRepositories(profile.repositories, settings.includeArchived);
  if (settings.languagesFrom === LanguageSource.ReposAndPullRequests) {
    samples.push(...samplesFromPullRequests(pullRequests, profile.login));
  }

  return {
    totals: computeTotals(profile, contributions, settings.countPrivate),
    languages: computeLanguages(samples, settings),
  };
}
