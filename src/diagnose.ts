/**
 * Explains where the numbers come from, to compare tokens or other cards.
 *
 *   GITHUB_TOKEN=<token> node dist/diagnose.js <username>    (or: pnpm diagnose <username>)
 *
 * Prints what kind of token it is, the contributions per year (and how the
 * contribution graph total splits), where the pull requests went, which
 * languages they add once each commit is counted once, and the repositories
 * with their main languages. Run it with two tokens to see what one cannot see.
 */
import * as core from "./core.js";
import { GitHubClient } from "./github/client.js";
import { fetchContributions, fetchProfile, fetchPullRequests } from "./github/queries.js";
import { BYTES_PER_LINE, samplesFromPullRequests } from "./stats.js";

const pad = (value: string | number, width: number) => String(value).padStart(width);
const kb = (bytes: number) => `${Math.round(bytes / 1024)} KB`;
const ownerOf = (nameWithOwner: string) => nameWithOwner.split("/")[0]?.toLowerCase();

function countBy<T>(items: T[], key: (item: T) => string): [string, number][] {
  const counts = new Map<string, number>();
  for (const item of items) counts.set(key(item), (counts.get(key(item)) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1]);
}

async function describeToken(token: string): Promise<string> {
  const res = await fetch("https://api.github.com/user", {
    headers: { Authorization: `bearer ${token}`, "User-Agent": "readme-stats-action" },
  });
  const scopes = res.headers.get("x-oauth-scopes");
  const { login } = (await res.json().catch(() => ({}))) as { login?: string };
  const type =
    scopes === null ? "fine-grained or GitHub App (no classic scopes)" : `classic, scopes: ${scopes || "(none)"}`;
  return `belongs to ${login ?? "(unknown)"}; ${type}`;
}

async function main(login: string, token: string): Promise<void> {
  const client = new GitHubClient({ token, onWarning: core.warning });
  core.info(`\nTOKEN\n  ${await describeToken(token)}`);

  const profile = await fetchProfile(client, login, { includeForks: true });
  const [years, pullRequests] = await Promise.all([
    fetchContributions(client, profile.login, profile.createdAt),
    fetchPullRequests(client, profile.login),
  ]);

  core.info(
    "\nCONTRIBUTIONS PER YEAR (graph = commits + prs + issues + reviews + private + other, e.g. repos created)",
  );
  const header = ["year", "commits", "prs", "issues", "reviews", "private", "other", "graph"];
  core.info(`  ${header.map((h) => pad(h, 8)).join("")}`);
  const totals = new Array<number>(header.length - 1).fill(0);
  for (const y of years) {
    const known =
      y.totalCommitContributions +
      y.totalPullRequestContributions +
      y.totalIssueContributions +
      y.totalPullRequestReviewContributions +
      y.restrictedContributionsCount;
    const graph = y.contributionCalendar.totalContributions;
    const row = [
      y.totalCommitContributions,
      y.totalPullRequestContributions,
      y.totalIssueContributions,
      y.totalPullRequestReviewContributions,
      y.restrictedContributionsCount,
      Math.max(0, graph - known),
      graph,
    ];
    row.forEach((value, i) => {
      totals[i] = (totals[i] ?? 0) + value;
    });
    core.info(`  ${pad(y.year, 8)}${row.map((v) => pad(v, 8)).join("")}`);
  }
  core.info(`  ${pad("total", 8)}${totals.map((v) => pad(v, 8)).join("")}`);
  core.info(`\n  "Commits" on the card = commits + private = ${(totals[0] ?? 0) + (totals[4] ?? 0)}`);
  core.info(`  "Contributions" on the card = graph = ${totals[6]}`);

  const self = profile.login.toLowerCase();
  core.info(`\nPULL REQUESTS: ${profile.pullRequests} in total, ${pullRequests.length} open or merged and visible`);
  for (const [repo, count] of countBy(pullRequests, (pr) => pr.repository.nameWithOwner)) {
    const own = ownerOf(repo) === self ? " (yours)" : "";
    core.info(`  ${pad(count, 5)}  ${repo}${own}`);
  }

  core.info("\nLANGUAGES FROM PULL REQUESTS (your commits only, each counted once), in lines");
  const lines = new Map<string, number>();
  for (const sample of samplesFromPullRequests(pullRequests, profile.login)) {
    lines.set(sample.language, (lines.get(sample.language) ?? 0) + sample.weight / BYTES_PER_LINE);
  }
  for (const [language, count] of [...lines].sort((a, b) => b[1] - a[1]).slice(0, 15)) {
    core.info(`  ${pad(Math.round(count), 8)}  ${language}`);
  }

  core.info(`\nYOUR REPOSITORIES: ${profile.repositories.length} visible (forks are left out of the card by default)`);
  const repositories = [...profile.repositories].sort(
    (a, b) => Number(a.isFork) - Number(b.isFork) || a.nameWithOwner.localeCompare(b.nameWithOwner),
  );
  for (const repo of repositories) {
    const flags = [repo.isFork && "fork", repo.isArchived && "archived"].filter(Boolean).join(", ");
    const top = repo.languages.edges.slice(0, 3).map((e) => `${e.node.name} ${kb(e.size)}`);
    core.info(`  ${repo.nameWithOwner}${flags ? ` [${flags}]` : ""}: ${top.join(", ") || "(no code)"}`);
  }
  core.info("");
}

const [login] = process.argv.slice(2);
const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN;
if (!login || !token) {
  core.error("Usage: node dist/diagnose.js <username>, with the token in GITHUB_TOKEN or GH_TOKEN");
  process.exitCode = 1;
} else {
  await main(login, token).catch((err: unknown) => {
    core.error(err instanceof Error ? err.message : String(err));
    process.exitCode = 1;
  });
}
