/** Fake API data shared by the tests. */
import type {
  LanguageConnection,
  Profile,
  PullRequestCommit,
  PullRequestWork,
  Repository,
  RepositoryContribution,
  YearContributions,
} from "../src/types.js";

const languages = (list: [string, number][]): LanguageConnection => ({
  edges: list.map(([name, size]) => ({ size, node: { name, color: "#000" } })),
});

const repo = (name: string, list: [string, number][], extra: Partial<Repository> = {}): Repository => ({
  name,
  nameWithOwner: `octocat/${name}`,
  isFork: false,
  isArchived: false,
  stargazerCount: 2,
  languages: languages(list),
  ...extra,
});

export const profile: Profile = {
  login: "octocat",
  name: "Octo Cat",
  createdAt: "2022-06-15T10:00:00Z",
  followers: 12,
  pullRequests: 40,
  issues: 9,
  repositories: [
    repo("api", [
      ["TypeScript", 6000],
      ["Shell", 500],
      ["Dockerfile", 200],
    ]),
    repo("web", [
      ["Vue", 2000],
      ["CSS", 1000],
      ["HTML", 800],
      ["TypeScript", 1000],
    ]),
    repo(
      "tools",
      [
        ["Python", 3000],
        ["Jupyter Notebook", 1500],
        ["Rust", 400],
      ],
      { isArchived: true },
    ),
    repo("notes", [["TeX", 100]]),
  ],
};

const contribution = (nameWithOwner: string, count: number): RepositoryContribution => ({
  contributions: { totalCount: count },
  repository: { nameWithOwner },
});

export const contributions: YearContributions[] = [
  {
    year: 2022,
    totalCommitContributions: 100,
    totalPullRequestContributions: 5,
    totalIssueContributions: 2,
    totalPullRequestReviewContributions: 1,
    restrictedContributionsCount: 10,
    contributionCalendar: { totalContributions: 125 },
    commitContributionsByRepository: [contribution("octocat/api", 60), contribution("octocat/web", 40)],
    pullRequestContributionsByRepository: [contribution("other/lib", 5)],
    issueContributionsByRepository: [],
    pullRequestReviewContributionsByRepository: [],
  },
  {
    year: 2023,
    totalCommitContributions: 1234,
    totalPullRequestContributions: 20,
    totalIssueContributions: 4,
    totalPullRequestReviewContributions: 3,
    restrictedContributionsCount: 0,
    contributionCalendar: { totalContributions: 1300 },
    commitContributionsByRepository: [contribution("octocat/API", 10), contribution("octocat/tools", 3)],
    pullRequestContributionsByRepository: [],
    issueContributionsByRepository: [contribution("other/docs", 4)],
    pullRequestReviewContributionsByRepository: [contribution("other/lib", 3)],
  },
];

/** A commit by octocat unless other authors are given. */
export const commit = (oid: string, authors = ["octocat"], isMerge = false): PullRequestCommit => ({
  oid,
  authors,
  isMerge,
});

export const pr = (
  nameWithOwner: string,
  files: [string, number][],
  commits: PullRequestCommit[] = [commit(`${nameWithOwner}#${files[0]?.[0] ?? ""}`)],
  { isFork = false } = {},
): PullRequestWork => ({
  repository: { nameWithOwner, isFork, owner: nameWithOwner.split("/")[0] ?? "" },
  files: files.map(([path, additions]) => ({ path, additions })),
  commits,
});

export const pullRequests: PullRequestWork[] = [
  // A polyglot challenge repo: only the files you wrote count, not the repo's mix.
  pr("other/challenges", [
    ["Roadmap/01/python/octocat.py", 100],
    ["Roadmap/01/python/README.md", 50],
  ]),
  pr("other/challenges", [
    ["Roadmap/02/rust/octocat.rs", 50],
    ["Roadmap/02/rust/Cargo.lock", 999],
  ]),
  pr("other/web", [
    ["src/app.tsx", 25],
    ["node_modules/x/index.js", 999],
    ["package.json", 10],
  ]),
  // Your own repository: its code is already in its bytes.
  pr("octocat/api", [["src/new.ts", 1000]]),
];
