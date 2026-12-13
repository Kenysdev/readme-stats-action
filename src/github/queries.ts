/**
 * The GraphQL queries the action needs, each turned into plain data.
 *
 * Contributions can only be asked for one year at a time. Instead of one
 * request per year (slow, and the reason the old Vercel card timed out), years
 * go into the same request through GraphQL aliases, a few years per request so
 * very old accounts do not hit GitHub's query timeout.
 */
import type { Profile, PullRequestCommit, PullRequestWork, Repository, YearContributions } from "../types.js";
import { type GitHubClient, GitHubError, isPresent } from "./client.js";

/** Years per contributions request. */
export const YEARS_PER_QUERY = 5;
/** Pull requests per page; each brings up to 100 files and 100 commits. */
const PULL_REQUESTS_PER_PAGE = 25;

interface PageInfo {
  hasNextPage: boolean;
  endCursor: string | null;
}

/** Follows a paginated connection until its last page. */
async function paginate<T>(fetchPage: (after: string | null) => Promise<{ pageInfo: PageInfo; items: T[] }>) {
  const items: T[] = [];
  let after: string | null = null;
  do {
    const page = await fetchPage(after);
    items.push(...page.items);
    after = page.pageInfo.hasNextPage ? page.pageInfo.endCursor : null;
  } while (after);
  return items;
}

function requireUser<T>(user: T | null, login: string): T {
  if (!user) throw new GitHubError(`GitHub user "${login}" was not found.`);
  return user;
}

// --- Profile and repositories -------------------------------------------------

const LANGUAGES =
  "languages(first: 30, orderBy: { field: SIZE, direction: DESC }) { edges { size node { name color } } }";

const profileQuery = (includeForks: boolean): string => `
  query Profile($login: String!, $after: String) {
    user(login: $login) {
      login
      name
      createdAt
      followers { totalCount }
      pullRequests { totalCount }
      issues { totalCount }
      repositories(
        first: 100
        after: $after
        ownerAffiliations: OWNER
        ${includeForks ? "" : "isFork: false"}
        orderBy: { field: PUSHED_AT, direction: DESC }
      ) {
        pageInfo { hasNextPage endCursor }
        nodes { name nameWithOwner isFork isArchived stargazerCount ${LANGUAGES} }
      }
    }
  }
`;

interface ProfileData {
  user: {
    login: string;
    name: string | null;
    createdAt: string;
    followers: { totalCount: number };
    pullRequests: { totalCount: number };
    issues: { totalCount: number };
    repositories: { pageInfo: PageInfo; nodes: (Repository | null)[] };
  } | null;
}

/** Profile, totals and every owned repository with its languages. Forks only when asked. */
export async function fetchProfile(
  client: GitHubClient,
  login: string,
  { includeForks = false } = {},
): Promise<Profile> {
  let user: NonNullable<ProfileData["user"]> | null = null;
  const repositories = await paginate(async (after) => {
    const data = await client.query<ProfileData>(profileQuery(includeForks), { login, after });
    user = requireUser(data.user, login);
    return { pageInfo: user.repositories.pageInfo, items: user.repositories.nodes.filter(isPresent) };
  });
  const found = requireUser<NonNullable<ProfileData["user"]>>(user, login);

  return {
    login: found.login,
    name: found.name,
    createdAt: found.createdAt,
    followers: found.followers.totalCount,
    pullRequests: found.pullRequests.totalCount,
    issues: found.issues.totalCount,
    repositories,
  };
}

// --- Contributions ---------------------------------------------------------------

export interface YearWindow {
  year: number;
  from: string;
  to: string;
}

/** Yearly windows from the account's creation until now. */
export function yearWindows(createdAt: string, now: Date = new Date()): YearWindow[] {
  const start = new Date(createdAt);
  const windows: YearWindow[] = [];
  for (let year = start.getUTCFullYear(); year <= now.getUTCFullYear(); year++) {
    const from = year === start.getUTCFullYear() ? start : new Date(Date.UTC(year, 0, 1));
    const yearEnd = new Date(Date.UTC(year + 1, 0, 1));
    const to = yearEnd > now ? now : yearEnd;
    windows.push({ year, from: from.toISOString(), to: to.toISOString() });
  }
  return windows;
}

/** One query with an aliased contributionsCollection per year. */
export function buildContributionsQuery(windows: YearWindow[]): string {
  const byRepo = (field: string) =>
    `${field}(maxRepositories: 100) { contributions { totalCount } repository { nameWithOwner } }`;
  const blocks = windows.map(
    ({ year, from, to }) => `
      y${year}: contributionsCollection(from: "${from}", to: "${to}") {
        totalCommitContributions
        totalPullRequestContributions
        totalIssueContributions
        totalPullRequestReviewContributions
        restrictedContributionsCount
        contributionCalendar { totalContributions }
        ${byRepo("commitContributionsByRepository")}
        ${byRepo("pullRequestContributionsByRepository")}
        ${byRepo("issueContributionsByRepository")}
        ${byRepo("pullRequestReviewContributionsByRepository")}
      }`,
  );
  return `query Contributions($login: String!) { user(login: $login) { ${blocks.join("\n")} } }`;
}

type ContributionsData = { user: Record<string, Omit<YearContributions, "year"> | null> | null };

const chunk = <T>(items: T[], size: number): T[][] =>
  Array.from({ length: Math.ceil(items.length / size) }, (_, i) => items.slice(i * size, (i + 1) * size));

/** All-time contributions, one entry per year. */
export async function fetchContributions(
  client: GitHubClient,
  login: string,
  createdAt: string,
  now: Date = new Date(),
): Promise<YearContributions[]> {
  const years: YearContributions[] = [];
  for (const windows of chunk(yearWindows(createdAt, now), YEARS_PER_QUERY)) {
    const data = await client.query<ContributionsData>(buildContributionsQuery(windows), { login });
    const user = requireUser(data.user, login);
    for (const { year } of windows) {
      const entry = user[`y${year}`];
      if (!entry) throw new GitHubError(`GitHub API answered without contributions for ${year}.`);
      years.push({ year, ...entry });
    }
  }
  return years;
}

// --- Pull requests ---------------------------------------------------------------

const PULL_REQUESTS_QUERY = `
  query PullRequests($login: String!, $after: String) {
    user(login: $login) {
      pullRequests(first: ${PULL_REQUESTS_PER_PAGE}, after: $after, states: [OPEN, MERGED], orderBy: { field: CREATED_AT, direction: DESC }) {
        pageInfo { hasNextPage endCursor }
        nodes {
          repository { nameWithOwner isFork owner { login } }
          files(first: 100) { nodes { path additions } }
          commits(first: 100) {
            nodes {
              commit {
                oid
                parents(first: 2) { totalCount }
                authors(first: 5) { nodes { user { login } } }
              }
            }
          }
        }
      }
    }
  }
`;

type CommitNode = {
  commit: {
    oid: string;
    parents: { totalCount: number };
    authors: { nodes: ({ user: { login: string } | null } | null)[] };
  };
};

interface PullRequestNode {
  repository: { nameWithOwner: string; isFork: boolean; owner: { login: string } };
  files: { nodes: ({ path: string; additions: number } | null)[] } | null;
  commits: { nodes: (CommitNode | null)[] };
}

interface PullRequestsData {
  user: { pullRequests: { pageInfo: PageInfo; nodes: (PullRequestNode | null)[] } } | null;
}

const toCommit = ({ commit }: CommitNode): PullRequestCommit => ({
  oid: commit.oid,
  isMerge: commit.parents.totalCount > 1,
  authors: commit.authors.nodes.map((author) => author?.user?.login.toLowerCase()).filter(isPresent),
});

const toPullRequest = (node: PullRequestNode): PullRequestWork => ({
  repository: {
    nameWithOwner: node.repository.nameWithOwner,
    isFork: node.repository.isFork,
    owner: node.repository.owner.login,
  },
  files: (node.files?.nodes ?? []).filter(isPresent),
  commits: node.commits.nodes.filter(isPresent).map(toCommit),
});

/**
 * Every open or merged pull request of the user, with the files it changed and
 * its commits (up to 100 of each), to tell which languages you actually wrote.
 */
export async function fetchPullRequests(client: GitHubClient, login: string): Promise<PullRequestWork[]> {
  return paginate(async (after) => {
    const data = await client.query<PullRequestsData>(PULL_REQUESTS_QUERY, { login, after });
    const { pullRequests } = requireUser(data.user, login);
    return { pageInfo: pullRequests.pageInfo, items: pullRequests.nodes.filter(isPresent).map(toPullRequest) };
  });
}
