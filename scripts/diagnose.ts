/**
 * Explains where the numbers come from, to compare tokens or other cards.
 *
 *   GITHUB_TOKEN=<token> npm run diagnose -- <username>
 *
 * Prints what the token is, the contributions per year (and how the
 * contribution graph total splits), where every pull request lives (your
 * repositories or others', public or private) and where each language comes
 * from. Run it with two tokens to see exactly what one of them cannot see.
 */
import extensions from "../src/data/extensions.json" with { type: "json" };
const login = process.argv[2];
const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN;
if (!login || !token) {
  console.error("Usage: GITHUB_TOKEN=<token> npm run diagnose -- <username>");
  process.exit(1);
}

const headers = { Authorization: `bearer ${token}`, "User-Agent": "readme-stats-action-diagnose" };

async function graphql<T>(query: string, variables: Record<string, unknown> = {}): Promise<T> {
  const res = await fetch("https://api.github.com/graphql", { method: "POST", headers, body: JSON.stringify({ query, variables }) });
  const body = (await res.json()) as { data?: T; errors?: { message: string }[] };
  if (body.errors?.length || !body.data) throw new Error(body.errors?.map((e) => e.message).join("; ") || `HTTP ${res.status}`);
  return body.data;
}

const pad = (value: string | number, width: number) => String(value).padStart(width);

// --- Token -----------------------------------------------------------------
const me = await fetch("https://api.github.com/user", { headers });
const scopes = me.headers.get("x-oauth-scopes");
const viewer = ((await me.json()) as { login?: string }).login;
console.log("\nTOKEN");
console.log(`  belongs to:  ${viewer ?? "(unknown)"}`);
console.log(`  type:        ${scopes === null ? "fine-grained or GitHub App (no classic scopes)" : `classic, scopes: ${scopes || "(none)"}`}`);

// --- Contributions per year ------------------------------------------------
const { user: profile } = await graphql<{ user: { createdAt: string } }>(
  "query($login: String!) { user(login: $login) { createdAt } }",
  { login },
);
const first = new Date(profile.createdAt).getUTCFullYear();
const now = new Date();
const years = Array.from({ length: now.getUTCFullYear() - first + 1 }, (_, i) => first + i);
const fields =
  "totalCommitContributions totalPullRequestContributions totalIssueContributions totalPullRequestReviewContributions totalRepositoryContributions restrictedContributionsCount contributionCalendar { totalContributions }";
const query = `query($login: String!) { user(login: $login) { ${years
  .map((y) => {
    const from = y === first ? new Date(profile.createdAt) : new Date(Date.UTC(y, 0, 1));
    const end = new Date(Date.UTC(y + 1, 0, 1));
    return `y${y}: contributionsCollection(from: "${from.toISOString()}", to: "${(end > now ? now : end).toISOString()}") { ${fields} }`;
  })
  .join(" ")} } }`;

interface Year {
  totalCommitContributions: number;
  totalPullRequestContributions: number;
  totalIssueContributions: number;
  totalPullRequestReviewContributions: number;
  totalRepositoryContributions: number;
  restrictedContributionsCount: number;
  contributionCalendar: { totalContributions: number };
}
const perYear = (await graphql<{ user: Record<string, Year> }>(query, { login })).user;

console.log("\nCONTRIBUTIONS PER YEAR (the graph total = the other columns added up, roughly)");
const columns = ["year", "commits", "prs", "issues", "reviews", "repos", "private", "graph"];
console.log(`  ${columns.map((c) => pad(c, 8)).join("")}`);
const sum = [0, 0, 0, 0, 0, 0, 0];
for (const y of years) {
  const d = perYear[`y${y}`];
  if (!d) continue;
  const row = [
    d.totalCommitContributions,
    d.totalPullRequestContributions,
    d.totalIssueContributions,
    d.totalPullRequestReviewContributions,
    d.totalRepositoryContributions,
    d.restrictedContributionsCount,
    d.contributionCalendar.totalContributions,
  ];
  row.forEach((v, i) => (sum[i] = (sum[i] ?? 0) + v));
  console.log(`  ${pad(y, 8)}${row.map((v) => pad(v, 8)).join("")}`);
}
console.log(`  ${pad("total", 8)}${sum.map((v) => pad(v, 8)).join("")}`);
console.log(`\n  "commits" on the card = commits + private = ${(sum[0] ?? 0) + (sum[5] ?? 0)}`);
console.log(`  "contributions" (old Vercel card's commit number) = graph = ${sum[6]}`);

// --- Pull requests -----------------------------------------------------------
interface PullRequestPage {
  user: {
    pullRequests: {
      totalCount: number;
      pageInfo: { hasNextPage: boolean; endCursor: string | null };
      nodes: {
        state: string;
        repository: { nameWithOwner: string; isPrivate: boolean; owner: { login: string } };
        files: { nodes: { path: string; additions: number }[] } | null;
      }[];
    };
  };
}
const prs: PullRequestPage["user"]["pullRequests"]["nodes"] = [];
let after: string | null = null;
let total = 0;
do {
  const page: PullRequestPage = await graphql<PullRequestPage>(
    `query($login: String!, $after: String) { user(login: $login) { pullRequests(first: 100, after: $after) {
      totalCount pageInfo { hasNextPage endCursor }
      nodes { state repository { nameWithOwner isPrivate owner { login } } files(first: 100) { nodes { path additions } } } } } }`,
    { login, after },
  );
  total = page.user.pullRequests.totalCount;
  prs.push(...page.user.pullRequests.nodes);
  after = page.user.pullRequests.pageInfo.hasNextPage ? page.user.pullRequests.pageInfo.endCursor : null;
} while (after);

const groups = new Map<string, number>();
const byRepo = new Map<string, number>();
for (const pr of prs) {
  const own = pr.repository.owner.login.toLowerCase() === login.toLowerCase();
  const key = `${own ? "your repos" : "others' repos"}, ${pr.repository.isPrivate ? "private" : "public"}`;
  groups.set(key, (groups.get(key) ?? 0) + 1);
  byRepo.set(pr.repository.nameWithOwner, (byRepo.get(pr.repository.nameWithOwner) ?? 0) + 1);
}
console.log(`\nPULL REQUESTS: ${total} visible to this token`);
for (const [key, count] of [...groups].sort()) console.log(`  ${pad(count, 5)}  ${key}`);
console.log("\n  by repository:");
for (const [repo, count] of [...byRepo].sort((a, b) => b[1] - a[1])) console.log(`  ${pad(count, 5)}  ${repo}`);

// --- Languages ---------------------------------------------------------------
const EXT: Record<string, string> = extensions;
const languageOf = (path: string) => {
  const file = (path.split("/").pop() ?? path).toLowerCase();
  for (let dot = file.indexOf("."); dot !== -1; dot = file.indexOf(".", dot + 1)) {
    const language = EXT[file.slice(dot)];
    if (language) return language;
  }
  return EXT[path.split("/").pop() ?? ""] ?? "(not counted)";
};
const prLines = new Map<string, number>();
for (const pr of prs) {
  if (pr.state === "CLOSED") continue;
  for (const file of pr.files?.nodes ?? []) prLines.set(languageOf(file.path), (prLines.get(languageOf(file.path)) ?? 0) + file.additions);
}
console.log("\nLINES ADDED IN OPEN/MERGED PULL REQUESTS, by file language");
for (const [language, lines] of [...prLines].sort((a, b) => b[1] - a[1]).slice(0, 15)) console.log(`  ${pad(lines, 8)}  ${language}`);

interface RepoPage {
  user: {
    repositories: {
      pageInfo: { hasNextPage: boolean; endCursor: string | null };
      nodes: { nameWithOwner: string; isFork: boolean; isPrivate: boolean; isArchived: boolean; languages: { edges: { size: number; node: { name: string } }[] } }[];
    };
  };
}
const repos: RepoPage["user"]["repositories"]["nodes"] = [];
let cursor: string | null = null;
do {
  const page: RepoPage = await graphql<RepoPage>(
    `query($login: String!, $after: String) { user(login: $login) { repositories(first: 100, after: $after, ownerAffiliations: OWNER) {
      pageInfo { hasNextPage endCursor }
      nodes { nameWithOwner isFork isPrivate isArchived languages(first: 3, orderBy: { field: SIZE, direction: DESC }) { edges { size node { name } } } } } } }`,
    { login, after: cursor },
  );
  repos.push(...page.user.repositories.nodes);
  cursor = page.user.repositories.pageInfo.hasNextPage ? page.user.repositories.pageInfo.endCursor : null;
} while (cursor);

console.log(`\nYOUR REPOSITORIES: ${repos.length} visible (forks are not counted by default)`);
const kb = (bytes: number) => `${Math.round(bytes / 1024)} KB`;
for (const repo of repos.sort((a, b) => Number(a.isFork) - Number(b.isFork) || a.nameWithOwner.localeCompare(b.nameWithOwner))) {
  const flags = [repo.isFork && "fork", repo.isPrivate && "private", repo.isArchived && "archived"].filter(Boolean).join(", ");
  const top = repo.languages.edges.map((e) => `${e.node.name} ${kb(e.size)}`).join(", ") || "(no code)";
  console.log(`  ${repo.nameWithOwner}${flags ? ` [${flags}]` : ""}: ${top}`);
}
console.log("");
