const ENDPOINT = process.env.GITHUB_GRAPHQL_URL || "https://api.github.com/graphql";
export class GitHubError extends Error {
}
async function graphql(token, query, variables = {}) {
    const res = await fetch(ENDPOINT, {
        method: "POST",
        headers: {
            Authorization: `bearer ${token}`,
            "Content-Type": "application/json",
            "User-Agent": "readme-stats-action",
        },
        body: JSON.stringify({ query, variables }),
    });
    if (res.status === 401) {
        throw new GitHubError("GitHub rejected the token (401). Check that the secret exists and has not expired.");
    }
    const body = (await res.json().catch(() => null));
    if (!res.ok || !body)
        throw new GitHubError(`GitHub API answered ${res.status} ${res.statusText}`);
    if (body.errors?.length) {
        throw new GitHubError(`GitHub API error: ${body.errors.map((e) => e.message).join("; ")}`);
    }
    if (!body.data)
        throw new GitHubError("GitHub API answered without data.");
    return body.data;
}
const LANGUAGES = "languages(first: 30, orderBy: { field: SIZE, direction: DESC }) { edges { size node { name color } } }";
const profileQuery = (includeForks) => `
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
/** Profile, totals and every owned repository with its languages (paginated). Forks only when asked. */
export async function fetchProfile(token, login, { includeForks = false } = {}) {
    const repositories = [];
    let after = null;
    let user;
    do {
        const data = await graphql(token, profileQuery(includeForks), { login, after });
        if (!data.user)
            throw new GitHubError(`GitHub user "${login}" was not found.`);
        user = data.user;
        repositories.push(...user.repositories.nodes);
        after = user.repositories.pageInfo.hasNextPage ? user.repositories.pageInfo.endCursor : null;
    } while (after);
    return {
        login: user.login,
        name: user.name,
        createdAt: user.createdAt,
        followers: user.followers.totalCount,
        pullRequests: user.pullRequests.totalCount,
        issues: user.issues.totalCount,
        repositories,
    };
}
/** Yearly windows from the account's creation until now. */
export function yearWindows(createdAt, now = new Date()) {
    const start = new Date(createdAt);
    const windows = [];
    for (let year = start.getUTCFullYear(); year <= now.getUTCFullYear(); year++) {
        const from = year === start.getUTCFullYear() ? start : new Date(Date.UTC(year, 0, 1));
        const yearEnd = new Date(Date.UTC(year + 1, 0, 1));
        const to = yearEnd > now ? now : yearEnd;
        windows.push({ year, from: from.toISOString(), to: to.toISOString() });
    }
    return windows;
}
/** One query with an aliased contributionsCollection per year. */
export function buildContributionsQuery(windows) {
    const byRepo = (field) => `${field}(maxRepositories: 100) { contributions { totalCount } repository { nameWithOwner } }`;
    const blocks = windows.map(({ year, from, to }) => `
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
      }`);
    return `query Contributions($login: String!) { user(login: $login) { ${blocks.join("\n")} } }`;
}
/** All-time contributions, one entry per year, in a single request. */
export async function fetchContributions(token, login, createdAt, now = new Date()) {
    const windows = yearWindows(createdAt, now);
    const data = await graphql(token, buildContributionsQuery(windows), { login });
    return windows.map(({ year }) => {
        const entry = data.user[`y${year}`];
        if (!entry)
            throw new GitHubError(`GitHub API answered without contributions for ${year}.`);
        return { year, ...entry };
    });
}
const PULL_REQUESTS_QUERY = `
  query PullRequests($login: String!, $after: String) {
    user(login: $login) {
      pullRequests(first: 50, after: $after, states: [OPEN, MERGED], orderBy: { field: CREATED_AT, direction: DESC }) {
        pageInfo { hasNextPage endCursor }
        nodes {
          repository { nameWithOwner isFork owner { login } }
          files(first: 100) { nodes { path additions } }
        }
      }
    }
  }
`;
/**
 * Every open or merged pull request of the user with the files it changed
 * (up to 100 per pull request), to tell which languages you actually wrote.
 */
export async function fetchPullRequestFiles(token, login) {
    const pullRequests = [];
    let after = null;
    do {
        const data = await graphql(token, PULL_REQUESTS_QUERY, { login, after });
        if (!data.user)
            throw new GitHubError(`GitHub user "${login}" was not found.`);
        const page = data.user.pullRequests;
        for (const { repository, files } of page.nodes)
            pullRequests.push({ repository, files: files?.nodes ?? [] });
        after = page.pageInfo.hasNextPage ? page.pageInfo.endCursor : null;
    } while (after);
    return pullRequests;
}
