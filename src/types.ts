/** Shapes of the GitHub data the action works with, and its options. */
import type { Locale } from "./i18n.js";

export interface LanguageEdge {
  size: number;
  node: { name: string; color: string | null };
}

export interface LanguageConnection {
  edges: LanguageEdge[];
}

export interface Repository {
  name: string;
  nameWithOwner: string;
  isFork: boolean;
  isArchived: boolean;
  stargazerCount: number;
  languages: LanguageConnection;
}

export interface Profile {
  login: string;
  name: string | null;
  createdAt: string;
  followers: number;
  pullRequests: number;
  issues: number;
  repositories: Repository[];
}

/** A repository the user contributed to in one year, and how many times. */
export interface RepositoryContribution {
  contributions: { totalCount: number };
  repository: { nameWithOwner: string };
}

export interface PullRequestCommit {
  oid: string;
  /** Logins (lower case) of the commit's authors and co-authors that GitHub could match to users. */
  authors: string[];
  isMerge: boolean;
}

/** One of the user's pull requests: where it went, the files it changed and its commits. */
export interface PullRequestWork {
  repository: { nameWithOwner: string; isFork: boolean; owner: string };
  files: { path: string; additions: number }[];
  commits: PullRequestCommit[];
}

export interface YearContributions {
  year: number;
  totalCommitContributions: number;
  totalPullRequestContributions: number;
  totalIssueContributions: number;
  totalPullRequestReviewContributions: number;
  restrictedContributionsCount: number;
  contributionCalendar: { totalContributions: number };
  commitContributionsByRepository: RepositoryContribution[];
  pullRequestContributionsByRepository: RepositoryContribution[];
  issueContributionsByRepository: RepositoryContribution[];
  pullRequestReviewContributionsByRepository: RepositoryContribution[];
}

export const STAT_KEYS = [
  "commits",
  "contributions",
  "prs",
  "issues",
  "reviews",
  "contributed_to",
  "stars",
  "repos",
  "followers",
] as const;
export type StatKey = (typeof STAT_KEYS)[number];
export type Totals = Record<StatKey, number>;

export const CATEGORIES = ["programming", "frontend", "devops", "data", "docs"] as const;
export type Category = (typeof CATEGORIES)[number];

export interface LanguageShare {
  name: string;
  color: string | null;
  /** Bytes of code (lines from pull requests are converted to bytes). */
  weight: number;
  /** Share of all languages, 0–100. */
  percent: number;
}

export interface LanguageGroup {
  category: Category;
  percent: number;
  items: LanguageShare[];
}

export interface Stats {
  totals: Totals;
  languages: LanguageGroup[];
}

/** Where language shares come from. */
export enum LanguageSource {
  /**
   * Bytes of code in the repositories you own, plus the lines you added in
   * pull requests to other people's repositories (by the files' languages).
   */
  ReposAndPullRequests = "repos_and_prs",
  /** Bytes of code in the repositories you own. */
  Repositories = "repos",
}

export enum CommitMode {
  Amend = "amend",
  New = "new",
  None = "none",
}

/** What the full length of a language bar stands for. */
export enum BarScale {
  /** The longest bar is the most-used language and the others scale to it, with no track. */
  Largest = "largest",
  /** Each bar is its share of 100% of the code, drawn on a grey track. */
  Total = "total",
}

export interface StatsOptions {
  countPrivate: boolean;
  includeForks: boolean;
  includeArchived: boolean;
  languagesFrom: LanguageSource;
  excludeRepos: string[];
  excludeLanguages: string[];
  categoryOverrides: Map<string, Category>;
}

export interface RenderOptions {
  locale: Locale;
  title: string;
  show: StatKey[];
  showLanguages: boolean;
  hideCategories: Category[];
  maxPerCategory: number;
  /** Languages under this share (0–100) fold into "+ N more", except a category's first. */
  minPercent: number;
  barWidth: number;
  barScale: BarScale;
  icons: boolean;
  iconSize: number;
  align: "center" | "left";
  showFooter: boolean;
  timeZone: string;
}

export interface Config {
  token: string;
  username: string;
  readmePath: string;
  commitMode: CommitMode;
  commitMessage: string;
  dryRun: boolean;
  stats: StatsOptions;
  render: RenderOptions;
}
